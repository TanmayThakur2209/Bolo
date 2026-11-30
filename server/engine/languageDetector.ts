import type { LanguageCode } from '../../shared/types.js';

const HINGLISH_MARKERS = [
  'main', 'mein', 'hoon', 'hun', 'hai', 'hain', 'mera', 'meri', 'mere', 'paas',
  'rehta', 'rehti', 'kheti', 'zameen', 'jameen', 'kisan', 'mazdoor', 'yojana',
  'sarkari', 'batayein', 'batao', 'chahiye', 'kitna', 'kitni', 'saal', 'umr',
  'umra', 'kamai', 'aamdani', 'aay', 'ghar', 'gaon', 'shehar', 'beta', 'beti',
  'haan', 'ji', 'nahi', 'galat', 'dobara', 'bolo', 'samajh', 'kya', 'aap', 'karna',
  'karta', 'karti', 'rupay', 'hazar', 'lakh', 'bigha', 'ekad',
];

const MARATHI_DEVANAGARI_MARKERS = [
  'मी', 'आहे', 'राहतो', 'राहते', 'माझ्या', 'माझे', 'माझी', 'शेती', 'जमीन', 'शेतकरी',
  'किती', 'वय', 'उत्पन्न', 'होय', 'नाही', 'सांगा', 'योजना', 'महाराष्ट्र', 'जिल्हा', 'तालुका',
];

const ASSAMESE_SPECIFIC_CHARS = /[\u09F0\u09F1]/; // ৰ, ৱ

export function detectLanguageFromText(
  text: string,
  preferred: LanguageCode = 'auto'
): LanguageCode {
  const trimmed = text.trim();
  if (!trimmed) {
    return preferred === 'auto' ? 'hi' : preferred;
  }

  // Script-based detection
  if (/[\u0B80-\u0BFF]/.test(trimmed)) return 'ta'; // Tamil
  if (/[\u0C00-\u0C7F]/.test(trimmed)) return 'te'; // Telugu
  if (/[\u0A80-\u0AFF]/.test(trimmed)) return 'gu'; // Gujarati
  if (/[\u0C80-\u0CFF]/.test(trimmed)) return 'kn'; // Kannada
  if (/[\u0D00-\u0D7F]/.test(trimmed)) return 'ml'; // Malayalam
  if (/[\u0A00-\u0A7F]/.test(trimmed)) return 'pa'; // Gurmukhi (Punjabi)
  if (/[\u0B00-\u0B7F]/.test(trimmed)) return 'or'; // Odia
  if (/[\u0600-\u06FF]/.test(trimmed)) return 'ur'; // Perso-Arabic (Urdu)

  if (/[\u0980-\u09FF]/.test(trimmed)) {
    if (ASSAMESE_SPECIFIC_CHARS.test(trimmed) || /\b(মই|অসম|আঁচনি|থাকো)\b/.test(trimmed)) {
      return 'as';
    }
    return 'bn';
  }

  if (/[\u0900-\u097F]/.test(trimmed)) {
    // Distinguish Marathi vs Hindi in Devanagari
    const marathiHits = MARATHI_DEVANAGARI_MARKERS.filter((w) => trimmed.includes(w)).length;
    if (marathiHits >= 2 || (preferred === 'mr' && marathiHits >= 1)) {
      return 'mr';
    }
    return preferred === 'mr' ? 'mr' : 'hi';
  }

  // Latin script: Hinglish vs Indian English
  const tokens = trimmed.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/);
  let hinglishHits = 0;
  for (const t of tokens) {
    if (HINGLISH_MARKERS.includes(t)) hinglishHits++;
  }

  if (hinglishHits >= 2 || (preferred === 'hien' && hinglishHits >= 1)) {
    return 'hien';
  }

  if (preferred !== 'auto') {
    // If user explicitly picked Hindi/Marathi/etc., preserve preference for short answers like "yes", "45", "Haryana"
    if (tokens.length <= 3) return preferred;
  }

  return hinglishHits >= 1 ? 'hien' : 'en';
}
