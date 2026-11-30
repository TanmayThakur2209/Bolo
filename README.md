# Bolo (बोलो) – India's Multilingual Voice-First Government Scheme Assistant

Bolo helps Indian citizens discover central and state welfare schemes, understand potential eligibility, and follow step-by-step application guidance through natural voice conversations in Indian languages and Hinglish.

## Key Features
- **Voice-First & Multilingual**: Supports Auto-Detect, Hindi, Hinglish (code-switching), Indian English, Bengali, Marathi, Tamil, Telugu, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, and Urdu.
- **Wispr Flow Integration + Transparent Fallback**: Connects to the Wispr Flow Voice Interface API (`POST /api` with 16kHz WAV + Indian scheme context) when `WISPR_FLOW_API_KEY` is configured, and falls back transparently to Browser Web Speech API + Web Audio Noise Suppression & Voice Activity Detection (VAD) + text input when offline/unconfigured.
- **Step-by-Step Conversational Journey**: Welcome → One-question-at-a-time understanding → Numerical confirmation → Scheme discovery with eligibility distinction → Spoken & visual application guidance → Saved schemes & summary.
- **Privacy & Consent**: Asks explicit consent before persisting user profile or saved schemes, with 1-tap data deletion.

## Quick Start with Docker

```bash
docker compose up --build
```

Then open **http://localhost:3000** in your browser.

To enable Wispr Flow API integration:
```bash
WISPR_FLOW_API_KEY=your_token docker compose up --build
```

## Local Development

```bash
npm install
npm test
npm run build
npm start
```
