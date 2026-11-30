import type { LanguageCode, LanguageOption } from './types.js';

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'auto',
    name: 'Auto Detect',
    nativeName: 'स्वतः पहचान / Auto',
    bcp47: 'hi-IN',
    scriptHint: 'Speak in any Indian language or Hinglish',
    samplePhrase: 'Main Haryana mein rehta hoon aur mere paas 2 acre zameen hai',
    welcomeGreeting:
      'नमस्ते! मैं बोलो हूँ। आप अपनी भाषा में बात कर सकते हैं — जैसे हिंदी, हिंग्लिश, मराठी, বাংলা, தமிழ், తెలుగు, ગુજરાતી या कोई भी भारतीय भाषा। बताइए, आप किस राज्य में रहते हैं?',
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    bcp47: 'hi-IN',
    scriptHint: 'हिन्दी में बोलें',
    samplePhrase: 'मैं हरियाणा में रहता हूँ और मेरे पास दो एकड़ ज़मीन है',
    welcomeGreeting:
      'नमस्ते! मैं बोलो हूँ, आपका सरकारी योजना सहायक। मैं आपकी भाषा में सही सरकारी योजनाएँ खोजने में मदद करूँगा। शुरू करने के लिए बताइए, आप किस राज्य और ज़िले में रहते हैं?',
  },
  {
    code: 'hien',
    name: 'Hinglish',
    nativeName: 'हिंग्लिश (Mix)',
    bcp47: 'hi-IN',
    scriptHint: 'Hindi + English mix mein bolein',
    samplePhrase: 'Main Haryana mein rehta hoon aur kheti karta hoon',
    welcomeGreeting:
      'Namaste! Main Bolo hoon. Aap bina jhijhak apni aam bolchaal mein baat kar sakte hain. Main aapke liye sahi sarkari yojanaen dhoondhunga. Batayein, aap kis rajya mein rehte hain?',
  },
  {
    code: 'en',
    name: 'English (India)',
    nativeName: 'English',
    bcp47: 'en-IN',
    scriptHint: 'Speak naturally in English',
    samplePhrase: 'I live in Maharashtra and work as a daily wage labourer',
    welcomeGreeting:
      'Hello! I am Bolo, your voice assistant for Indian government welfare schemes. Just speak naturally—no forms needed. Which state or city do you live in?',
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    bcp47: 'bn-IN',
    scriptHint: 'বাংলায় কথা বলুন',
    samplePhrase: 'আমি পশ্চিমবঙ্গে থাকি এবং আমার ২ একর জমি আছে',
    welcomeGreeting:
      'নমস্কার! আমি বলো। সরকারি প্রকল্প ও সাহায্য খুঁজে পেতে আমি আপনাকে সাহায্য করব। আপনি কোন রাজ্যে থাকেন বলুন?',
  },
  {
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    bcp47: 'mr-IN',
    scriptHint: 'मराठीत बोला',
    samplePhrase: 'मी महाराष्ट्रात राहतो आणि शेती करतो',
    welcomeGreeting:
      'नमस्कार! मी बोलो आहे. तुम्हाला योग्य सरकारी योजना शोधण्यात आणि अर्ज समजून घेण्यात मी मदत करेन. तुम्ही कोणत्या राज्यात आणि जिल्ह्यात राहता?',
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    bcp47: 'ta-IN',
    scriptHint: 'தமிழில் பேசுங்கள்',
    samplePhrase: 'நான் தமிழ்நாட்டில் வசிக்கிறேன், விவசாயம் செய்கிறேன்',
    welcomeGreeting:
      'வணக்கம்! நான் போலோ. உங்களுக்கு ஏற்ற அரசு நலத்திட்டங்களைக் கண்டறிய நான் உதவுவேன். நீங்கள் எந்த மாநிலத்தில் வசிக்கிறீர்கள்?',
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    bcp47: 'te-IN',
    scriptHint: 'తెలుగులో మాట్లాడండి',
    samplePhrase: 'నేను ఆంధ్రప్రదేశ్ లో ఉంటాను, నాకు రెండు ఎకరాల భూమి ఉంది',
    welcomeGreeting:
      'నమస్కారం! నేను బోలో. మీకు అర్హత ఉన్న ప్రభుత్వ పథకాలను కనుగొనడంలో నేను సహాయం చేస్తాను. మీరు ఏ రాష్ట్రంలో నివసిస్తున్నారు?',
  },
  {
    code: 'gu',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    bcp47: 'gu-IN',
    scriptHint: 'ગુજરાતીમાં બોલો',
    samplePhrase: 'હું ગુજરાતમાં રહું છું અને ખેતી કરું છું',
    welcomeGreeting:
      'નમસ્તે! હું બોલો છું. તમને યોગ્ય સરકારી યોજનાઓ શોધવામાં અને અરજી સમજવામાં હું મદદ કરીશ. તમે કયા રાજ્યમાં રહો છો?',
  },
  {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    bcp47: 'kn-IN',
    scriptHint: 'ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ',
    samplePhrase: 'ನಾನು ಕರ್ನಾಟಕದಲ್ಲಿ ವಾಸಿಸುತ್ತಿದ್ದೇನೆ ಮತ್ತು ರೈತನಾಗಿದ್ದೇನೆ',
    welcomeGreeting:
      'ನಮಸ್ಕಾರ! ನಾನು ಬೋಲೋ. ನಿಮಗೆ ಸೂಕ್ತವಾದ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳನ್ನು ಹುಡುಕಲು ನಾನು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ನೀವು ಯಾವ ರಾಜ್ಯದಲ್ಲಿ ವಾಸಿಸುತ್ತಿದ್ದೀರಿ?',
  },
  {
    code: 'ml',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    bcp47: 'ml-IN',
    scriptHint: 'മലയാളത്തിൽ സംസാരിക്കൂ',
    samplePhrase: 'ഞാൻ കേരളത്തിലാണ് താമസിക്കുന്നത്',
    welcomeGreeting:
      'നമസ്കാരം! ഞാൻ ബോലോ ആണ്. നിങ്ങൾക്ക് അനുയോജ്യമായ സർക്കാർ പദ്ധതികൾ കണ്ടെത്താൻ ഞാൻ സഹായിക്കാം. നിങ്ങൾ ഏത് സംസ്ഥാനത്താണ് താമസിക്കുന്നത്?',
  },
  {
    code: 'pa',
    name: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    bcp47: 'pa-IN',
    scriptHint: 'ਪੰਜਾਬੀ ਵਿੱਚ ਬੋਲੋ',
    samplePhrase: 'ਮੈਂ ਪੰਜਾਬ ਵਿੱਚ ਰਹਿੰਦਾ ਹਾਂ ਅਤੇ ਖੇਤੀ ਕਰਦਾ ਹਾਂ',
    welcomeGreeting:
      'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਬੋਲੋ ਹਾਂ। ਮੈਂ ਤੁਹਾਡੀ ਭਾਸ਼ਾ ਵਿੱਚ ਸਹੀ ਸਰਕਾਰੀ ਸਕੀਮਾਂ ਲੱਭਣ ਵਿੱਚ ਮਦਦ ਕਰਾਂਗਾ। ਤੁਸੀਂ ਕਿਸ ਸੂਬੇ ਵਿੱਚ ਰਹਿੰਦੇ ਹੋ?',
  },
  {
    code: 'or',
    name: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    bcp47: 'or-IN',
    scriptHint: 'ଓଡ଼ିଆରେ କୁହନ୍ତୁ',
    samplePhrase: 'ମୁଁ ଓଡ଼ିଶାରେ ରୁହେ ଏବଂ ଚାଷ କରେ',
    welcomeGreeting:
      'ନମସ୍କାର! ମୁଁ ବୋଲୋ। ଆପଣଙ୍କ ପାଇଁ ଉପଯୁକ୍ତ ସରକାରୀ ଯୋଜନା ଖୋଜିବାରେ ମୁଁ ସାହାଯ୍ୟ କରିବି। ଆପଣ କେଉଁ ରାଜ୍ୟରେ ରୁହନ୍ତି?',
  },
  {
    code: 'as',
    name: 'Assamese',
    nativeName: 'অসমীয়া',
    bcp47: 'as-IN',
    scriptHint: 'অসমীয়াত কওক',
    samplePhrase: 'মই অসমত থাকো আৰু খেতি কৰোঁ',
    welcomeGreeting:
      'নমস্কাৰ! মই বলো। আপোনাৰ বাবে উপযুক্ত চৰকাৰী আঁচনি বিচৰাত মই সহায় কৰিম। আপুনি কোন ৰাজ্যত থাকে?',
  },
  {
    code: 'ur',
    name: 'Urdu',
    nativeName: 'اردو',
    bcp47: 'ur-IN',
    scriptHint: 'اردو میں بولیں',
    samplePhrase: 'میں اتر پردیش میں رہتا ہوں اور مزدوری کرتا ہوں',
    welcomeGreeting:
      'آداب! میں بولو ہوں۔ میں آپ کی زبان میں صحیح سرکاری اسکیمیں تلاش کرنے میں آپ کی مدد کروں گا۔ آپ کس ریاست میں رہتے ہیں؟',
  },
];

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) ?? SUPPORTED_LANGUAGES[0];
}
