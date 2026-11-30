import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Load .env if present (when running outside Docker)
try {
  process.loadEnvFile();
} catch {
  // .env is optional
}
import type {
  ConversationStage,
  LanguageCode,
  UserProfile,
  VoiceStatusResponse,
} from '../shared/types.js';
import { SUPPORTED_LANGUAGES } from '../shared/languages.js';
import { getAllSchemes, matchSchemes } from './engine/schemeMatcher.js';
import { isGroqConfigured, transcribeWithGroq } from './engine/groqAdapter.js';
import { handleHybridConversationTurn } from './engine/hybridEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface SessionState {
  sessionId: string;
  language: LanguageCode;
  stage: ConversationStage;
  profile: UserProfile;
  lastBotReply?: string;
  consentGiven: boolean;
  savedSchemeIds: string[];
  updatedAt: number;
}

const sessions = new Map<string, SessionState>();

function getOrCreateSession(sessionId: string): SessionState {
  const existing = sessions.get(sessionId);
  if (existing) return existing;
  const fresh: SessionState = {
    sessionId,
    language: 'auto',
    stage: 'welcome',
    profile: { needs: [], confirmedNumbers: false },
    consentGiven: false,
    savedSchemeIds: [],
    updatedAt: Date.now(),
  };
  sessions.set(sessionId, fresh);
  return fresh;
}

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'bolo', timestamp: new Date().toISOString() });
  });

  app.get('/api/voice/status', (_req, res) => {
    const groqConfigured = isGroqConfigured();
    const llmConfigured = groqConfigured;

    const sttLabel = groqConfigured
      ? 'Groq Whisper (whisper-large-v3-turbo)'
      : 'Browser Web Speech + Web Audio VAD';

    const llmLabel = groqConfigured
      ? `Groq AI (${process.env.GROQ_MODEL ?? 'openai/gpt-oss-120b'})`
      : 'Built-in Rule Engine (set GROQ_API_KEY for AI)';

    const payload: VoiceStatusResponse = {
      groqSttConfigured: groqConfigured,
      llmConfigured,
      supportedLanguages: SUPPORTED_LANGUAGES,
      modeLabel: `STT: ${sttLabel} | LLM: ${llmLabel}`,
    };
    res.json(payload);
  });

  app.post('/api/voice/transcribe', async (req, res) => {
    const { audioBase64, language = 'auto' } = req.body as {
      audioBase64?: string;
      language?: LanguageCode;
    };

    if (!audioBase64) {
      res.status(400).json({ error: 'audioBase64 is required' });
      return;
    }

    if (isGroqConfigured()) {
      const result = await transcribeWithGroq({ audioBase64, language });
      if (result.usedGroq) {
        res.json({
          usedGroq: true,
          engine: 'groq_whisper',
          text: result.text,
          detectedLanguage: result.detectedLanguage,
          latencyMs: result.latencyMs,
        });
        return;
      }
      console.warn('[Bolo] Groq Whisper failed:', result.error);
      res.status(200).json({
        usedGroq: false,
        fallbackRequired: true,
        engine: 'browser_fallback',
        error: result.error,
        text: '',
      });
      return;
    }

    res.status(200).json({
      usedGroq: false,
      fallbackRequired: true,
      engine: 'browser_fallback',
      text: '',
    });
  });

  app.post('/api/conversation', async (req, res) => {
    const {
      sessionId = 'default',
      text,
      language,
      confidence,
      profile: clientProfile,
      stage: clientStage,
      selectedSchemeId,
      reset,
    } = req.body as {
      sessionId?: string;
      text?: string;
      language?: LanguageCode;
      confidence?: number;
      profile?: UserProfile;
      stage?: ConversationStage;
      selectedSchemeId?: string;
      reset?: boolean;
    };

    if (reset) {
      sessions.delete(sessionId);
    }

    const session = getOrCreateSession(sessionId);
    if (language) session.language = language;
    if (clientProfile) session.profile = clientProfile;
    if (clientStage) session.stage = clientStage;

    if (!text && !selectedSchemeId) {
      res.status(400).json({ error: 'text or selectedSchemeId is required' });
      return;
    }

    // Hybrid engine: Groq LLaMA when key set, rule engine fallback when not
    const result = await handleHybridConversationTurn({
      text: text ?? selectedSchemeId ?? '',
      language: session.language,
      confidence,
      profile: session.profile,
      stage: session.stage,
      selectedSchemeId,
      lastBotReply: session.lastBotReply,
    });

    session.stage = result.stage;
    session.profile = result.profile;
    session.language = language === 'auto' ? 'auto' : result.activeLanguage;
    session.lastBotReply = result.replyText;
    session.updatedAt = Date.now();

    res.json(result);
  });

  app.get('/api/schemes', (req, res) => {
    const state = typeof req.query.state === 'string' ? req.query.state : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const query = typeof req.query.q === 'string' ? req.query.q : undefined;
    res.json({ schemes: getAllSchemes({ state, category, query }) });
  });

  app.post('/api/schemes/match', (req, res) => {
    const { profile, language = 'hi' } = req.body as {
      profile?: UserProfile;
      language?: LanguageCode;
    };
    const matches = matchSchemes(profile ?? { needs: [], confirmedNumbers: false }, language);
    res.json({ matches });
  });

  app.post('/api/saved', (req, res) => {
    const { sessionId = 'default', consentGiven, savedSchemeIds, profile } = req.body as {
      sessionId?: string;
      consentGiven?: boolean;
      savedSchemeIds?: string[];
      profile?: UserProfile;
    };

    if (!consentGiven) {
      res.status(403).json({
        error: 'Explicit user consent is required before saving personal details or recommendations.',
      });
      return;
    }

    const session = getOrCreateSession(sessionId);
    session.consentGiven = true;
    if (savedSchemeIds) session.savedSchemeIds = Array.from(new Set(savedSchemeIds));
    if (profile) session.profile = profile;
    session.updatedAt = Date.now();

    res.json({
      saved: true,
      consentGiven: session.consentGiven,
      savedSchemeIds: session.savedSchemeIds,
    });
  });

  app.delete('/api/saved/:sessionId', (req, res) => {
    sessions.delete(req.params.sessionId);
    res.json({ deleted: true });
  });

  // Serve built React client in production
  const clientDistPath = path.resolve(__dirname, '../client');
  const altClientDistPath = path.resolve(process.cwd(), 'dist/client');
  const resolvedDist = fs.existsSync(path.join(clientDistPath, 'index.html'))
    ? clientDistPath
    : fs.existsSync(path.join(altClientDistPath, 'index.html'))
      ? altClientDistPath
      : null;

  if (resolvedDist) {
    app.use(express.static(resolvedDist));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(resolvedDist, 'index.html'));
    });
  }

  return app;
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  const port = Number(process.env.PORT ?? 3000);
  const app = createApp();
  app.listen(port, '0.0.0.0', () => {
    console.log(`Bolo server listening on http://0.0.0.0:${port}`);
    console.log(
      `Voice & AI Engine: ${
        isGroqConfigured()
          ? 'Groq Whisper STT + Groq AI Conversation'
          : 'Browser Web Speech Fallback + Built-in Rule Engine'
      }`
    );
  });
}
