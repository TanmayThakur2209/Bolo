import type { NeedCategory, OccupationType, UserProfile } from '../../shared/types.js';

const STATE_ALIASES: Array<{ canonical: string; aliases: string[] }> = [
  { canonical: 'Haryana', aliases: ['haryana', 'हरियाणा', 'hariyana', 'हरियाना'] },
  { canonical: 'Maharashtra', aliases: ['maharashtra', 'महाराष्ट्र', 'mh', 'mumbai', 'pune', 'nagpur', 'nashik'] },
  { canonical: 'Uttar Pradesh', aliases: ['uttar pradesh', 'उत्तर प्रदेश', 'यूपी', 'up', 'lucknow', 'varanasi', 'kanpur', 'agra', 'noida'] },
  { canonical: 'West Bengal', aliases: ['west bengal', 'পশ্চিমবঙ্গ', 'पश्चिम बंगाल', 'bengal', 'wb', 'kolkata', 'howrah', 'siliguri'] },
  { canonical: 'Tamil Nadu', aliases: ['tamil nadu', 'தமிழ்நாடு', 'तमिलनाडु', 'tn', 'chennai', 'madurai', 'coimbatore'] },
  { canonical: 'Karnataka', aliases: ['karnataka', 'ಕರ್ನಾಟಕ', 'कर्नाटक', 'bengaluru', 'bangalore', 'mysuru', 'hubli'] },
  { canonical: 'Odisha', aliases: ['odisha', 'orissa', 'ଓଡ଼ିଶା', 'ओडिशा', 'bhubaneswar', 'cuttack', 'puri'] },
  { canonical: 'Rajasthan', aliases: ['rajasthan', 'राजस्थान', 'jaipur', 'jodhpur', 'udaipur', 'kota'] },
  { canonical: 'Bihar', aliases: ['bihar', 'बिहार', 'patna', 'gaya', 'muzaffarpur', 'bhagalpur'] },
  { canonical: 'Punjab', aliases: ['punjab', 'ਪੰਜਾਬ', 'पंजाब', 'ludhiana', 'amritsar', 'jalandhar', 'patiala'] },
  { canonical: 'Gujarat', aliases: ['gujarat', 'ગુજરાત', 'गुजरात', 'ahmedabad', 'surat', 'vadodara', 'rajkot'] },
  { canonical: 'Madhya Pradesh', aliases: ['madhya pradesh', 'मध्य प्रदेश', 'mp', 'bhopal', 'indore', 'jabalpur'] },
  { canonical: 'Andhra Pradesh', aliases: ['andhra pradesh', 'ఆంధ్రప్రదేశ్', 'आंध्र प्रदेश', 'vijayawada', 'visakhapatnam'] },
  { canonical: 'Telangana', aliases: ['telangana', 'తెలంగాణ', 'तेलंगाना', 'hyderabad', 'warangal'] },
  { canonical: 'Kerala', aliases: ['kerala', 'കേരളം', 'केरल', 'kochi', 'thiruvananthapuram', 'kozhikode'] },
  { canonical: 'Assam', aliases: ['assam', 'অসম', 'असम', 'guwahati', 'dibrugarh'] },
  { canonical: 'Jharkhand', aliases: ['jharkhand', 'झारखंड', 'ranchi', 'jamshedpur', 'dhanbad'] },
  { canonical: 'Chhattisgarh', aliases: ['chhattisgarh', 'छत्तीसगढ़', 'raipur', 'bilaspur'] },
  { canonical: 'Uttarakhand', aliases: ['uttarakhand', 'उत्तराखंड', 'dehradun', 'haridwar'] },
  { canonical: 'Himachal Pradesh', aliases: ['himachal pradesh', 'हिमाचल प्रदेश', 'shimla', 'kangra'] },
  { canonical: 'Delhi', aliases: ['delhi', 'दिल्ली', 'new delhi', 'नई दिल्ली'] },
  { canonical: 'Jammu and Kashmir', aliases: ['jammu', 'kashmir', 'जम्मू', 'कश्मीर', 'srinagar'] },
];

