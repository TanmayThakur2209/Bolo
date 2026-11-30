import type { LanguageCode } from '../../shared/types.js';
import { getLanguageOption } from '../../shared/languages.js';

export interface GroqTranscriptionResult {
  usedGroq: boolean;
  text: string;
  detectedLanguage?: LanguageCode;
  latencyMs?: number;
  error?: string;
}

export interface GroqChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GroqChatResult {
  usedGroq: boolean;
  content?: string;
  error?: string;
  latencyMs?: number;
}

const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';

// Language code mapping to ISO 639-1 for Whisper
const LANG_TO_WHISPER: Partial<Record<LanguageCode, string>> = {
  hi: 'hi',
  hien: 'hi', // Whisper handles Hinglish better with 'hi' hint
  en: 'en',
  bn: 'bn',
  mr: 'mr',
  ta: 'ta',
  te: 'te',
  gu: 'gu',
  kn: 'kn',
  ml: 'ml',
  pa: 'pa',
  ur: 'ur',
  // 'or', 'as' — Whisper doesn't have specific codes; omit to auto-detect
};

export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

function getGroqKey(): string {
  return process.env.GROQ_API_KEY!.trim();
}

/**
 * Groq Whisper STT — sends base64 WAV audio to Groq's OpenAI-compatible
 * transcription endpoint using whisper-large-v3-turbo (fast, multilingual).
 * Accepts the same 16kHz WAV base64 that the browser's audioUtils produces.
 */
export async function transcribeWithGroq(params: {
  audioBase64: string;
  language: LanguageCode;
}): Promise<GroqTranscriptionResult> {
  if (!isGroqConfigured()) {
    return { usedGroq: false, text: '', error: 'GROQ_API_KEY not set' };
  }

  try {
    const start = Date.now();
    const buffer = Buffer.from(params.audioBase64, 'base64');
    const blob = new Blob([buffer], { type: 'audio/wav' });
    const formData = new FormData();
    formData.append('file', blob, 'bolo-audio.wav');
    formData.append('model', 'whisper-large-v3-turbo');
    formData.append('response_format', 'verbose_json');

    const whisperLang = LANG_TO_WHISPER[params.language];
    if (whisperLang) {
      formData.append('language', whisperLang);
    }
    // Add Indian context prompt to boost accuracy on scheme names, place names
    formData.append(
      'prompt',
      'Indian government welfare schemes: PM-KISAN, Ayushman Bharat, PM-JAY, PMAY, PMFBY, e-Shram, Meri Fasal Mera Byora, Aadhaar, Ration Card, Jamabandi, bigha, acre, lakh, rupees, kisan, yojana, CSC, Gram Panchayat'
    );

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    const res = await fetch(`${GROQ_BASE_URL}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${getGroqKey()}` },
      body: formData,
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      const err = await res.text().catch(() => '');
      return {
        usedGroq: false,
        text: '',
        error: `Groq Whisper HTTP ${res.status}: ${err.slice(0, 160)}`,
      };
    }

    const data = (await res.json()) as {
      text?: string;
      language?: string;
    };

    return {
      usedGroq: true,
      text: (data.text ?? '').trim(),
      detectedLanguage: mapWhisperLang(data.language),
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    return {
      usedGroq: false,
      text: '',
      error: err instanceof Error ? err.message : 'Groq Whisper request failed',
    };
  }
}

/**
 * Groq LLaMA chat completion — used for multilingual conversation management.
 * Always returns `usedGroq: false` on error so caller can fall back to rule engine.
 */
export async function groqChat(params: {
  messages: GroqChatMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}): Promise<GroqChatResult> {
  if (!isGroqConfigured()) {
    return { usedGroq: false, error: 'GROQ_API_KEY not set' };
  }

  try {
    const start = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);

    const body: Record<string, unknown> = {
      model: params.model ?? process.env.GROQ_MODEL ?? 'openai/gpt-oss-120b',
      messages: params.messages,
      temperature: params.temperature ?? 0.25,
      max_tokens: params.maxTokens ?? 1024,
    };
    if (params.jsonMode) {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${getGroqKey()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      const err = await res.text().catch(() => '');
      return {
        usedGroq: false,
        error: `Groq Chat HTTP ${res.status}: ${err.slice(0, 160)}`,
      };
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content?.trim() ?? '';

    return { usedGroq: true, content, latencyMs: Date.now() - start };
  } catch (err) {
    return {
      usedGroq: false,
      error: err instanceof Error ? err.message : 'Groq Chat request failed',
    };
  }
}

function mapWhisperLang(lang?: string): LanguageCode | undefined {
  if (!lang) return undefined;
  const map: Record<string, LanguageCode> = {
    hindi: 'hi',
    english: 'en',
    bengali: 'bn',
    marathi: 'mr',
    tamil: 'ta',
    telugu: 'te',
    gujarati: 'gu',
    kannada: 'kn',
    malayalam: 'ml',
    punjabi: 'pa',
    urdu: 'ur',
    odia: 'or',
    assamese: 'as',
    hi: 'hi',
    en: 'en',
    bn: 'bn',
    mr: 'mr',
    ta: 'ta',
    te: 'te',
    gu: 'gu',
    kn: 'kn',
    ml: 'ml',
    pa: 'pa',
    ur: 'ur',
  };
  return map[lang.toLowerCase()];
}
