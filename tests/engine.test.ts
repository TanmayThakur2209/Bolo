import test from 'node:test';
import assert from 'node:assert/strict';
import { detectLanguageFromText } from '../server/engine/languageDetector.js';
import { extractProfileUpdates } from '../server/engine/nluExtractor.js';
import { handleConversationTurn } from '../server/engine/conversationEngine.js';
import { matchSchemes } from '../server/engine/schemeMatcher.js';
import { transcribeWithGroq } from '../server/engine/groqAdapter.js';
import { createApp } from '../server/index.js';

test('detects Hinglish, Hindi, Bengali, Tamil, Marathi, Urdu accurately', () => {
  assert.equal(
    detectLanguageFromText('Main Haryana mein rehta hoon aur mere paas do acre zameen hai', 'auto'),
    'hien'
  );
  assert.equal(detectLanguageFromText('मैं हरियाणा में रहता हूँ', 'auto'), 'hi');
  assert.equal(detectLanguageFromText('मी महाराष्ट्रात राहतो आणि शेती करतो', 'auto'), 'mr');
  assert.equal(detectLanguageFromText('আমি পশ্চিমবঙ্গে থাকি', 'auto'), 'bn');
  assert.equal(detectLanguageFromText('நான் தமிழ்நாட்டில் வசிக்கிறேன்', 'auto'), 'ta');
  assert.equal(detectLanguageFromText('میں اتر پردیش میں رہتا ہوں', 'auto'), 'ur');
});

test('extracts Haryana and 2 acres from Hinglish example and asks farming follow-up', () => {
  const turn = handleConversationTurn({
    text: 'Main Haryana mein rehta hoon aur mere paas do acre zameen hai',
    language: 'auto',
    profile: { needs: [], confirmedNumbers: false },
    stage: 'welcome',
  });

  assert.equal(turn.detectedLanguage, 'hien');
  assert.equal(turn.profile.state, 'Haryana');
  assert.equal(turn.profile.landAcres, 2);
  assert.equal(turn.profile.farmsLand, true);
  assert.equal(turn.stage, 'occupation');
  assert.match(turn.replyText.toLowerCase(), /kheti/);
});

test('matches PM-KISAN and Haryana state schemes for Haryana farmer', () => {
  const matches = matchSchemes(
    {
      state: 'Haryana',
      occupation: 'farmer',
      farmsLand: true,
      landAcres: 2,
      age: 42,
      annualIncome: 120000,
      needs: ['agriculture', 'healthcare'],
      confirmedNumbers: true,
    },
    'hien'
  );

  const ids = matches.map((m) => m.scheme.id);
  assert.ok(ids.includes('pm-kisan'));
  assert.ok(ids.includes('haryana-mfmb'));
  assert.ok(ids.includes('pmfby'));
  assert.ok(matches[0].verificationNote.includes('Official eligibility'));
});

test('asks polite clarification when speech confidence is low', () => {
  const turn = handleConversationTurn({
    text: 'garbled noise',
    language: 'hi',
    confidence: 0.35,
    profile: { state: 'Haryana', needs: [], confirmedNumbers: false },
    stage: 'occupation',
  });
  assert.equal(turn.needsClarification, true);
});

test('extracts Devanagari digits and Hindi income words', () => {
  const ext = extractProfileUpdates('मेरी उम्र ४५ साल है और सालाना आमदनी 1.5 लाख रुपये है');
  assert.equal(ext.updates.age, 45);
  assert.equal(ext.updates.annualIncome, 150000);
});

test('Groq adapter reports unavailable when GROQ_API_KEY is unset', async () => {
  const prev = process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY;
  const res = await transcribeWithGroq({ audioBase64: 'AAAA', language: 'hi' });
  assert.equal(res.usedGroq, false);
  if (prev) process.env.GROQ_API_KEY = prev;
});

test('API endpoints enforce consent on /api/saved and serve /api/voice/status and /api/conversation', async () => {
  const app = createApp();
  const server = app.listen(0);
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const base = `http://127.0.0.1:${port}`;

  try {
    const statusRes = await fetch(`${base}/api/voice/status`);
    assert.equal(statusRes.status, 200);
    const statusJson = (await statusRes.json()) as { supportedLanguages: unknown[]; groqSttConfigured: boolean };
    assert.ok(statusJson.supportedLanguages.length >= 14);
    assert.equal(typeof statusJson.groqSttConfigured, 'boolean');

    const noConsentRes = await fetch(`${base}/api/saved`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: 't1', consentGiven: false, savedSchemeIds: ['pm-kisan'] }),
    });
    assert.equal(noConsentRes.status, 403);

    const withConsentRes = await fetch(`${base}/api/saved`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: 't1', consentGiven: true, savedSchemeIds: ['pm-kisan'] }),
    });
    assert.equal(withConsentRes.status, 200);

    const convRes = await fetch(`${base}/api/conversation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 't1',
        text: 'Main Haryana mein rehta hoon aur mere paas do acre zameen hai',
        language: 'auto',
      }),
    });
    assert.equal(convRes.status, 200);
    const convJson = (await convRes.json()) as { profile: { state: string } };
    assert.equal(convJson.profile.state, 'Haryana');
  } finally {
    server.close();
  }
});