const HINDI_NUM_WORDS: Record<string, number> = {
  ek: 1, एक: 1, one: 1,
  do: 2, दो: 2, two: 2,
  teen: 3, तीन: 3, three: 3,
  char: 4, chaar: 4, चार: 4, four: 4,
  paanch: 5, panch: 5, पाँच: 5, पांच: 5, five: 5,
  chhe: 6, chhah: 6, छह: 6, six: 6,
  saat: 7, सात: 7, seven: 7,
  aath: 8, आठ: 8, eight: 8,
  nau: 9, नौ: 9, nine: 9,
  das: 10, दस: 10, ten: 10,
  pandra: 15, pandrah: 15, पंद्रह: 15,
  bees: 20, बीस: 20, twenty: 20,
  pachees: 25, पच्चीस: 25,
  tees: 30, तीस: 30, thirty: 30,
  chalis: 40, चालीस: 40, forty: 40,
  pachas: 50, पचास: 50, fifty: 50,
  saath: 60, साठ: 60, sixty: 60,
  sattar: 70, सत्तर: 70, seventy: 70,
  assi: 80, अस्सी: 80, eighty: 80,
};

function normalizeDevanagariDigits(text: string): string {
  const map: Record<string, string> = {
    '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
    '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
  };
  return text.replace(/[०-९]/g, (d) => map[d] ?? d);
}

function parseNumberToken(token: string): number | undefined {
  const clean = normalizeDevanagariDigits(token).replace(/,/g, '').trim();
  if (/^\d+(\.\d+)?$/.test(clean)) return parseFloat(clean);
  return HINDI_NUM_WORDS[clean.toLowerCase()];
}

export interface ExtractedTurn {
  updates: Partial<UserProfile>;
  addedNeeds: NeedCategory[];
  detectedConfirmation?: 'yes' | 'no';
  wantsRepeat?: boolean;
  wantsSummary?: boolean;
  wantsCorrection?: boolean;
  selectedSchemeHint?: string;
}

