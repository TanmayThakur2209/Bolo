import type {
  ConversationResponse,
  ConversationStage,
  LanguageCode,
  SchemeMatch,
  UserProfile,
} from '../../shared/types.js';
import { SCHEMES } from '../data/schemes.js';
import { detectLanguageFromText } from './languageDetector.js';
import { extractProfileUpdates } from './nluExtractor.js';
import { matchSchemes } from './schemeMatcher.js';

export interface ConversationInput {
  text: string;
  language: LanguageCode;
  confidence?: number;
  profile: UserProfile;
  stage: ConversationStage;
  selectedSchemeId?: string;
  lastBotReply?: string;
}

function mergeProfile(base: UserProfile, updates: Partial<UserProfile>, addedNeeds: UserProfile['needs']): UserProfile {
  const mergedNeeds = Array.from(new Set([...(base.needs ?? []), ...addedNeeds]));
  const merged: UserProfile = {
    ...base,
    ...updates,
    needs: mergedNeeds,
  };
  if (updates.landAcres !== undefined && updates.landAcres !== base.landAcres) {
    merged.confirmedNumbers = false;
  }
  if (updates.annualIncome !== undefined && updates.annualIncome !== base.annualIncome) {
    merged.confirmedNumbers = false;
  }
  if (updates.age !== undefined && updates.age !== base.age) {
    merged.confirmedNumbers = false;
  }
  return merged;
}

function formatIncome(annual?: number): string {
  if (!annual) return '';
  if (annual >= 100000) return `₹${(annual / 100000).toFixed(1)} Lakh/year`;
  return `₹${annual.toLocaleString('en-IN')}/year`;
}

function localizedPhrase(
  lang: LanguageCode,
  variants: Partial<Record<LanguageCode, string>> & { en: string; hi: string; hien: string }
): string {
  return variants[lang] ?? variants.hi ?? variants.en;
}

function buildNumberConfirmationText(profile: UserProfile, lang: LanguageCode): string {
  const parts: string[] = [];
  if (profile.state) parts.push(profile.state);
  if (profile.landAcres !== undefined && profile.landAcres > 0) parts.push(`${profile.landAcres} acre`);
  if (profile.age !== undefined) parts.push(`${profile.age} years`);
  if (profile.annualIncome !== undefined) parts.push(formatIncome(profile.annualIncome));

  const summary = parts.join(', ');
  return localizedPhrase(lang, {
    hi: `मैंने यह जानकारी नोट की है: ${summary}। क्या यह बिल्कुल सही है? (हाँ कहें या बदलाव बताएं)`,
    hien: `Maine yeh details note ki hain: ${summary}. Kya yeh bilkul sahi hai? ("Haan" bolein ya jo badalna ho woh batayein)`,
    en: `Just to confirm these numbers: ${summary}. Is that right? (Say Yes or tell me what to correct)`,
    bn: `আমি এই তথ্যগুলো নোট করেছি: ${summary}। এটা কি ঠিক আছে?`,
    mr: `मी ही माहिती नोंदवली आहे: ${summary}. ही माहिती बरोबर आहे का?`,
    ta: `நான் குறிப்பிட்ட விவரங்கள்: ${summary}. இது சரியா?`,
    te: `నేను నమోదు చేసిన వివరాలు: ${summary}. ఇది సరైనదేనా?`,
    gu: `મેં આ વિગતો નોંધી છે: ${summary}. શું આ સાચું છે?`,
    kn: `ನಾನು ನಮೂದಿಸಿದ ವಿವರಗಳು: ${summary}. ಇದು ಸರಿಯಾಗಿದೆಯೇ?`,
    ml: `ഞാൻ രേഖപ്പെടുത്തിയ വിവരങ്ങൾ: ${summary}. ഇത് ശരിയാണോ?`,
    pa: `ਮੈਂ ਇਹ ਵੇਰਵੇ ਨੋਟ ਕੀਤੇ ਹਨ: ${summary}। ਕੀ ਇਹ ਸਹੀ ਹਨ?`,
    or: `ମୁଁ ଏହି ବିବରଣୀ ନୋଟ୍ କରିଛି: ${summary}। ଏହା ଠିକ୍ ଅଛି କି?`,
    as: `মই এই তথ্যসমূহ টুকি লৈছোঁ: ${summary}। এইটো শুদ্ধ নে?`,
    ur: `میں نے یہ تفصیلات نوٹ کی ہیں: ${summary}۔ کیا یہ بالکل درست ہے؟`,
  });
}