export function extractProfileUpdates(rawText: string): ExtractedTurn {
  const normalized = normalizeDevanagariDigits(rawText).toLowerCase();
  const updates: Partial<UserProfile> = {};
  const addedNeeds: NeedCategory[] = [];

  // Repeat / summary / yes / no intents
  const wantsRepeat = /\b(repeat|dobara|phir se|फिर से|दोबारा|समझ नहीं आया|not clear)\b/i.test(normalized);
  const wantsSummary = /\b(summary|saaransh|सारांश|sab batao|कुल मिलाकर)\b/i.test(normalized);
  const wantsCorrection = /\b(galat|wrong|nahi change|badalna|गलत|सही नहीं)\b/i.test(normalized);

  let detectedConfirmation: 'yes' | 'no' | undefined;
  if (/^(haan|han|yes|ji|bilkul|sahi|theek|ok|okay|हाँ|हां|जी|सही है|ठीक है|होय|ஆமாம்|అవును|হ্যাঁ)\b/i.test(normalized.trim())) {
    detectedConfirmation = 'yes';
  } else if (/^(nahi|nahin|no|nope|galat|नहीं|ना|गलत)\b/i.test(normalized.trim())) {
    detectedConfirmation = 'no';
  }

  // State extraction
  for (const entry of STATE_ALIASES) {
    if (entry.aliases.some((a) => new RegExp(`(^|\\s|,)${a}(\\s|,|$)`, 'i').test(normalized) || normalized.includes(a))) {
      updates.state = entry.canonical;
      break;
    }
  }

  // Area type
  if (/\b(gaon|village|gramin|rural|dehat|गाँव|गांव|ग्रामीण)\b/i.test(normalized)) {
    updates.areaType = 'rural';
  } else if (/\b(shehar|city|urban|town|nagar|शहर|शहरी|नगर)\b/i.test(normalized)) {
    updates.areaType = 'urban';
  }

  // Land ownership & acres
  const landMatch = normalized.match(/(\d+(?:\.\d+)?|\b[a-z\u0900-\u097F]+\b)\s*(acre|acres|ekad|एकड़|एकड|hectare|हेक्टेयर|bigha|बीघा)/i);
  if (landMatch) {
    const val = parseNumberToken(landMatch[1]);
    if (val !== undefined && val > 0 && val < 500) {
      const unit = landMatch[2].toLowerCase();
      if (unit.includes('hectare') || unit.includes('हेक्टेयर')) {
        updates.landAcres = Number((val * 2.47).toFixed(1));
      } else if (unit.includes('bigha') || unit.includes('बीघा')) {
        updates.landAcres = Number((val * 0.62).toFixed(1));
      } else {
        updates.landAcres = val;
      }
      updates.farmsLand = true;
    }
  }
  if (/\b(zameen|jameen|kheti|khet|ज़मीन|जमीन|खेती|खेत)\b/i.test(normalized)) {
    if (/\b(nahi|no|bina|without|नहीं|बिना)\s+(zameen|jameen|khet|ज़मीन)/i.test(normalized)) {
      updates.farmsLand = false;
      updates.landAcres = 0;
    } else if (updates.farmsLand === undefined) {
      updates.farmsLand = true;
    }
  }

  // Occupation
  const occRules: Array<{ type: OccupationType; pattern: RegExp }> = [
    { type: 'farmer', pattern: /\b(kisan|farmer|kheti|krishi|किसान|खेती|शेतकरी|রাইত|চাষি|விவசாயி|రైతు)\b/i },
    { type: 'daily_wage', pattern: /\b(mazdoor|majdoor|daily wage|labour|labor|dihadi|मजदूर|दिहाड़ी|মজুর|कामगार)\b/i },
    { type: 'student', pattern: /\b(student|padhai|college|school|vidyarthi|छात्र|विद्यार्थी|पढ़ाई|कॉलेज)\b/i },
    { type: 'artisan', pattern: /\b(karigar|artisan|mistri|barhai|carpenter|lohar|darzi|tailor|kumhar|कारीगर|मिस्त्री|दर्जी|बढ़ई)\b/i },
    { type: 'street_vendor', pattern: /\b(rehri|patri|vendor|thela|hawker|रेहड़ी|पटरी|ठेला|फेरीवाला)\b/i },
    { type: 'homemaker', pattern: /\b(homemaker|housewife|grihini|ghar ka kaam|गृहिणी)\b/i },
    { type: 'self_employed', pattern: /\b(dukaan|shop|business|vyapar|self employed|दुकान|व्यापार)\b/i },
    { type: 'unemployed', pattern: /\b(berozgar|unemployed|kaam nahi|बेरोजगार|नौकरी नहीं)\b/i },
  ];
  for (const r of occRules) {
    if (r.pattern.test(normalized)) {
      updates.occupation = r.type;
      break;
    }
  }
  if (!updates.occupation && updates.farmsLand && detectedConfirmation === 'yes') {
    updates.occupation = 'farmer';
  }

  // Age extraction
  const ageMatch =
    normalized.match(/(?:umr|umra|age|उम्र|आयु|वय)\s*(?:is|hai|:)?\s*(\d{1,3})/i) ??
    normalized.match(/(\d{1,3})\s*(?:saal|sal|years|yrs|year old|साल|वर्ष|वर्षे|বছর|ವರ್ಷ)/i);
  if (ageMatch) {
    const age = parseInt(ageMatch[1], 10);
    if (age >= 5 && age <= 110) {
      updates.age = age;
      if (age >= 60 && !updates.occupation) {
        updates.occupation = 'senior_citizen';
      }
    }
  }

  // Income extraction (monthly or annual)
  const lakhMatch = normalized.match(/(\d+(?:\.\d+)?|\b[a-z\u0900-\u097F]+\b)\s*(lakh|lac|लाख)/i);
  const hazarMatch = normalized.match(/(\d+(?:\.\d+)?|\b[a-z\u0900-\u097F]+\b)\s*(hazar|hazaar|thousand|k|हजार|हज़ार)/i);
  const plainRupeesMatch = normalized.match(/(?:rs\.?|₹|rupees|rupay|रुपये|रुपए|income|kamai|aamdani|कमाई|आमदनी)\s*[:\-]?\s*(\d{4,7})/i);

  let incomeVal: number | undefined;
  if (lakhMatch) {
    const v = parseNumberToken(lakhMatch[1]);
    if (v !== undefined) incomeVal = Math.round(v * 100000);
  } else if (hazarMatch) {
    const v = parseNumberToken(hazarMatch[1]);
    if (v !== undefined) incomeVal = Math.round(v * 1000);
  } else if (plainRupeesMatch) {
    incomeVal = parseInt(plainRupeesMatch[1], 10);
  }

  if (incomeVal !== undefined) {
    const isMonthly = /\b(mahina|mahine|month|monthly|per month|pm|महीना|महीने|मासिक)\b/i.test(normalized) || incomeVal <= 35000;
    updates.annualIncome = isMonthly && incomeVal < 60000 ? incomeVal * 12 : incomeVal;
  }

  // Gender & special statuses
  if (/\b(mahila|aurat|woman|female|ladki|behen|wife|patni|महिला|औरत|लड़की|मम्मी|माँ)\b/i.test(normalized) || /\b(rehti|karti|hoon.*mahila)\b/i.test(normalized)) {
    updates.gender = 'female';
  } else if (/\b(purush|man|male|aadmi|ladka|पुरुष|आदमी)\b/i.test(normalized)) {
    updates.gender = 'male';
  }

  if (/\b(bpl|ration card|antyodaya|राशन कार्ड|बीपीएल)\b/i.test(normalized)) {
    updates.bplOrRationCard = true;
  }
  if (/\b(beti|daughter|girl child|ladki|बेटी|लड़की|कन्या)\b/i.test(normalized)) {
    updates.hasGirlChild = true;
    addedNeeds.push('women_child');
  }
  if (/\b(pregnant|garbhvati|pregnancy|delivery|माँ बनने|गर्भवती|प्रसूति)\b/i.test(normalized)) {
    updates.isPregnantOrLactating = true;
    updates.gender = 'female';
    addedNeeds.push('women_child');
  }
  if (/\b(widow|vidhwa|विधवा)\b/i.test(normalized)) {
    updates.isWidow = true;
    updates.gender = 'female';
    addedNeeds.push('women_child', 'pension');
  }

  // Needs extraction
  if (/\b(kheti|fasal|beej|khad|tractor|krishi|farming|agriculture|crop|खेती|फसल|किसान)\b/i.test(normalized)) {
    addedNeeds.push('agriculture');
  }
  if (/\b(ilaj|hospital|dawai|bimar|health|bimari|medical|ayushman|इलाज|अस्पताल|दवाई|बीमारी|स्वास्थ्य)\b/i.test(normalized)) {
    addedNeeds.push('healthcare');
  }
  if (/\b(ghar|makan|awas|house|housing|home|पक्का मकान|घर|आवास|मकान)\b/i.test(normalized)) {
    addedNeeds.push('housing');
  }
  if (/\b(padhai|school|college|scholarship|education|फीस|पढ़ाई|स्कूल|छात्रवृत्ति)\b/i.test(normalized)) {
    addedNeeds.push('education');
  }
  if (/\b(pension|budhapa|old age|पेंशन|बुढ़ापा)\b/i.test(normalized)) {
    addedNeeds.push('pension');
  }
  if (/\b(rozgar|kaam|naukri|job|employment|mazdoori|रोजगार|काम|नौकरी)\b/i.test(normalized)) {
    addedNeeds.push('employment');
  }
  if (/\b(loan|karz|business|vyapar|paise|madad|ऋण|लोन|व्यापार|आर्थिक)\b/i.test(normalized)) {
    addedNeeds.push('financial_aid');
  }
  if (/\b(mahila|gas|ujjwala|beti|matru|महिला|गैस|उज्ज्वला)\b/i.test(normalized)) {
    addedNeeds.push('women_child');
  }

  return {
    updates,
    addedNeeds: Array.from(new Set(addedNeeds)),
    detectedConfirmation,
    wantsRepeat,
    wantsSummary,
    wantsCorrection,
  };
}