function buildGuidanceReply(match: SchemeMatch, lang: LanguageCode): string {
  const s = match.scheme;
  const localTitle = s.localNames[lang] ?? s.localNames.hi ?? s.name;
  const docs = s.requiredDocuments.slice(0, 4).join(', ');
  const steps = s.applicationSteps.map((st, idx) => `${idx + 1}. ${st}`).join(' ');
  const center = s.assistanceCenters[0] ?? 'nearest CSC';

  if (lang === 'hi') {
    return `${localTitle} के लिए आवेदन गाइड:\n• लाभ: ${s.shortBenefit}\n• जरूरी कागज़: ${docs}\n• आवेदन के कदम: ${steps}\n• मदद केंद्र: ${center} (${s.helpline ? `हेल्पलाइन: ${s.helpline}` : s.portalName})। क्या आप किसी कदम पर सवाल पूछना चाहते हैं?`;
  }
  if (lang === 'hien') {
    return `${localTitle} ke liye step-by-step guide:\n• Fayda: ${s.shortBenefit}\n• Zaroori kagaz: ${docs}\n• Kaise apply karein: ${steps}\n• Madad kendra: ${center} (${s.helpline ? `Helpline: ${s.helpline}` : s.portalName}). Agar koi sawal hai toh poochhein!`;
  }
  return `Step-by-step guide for ${localTitle}:\n• Benefit: ${s.shortBenefit}\n• Documents needed: ${docs}\n• How to apply: ${steps}\n• Offline help: ${center}${s.helpline ? ` (Helpline: ${s.helpline})` : ''}. Ask me if any step is unclear!`;
}

function buildSummaryReply(profile: UserProfile, matches: SchemeMatch[], lang: LanguageCode): string {
  if (matches.length === 0) {
    return localizedPhrase(lang, {
      hi: 'अभी तक कोई पक्की योजना मेल नहीं खाई है। कृपया अपना राज्य, काम या जरूरत थोड़ा और स्पष्ट बताएं।',
      hien: 'Abhi koi scheme match nahi hui hai. Kripya apna state, kaam ya zaroorat thoda aur batayein.',
      en: 'No schemes matched yet. Please share your state, work, or what support you need.',
    });
  }

  const top = matches.slice(0, 3);
  const names = top.map((m) => m.scheme.localNames[lang] ?? m.scheme.localNames.hi ?? m.scheme.name).join(', ');
  const docs = Array.from(new Set(top.flatMap((m) => m.scheme.requiredDocuments))).slice(0, 5).join(', ');

  if (lang === 'hi') {
    return `आपका बोलो सारांश तैयार है! ${profile.state ? `${profile.state} के लिए ` : ''}आपके लिए ${matches.length} प्रमुख योजनाएं मिली हैं, जैसे: ${names}। सबसे पहले ये मुख्य कागज़ तैयार रखें: ${docs}। आप नजदीकी CSC (जन सेवा केंद्र) या आधिकारिक पोर्टल से आवेदन कर सकते हैं। आप इन्हें "सहेजें" बटन दबाकर सेव कर सकते हैं।`;
  }
  if (lang === 'hien') {
    return `Aapka Bolo Summary tayyar hai! ${profile.state ? `${profile.state} ke liye ` : ''}aapke liye ${matches.length} yojanaen mili hain, jaise: ${names}. Sabse pehle yeh zaroori documents ready rakhein: ${docs}. Aap nazdeeki CSC ya official portal se apply kar sakte hain, aur neeche Save button se inhe save kar sakte hain.`;
  }
  return `Here is your Bolo Summary: We found ${matches.length} matching schemes${profile.state ? ` for ${profile.state}` : ''}, including ${names}. Keep these key documents ready: ${docs}. Remember, Bolo shows potential eligibility—final verification happens on the official portal or at your nearest CSC. You can save these schemes now.`;
}

export function handleConversationTurn(input: ConversationInput): ConversationResponse {
  const detectedLanguage = detectLanguageFromText(input.text, input.language);
  const activeLanguage: LanguageCode =
    input.language === 'auto' ? detectedLanguage : input.language;

  // Low-confidence voice handling
  if (input.confidence !== undefined && input.confidence > 0 && input.confidence < 0.52) {
    const clarify = localizedPhrase(activeLanguage, {
      hi: 'आस-पास शोर की वजह से बात साफ नहीं सुनाई दी। कृपया सिर्फ आखिरी हिस्सा थोड़ा पास और साफ बोलें।',
      hien: 'Shayad aas-paas shor ki wajah se aawaz saaf nahi aayi. Kripya sirf aakhri baat thoda saaf aur dheere bolein.',
      en: 'Background noise made that slightly unclear. Could you please repeat just that last detail a little more clearly?',
      bn: 'চারপাশের শব্দের কারণে কথাটি স্পষ্ট শোনা যায়নি। অনুগ্রহ করে শুধু শেষ কথাটি আবার বলুন।',
      mr: 'आजुबाजूच्या आवाजामुळे स्पष्ट ऐकू आले नाही. कृपया शेवटची माहिती पुन्हा सांगा.',
      ta: 'சுற்றுப்புற சத்தத்தால் தெளிவாகக் கேட்கவில்லை. அந்தக் கடைசி தகவலை மட்டும் மீண்டும் சொல்ல முடியுமா?',
      te: 'చుట్టుపక్కల శబ్దం వల్ల స్పష్టంగా వినిపించలేదు. చివరి విషయాన్ని మళ్ళీ చెప్పగలరా?',
    });
    return {
      replyText: clarify,
      detectedLanguage,
      activeLanguage,
      stage: input.stage,
      profile: input.profile,
      matches: matchSchemes(input.profile, activeLanguage),
      needsClarification: true,
      quickReplies: activeLanguage === 'en' ? ['Repeat', 'Type instead'] : ['दोबारा बोलें', 'टाइप करें'],
    };
  }

  const extracted = extractProfileUpdates(input.text);

  // Repeat request
  if (extracted.wantsRepeat && input.lastBotReply) {
    return {
      replyText: input.lastBotReply,
      detectedLanguage,
      activeLanguage,
      stage: input.stage,
      profile: input.profile,
      matches: matchSchemes(input.profile, activeLanguage),
      needsClarification: false,
      quickReplies: [],
    };
  }

  // Handle explicit confirmation or correction
  let nextProfile = mergeProfile(input.profile, extracted.updates, extracted.addedNeeds);

  if (input.stage === 'confirm_details') {
    if (extracted.detectedConfirmation === 'yes') {
      nextProfile = { ...nextProfile, confirmedNumbers: true };
    } else if (extracted.detectedConfirmation === 'no' || extracted.wantsCorrection) {
      const askFix = localizedPhrase(activeLanguage, {
        hi: 'कोई बात नहीं! बताइए क्या सही करना है — राज्य, उम्र, आमदनी या ज़मीन?',
        hien: 'Koi baat nahi! Batayein kya sahi karna hai — state, umr, income ya zameen?',
        en: 'No problem! Please tell me which detail to update—state, age, income, or land?',
      });
      return {
        replyText: askFix,
        detectedLanguage,
        activeLanguage,
        stage: 'demographics',
        profile: { ...nextProfile, confirmedNumbers: false },
        matches: matchSchemes(nextProfile, activeLanguage),
        needsClarification: false,
        quickReplies: activeLanguage === 'en' ? ['Change age', 'Change income', 'Change land'] : ['उम्र बदलें', 'आमदनी बदलें', 'ज़मीन बदलें'],
      };
    } else if (Object.keys(extracted.updates).length > 0) {
      nextProfile = { ...nextProfile, confirmedNumbers: true };
    }
  }

  // Check if user wants summary
  if (extracted.wantsSummary) {
    const matches = matchSchemes(nextProfile, activeLanguage);
    const summaryText = buildSummaryReply(nextProfile, matches, activeLanguage);
    return {
      replyText: summaryText,
      detectedLanguage,
      activeLanguage,
      stage: 'summary',
      profile: nextProfile,
      matches,
      needsClarification: false,
      summaryText,
      quickReplies: activeLanguage === 'en' ? ['Save recommendations', 'Start over'] : ['योजनाएं सहेजें', 'नई शुरुआत करें'],
    };
  }

  // Check if user selected or named a specific scheme for guidance
  const matchedSchemeByName =
    (input.selectedSchemeId ? SCHEMES.find((s) => s.id === input.selectedSchemeId) : undefined) ??
    SCHEMES.find((s) => {
      const q = input.text.toLowerCase();
      return (
        q.includes(s.id.replace('-', ' ')) ||
        q.includes(s.id) ||
        s.name.toLowerCase().split('(')[0].trim().toLowerCase().split(' ').every((w) => w.length <= 2 || q.includes(w))
      );
    });

  if (matchedSchemeByName && (input.selectedSchemeId || input.stage === 'recommendations' || input.stage === 'guidance')) {
    const allMatches = matchSchemes(nextProfile, activeLanguage);
    const foundMatch =
      allMatches.find((m) => m.scheme.id === matchedSchemeByName.id) ?? {
        scheme: matchedSchemeByName,
        status: 'potentially_eligible' as const,
        confidenceScore: 60,
        matchedReasons: ['selected by you for application guidance'],
        verificationNote: 'Official eligibility is verified on the government portal or CSC.',
        spokenExplanation: matchedSchemeByName.shortBenefit,
      };
    return {
      replyText: buildGuidanceReply(foundMatch, activeLanguage),
      detectedLanguage,
      activeLanguage,
      stage: 'guidance',
      profile: nextProfile,
      matches: allMatches,
      selectedScheme: foundMatch,
      needsClarification: false,
      quickReplies: activeLanguage === 'en' ? ['Give full summary', 'Other schemes'] : ['पूरा सारांश सुनाएं', 'अन्य योजनाएं देखें'],
    };
  }

  // Special prompt-style natural handling: e.g. "Main Haryana mein rehta hoon aur mere paas do acre zameen hai" -> ask if they farm on it!
  if (nextProfile.farmsLand && !nextProfile.occupation) {
    const ackPrefix = nextProfile.state && nextProfile.landAcres
      ? localizedPhrase(activeLanguage, {
          hi: `समझ गया! ${nextProfile.state} और ${nextProfile.landAcres} एकड़ ज़मीन — `,
          hien: `Samajh gaya! ${nextProfile.state} aur ${nextProfile.landAcres} acre zameen — `,
          en: `Got it! ${nextProfile.state} with ${nextProfile.landAcres} acres of land — `,
        })
      : localizedPhrase(activeLanguage, {
          hi: 'समझ गया! ',
          hien: 'Samajh gaya! ',
          en: 'Got it! ',
        });

    const askFarming = localizedPhrase(activeLanguage, {
      hi: 'क्या आप अपनी ज़मीन पर खेती करते हैं?',
      hien: 'Kya aap apni zameen par kheti karte hain?',
      en: 'Do you cultivate crops on your land?',
      bn: 'আপনি কি নিজের জমিতে চাষ করেন?',
      mr: 'तुम्ही तुमच्या जमिनीवर शेती करता का?',
      ta: 'உங்கள் நிலத்தில் நீங்கள் விவசாயம் செய்கிறீர்களா?',
      te: 'మీరు మీ భూమిలో వ్యవసాయం చేస్తున్నారా?',
    });

    return {
      replyText: `${ackPrefix}${askFarming}`,
      detectedLanguage,
      activeLanguage,
      stage: 'occupation',
      profile: nextProfile,
      matches: matchSchemes(nextProfile, activeLanguage),
      needsClarification: false,
      quickReplies: activeLanguage === 'en' ? ['Yes, I farm', 'No, other work'] : ['हाँ, खेती करता हूँ', 'नहीं, मजदूरी/अन्य काम'],
    };
  }

  // Step-by-step single-question flow
  if (!nextProfile.state) {
    const reply = localizedPhrase(activeLanguage, {
      hi: 'कृपया बताएं आप किस राज्य में रहते हैं? (जैसे हरियाणा, महाराष्ट्र, यूपी, बिहार, तमिलनाडु)',
      hien: 'Batayein aap kis rajya (state) mein rehte hain? Jaise Haryana, UP, Bihar, Maharashtra...',
      en: 'Which state or city do you currently live in?',
      bn: 'আপনি কোন রাজ্যে থাকেন বলুন? (যেমন পশ্চিমবঙ্গ, আসাম...)',
      mr: 'तुम्ही कोणत्या राज्यात राहता? (उदा. महाराष्ट्र, कर्नाटक...)',
      ta: 'நீங்கள் எந்த மாநிலத்தில் வசிக்கிறீர்கள்?',
      te: 'మీరు ఏ రాష్ట్రంలో నివసిస్తున్నారు?',
    });
    return {
      replyText: reply,
      detectedLanguage,
      activeLanguage,
      stage: 'location',
      profile: nextProfile,
      matches: [],
      needsClarification: false,
      quickReplies: ['Haryana', 'Uttar Pradesh', 'Maharashtra', 'Bihar', 'West Bengal', 'Tamil Nadu'],
    };
  }

  if (!nextProfile.occupation) {
    const reply = localizedPhrase(activeLanguage, {
      hi: `अच्छा, ${nextProfile.state}! आप क्या काम करते हैं — खेती, दिहाड़ी मजदूरी, पढ़ाई, दुकान या घर संभालते हैं?`,
      hien: `Accha, ${nextProfile.state}! Aap kya kaam karte hain — kheti, mazdoori, padhai, dukaan ya ghar ka kaam?`,
      en: `Great, ${nextProfile.state}! What work do you do—farming, daily-wage labour, student, small business, or homemaker?`,
      bn: `ভালো, ${nextProfile.state}! আপনি কী কাজ করেন — চাষাবাদ, দিনমজুরি, পড়াশোনা না গৃহিণী?`,
      mr: `छान, ${nextProfile.state}! तुम्ही काय काम करता — शेती, मजुरी, शिक्षण की घरकाम?`,
      ta: `நல்லது, ${nextProfile.state}! நீங்கள் என்ன வேலை செய்கிறீர்கள் — விவசாயம், கூலி வேலை, மாணவர் அல்லது இல்லத்தரசி?`,
      te: `బాగుంది, ${nextProfile.state}! మీరు ఏ పని చేస్తారు — వ్యవసాయం, కూలీ పని, విద్యార్థి లేదా గృహిణి?`,
    });
    return {
      replyText: reply,
      detectedLanguage,
      activeLanguage,
      stage: 'occupation',
      profile: nextProfile,
      matches: matchSchemes(nextProfile, activeLanguage),
      needsClarification: false,
      quickReplies:
        activeLanguage === 'en'
          ? ['Farmer', 'Daily wage worker', 'Student', 'Homemaker', 'Artisan / Vendor']
          : ['किसान (खेती)', 'दिहाड़ी मजदूर', 'छात्र (पढ़ाई)', 'महिला / गृहिणी', 'कारीगर / दुकान'],
    };
  }

  if (nextProfile.age === undefined || nextProfile.annualIncome === undefined) {
    const missingAge = nextProfile.age === undefined;
    const reply = missingAge
      ? localizedPhrase(activeLanguage, {
          hi: 'समझ गया। आपकी उम्र लगभग कितनी है, और क्या आपके पास राशन कार्ड या BPL कार्ड है?',
          hien: 'Samajh gaya. Aapki umr (age) kitni hai, aur kya aapke paas Ration Card hai?',
          en: 'Got it. How old are you, and does your family have a Ration Card?',
          bn: 'বুঝেছি। আপনার বয়স কত এবং আপনার কি রেশন কার্ড আছে?',
          mr: 'समजले. तुमचे वय किती आहे आणि तुमच्याकडे रेशन कार्ड आहे का?',
          ta: 'புரிந்தது. உங்கள் வயது என்ன, ரேஷன் கார்டு உள்ளதா?',
          te: 'అర్థమైంది. మీ వయస్సు ఎంత, రేషన్ కార్డు ఉందా?',
        })
      : localizedPhrase(activeLanguage, {
          hi: 'लगभग आपकी सालाना या महीने की पारिवारिक कमाई कितनी है?',
          hien: 'Aapke parivar ki mahine ya saal ki lagbhag kamai kitni hai?',
          en: 'Roughly what is your monthly or annual household income?',
          bn: 'আপনার পরিবারের মাসিক বা বার্ষিক আয় আনুমানিক কত?',
          mr: 'तुमच्या कुटुंबाचे महिन्याचे किंवा वार्षिक उत्पन्न अंदाजे किती आहे?',
          ta: 'உங்கள் குடும்பத்தின் மாத அல்லது ஆண்டு வருமானம் சுமார் எவ்வளவு?',
          te: 'మీ కుటుంబ నెలవారీ లేదా వార్షిక ఆదాయం సుమారు ఎంత?',
        });
    return {
      replyText: reply,
      detectedLanguage,
      activeLanguage,
      stage: 'demographics',
      profile: nextProfile,
      matches: matchSchemes(nextProfile, activeLanguage),
      needsClarification: false,
      quickReplies: missingAge
        ? activeLanguage === 'en'
          ? ['Age 35, Ration Card', 'Age 62, Senior citizen', 'Age 20, Student']
          : ['उम्र 35, राशन कार्ड है', 'उम्र 62, बुजुर्ग', 'उम्र 22, छात्र']
        : activeLanguage === 'en'
          ? ['Under ₹1 Lakh/year', '₹1 to ₹2.5 Lakh/year', 'Above ₹3 Lakh/year']
          : ['1 लाख से कम सालाना', '1 से 2.5 लाख सालाना', '10 हजार महीना'],
    };
  }

  if (nextProfile.needs.length === 0 && input.stage !== 'needs') {
    const reply = localizedPhrase(activeLanguage, {
      hi: 'अभी आपको किस तरह की सरकारी मदद सबसे ज़्यादा चाहिए — खेती, इलाज (अस्पताल), पक्का घर, पढ़ाई, पेंशन या रोजगार?',
      hien: 'Abhi aapko kis cheez mein sabse zyada madad chahiye — kheti, hospital/ilaj, pakka ghar, padhai, pension ya rozgar?',
      en: 'What kind of government support do you need most right now—farming, healthcare, housing, education, pension, or employment?',
      bn: 'এখন আপনার কোন ধরনের সাহায্য সবচেয়ে বেশি দরকার — কৃষি, চিকিৎসা, বাড়ি, পড়াশোনা, পেনশন না কাজ?',
      mr: 'सध्या तुम्हाला कशासाठी मदत हवी आहे — शेती, आरोग्य, घरकुल, शिक्षण, पेन्शन की रोजगार?',
      ta: 'தற்போது உங்களுக்கு எந்த உதவி அதிகம் தேவை — விவசாயம், மருத்துவம், வீடு, கல்வி, ஓய்வூதியம் அல்லது வேலைவாய்ப்பு?',
      te: 'ప్రస్తుతం మీకు ఏ సహాయం అవసరం — వ్యవసాయం, ఆరోగ్యం, ఇల్లు, చదువు, పెన్షన్ లేదా ఉపాధి?',
    });
    return {
      replyText: reply,
      detectedLanguage,
      activeLanguage,
      stage: 'needs',
      profile: nextProfile,
      matches: matchSchemes(nextProfile, activeLanguage),
      needsClarification: false,
      quickReplies:
        activeLanguage === 'en'
          ? ['Farming & Housing', 'Healthcare (Ayushman)', 'Pension & Financial Aid', 'Education & Jobs']
          : ['खेती और घर', 'इलाज (आयुष्मान)', 'पेंशन और आर्थिक मदद', 'पढ़ाई और रोजगार'],
    };
  }

  // Numerical confirmation gate if numbers present and not yet confirmed
  const hasImportantNumbers =
    nextProfile.age !== undefined ||
    nextProfile.annualIncome !== undefined ||
    (nextProfile.landAcres !== undefined && nextProfile.landAcres > 0);

  if (hasImportantNumbers && !nextProfile.confirmedNumbers && input.stage !== 'recommendations') {
    const confirmMsg = buildNumberConfirmationText(nextProfile, activeLanguage);
    return {
      replyText: confirmMsg,
      detectedLanguage,
      activeLanguage,
      stage: 'confirm_details',
      profile: nextProfile,
      matches: matchSchemes(nextProfile, activeLanguage),
      needsClarification: false,
      confirmationPending: confirmMsg,
      quickReplies: activeLanguage === 'en' ? ['Yes, correct', 'No, edit details'] : ['हाँ, बिल्कुल सही है', 'नहीं, सुधार करना है'],
    };
  }

  // Recommendations stage!
  const matches = matchSchemes(nextProfile, activeLanguage);
  const topNames = matches
    .slice(0, 3)
    .map((m) => m.scheme.localNames[activeLanguage] ?? m.scheme.localNames.hi ?? m.scheme.name)
    .join(', ');

  const recIntro =
    matches.length > 0
      ? localizedPhrase(activeLanguage, {
          hi: `बढ़िया! आपकी जानकारी के आधार पर मैंने ${matches.length} संभावित योजनाएं ढूंढी हैं — जिनमें प्रमुख हैं: ${topNames}। ध्यान रखें कि यह संभावित पात्रता है; अंतिम जांच आधिकारिक पोर्टल या CSC पर होती है। आप किसी भी योजना पर टैप करें या उसका नाम बोलें, मैं आवेदन के पूरे कदम बताऊँगा।`,
          hien: `Badhiya! Aapki details ke hisaab se maine ${matches.length} potential schemes dhoondhi hain, jaise: ${topNames}. Yeh sambhavit eligibility hai; official verification portal ya CSC par hota hai. Kisi bhi scheme par tap karein ya uska naam bolein, main apply karne ke poore steps bataunga!`,
          en: `Great! Based on your profile, I found ${matches.length} potentially eligible schemes, including ${topNames}. Please note this is potential eligibility—official verification happens via the government portal or CSC. Select or name any scheme for step-by-step application guidance!`,
          bn: `দারুণ! আপনার তথ্যের ভিত্তিতে ${matches.length}টি সম্ভাব্য প্রকল্প পাওয়া গেছে, যেমন: ${topNames}। বিস্তারিত জানতে যেকোনো প্রকল্প বেছে নিন।`,
          mr: `छान! तुमच्या माहितीनुसार ${matches.length} संभाव्य योजना सापडल्या आहेत, उदा. ${topNames}. अर्ज प्रक्रिया ऐकण्यासाठी कोणतीही योजना निवडा.`,
        })
      : localizedPhrase(activeLanguage, {
          hi: 'आपकी मौजूदा जानकारी से सीधी योजना कम मिली है। आप "सभी योजनाएं" टैब देख सकते हैं या अपनी दूसरी जरूरत बता सकते हैं।',
          hien: 'Aapki current details se direct schemes kam mili hain. Aap Schemes tab dekh sakte hain ya apni aur zaroorat bata sakte hain.',
          en: 'I found limited direct matches with these details. You can browse all schemes in the Schemes tab or tell me more about your family needs.',
        });

  return {
    replyText: recIntro,
    detectedLanguage,
    activeLanguage,
    stage: 'recommendations',
    profile: { ...nextProfile, confirmedNumbers: true },
    matches,
    needsClarification: false,
    summaryText: buildSummaryReply(nextProfile, matches, activeLanguage),
    quickReplies:
      matches.length > 0
        ? [
            ...(matches.slice(0, 2).map((m) => `Guide: ${m.scheme.name.split('(')[0].trim()}`)),
            activeLanguage === 'en' ? 'Give full summary' : 'पूरा सारांश सुनाएं',
          ]
        : [],
  };
}
