import type {
  EligibilityStatus,
  LanguageCode,
  Scheme,
  SchemeMatch,
  UserProfile,
} from '../../shared/types.js';
import { SCHEMES } from '../data/schemes.js';

function getLocalizedSchemeName(scheme: Scheme, lang: LanguageCode): string {
  return scheme.localNames[lang] ?? scheme.localNames.hi ?? scheme.name;
}

function buildSpokenExplanation(
  scheme: Scheme,
  status: EligibilityStatus,
  reasons: string[],
  lang: LanguageCode
): string {
  const name = getLocalizedSchemeName(scheme, lang);
  const reasonText = reasons.slice(0, 2).join(', ');

  if (lang === 'hi') {
    const statusText =
      status === 'likely_eligible'
        ? 'आपकी बताई जानकारी के अनुसार आप इसके लिए संभावित रूप से पात्र लगते हैं'
        : 'आप इसके पात्र हो सकते हैं, कृपया पोर्टल या CSC पर दस्तावेज़ जाँच कराएं';
    return `${name}: ${scheme.shortBenefit}। यह आपके लिए उपयोगी है क्योंकि ${reasonText}। ${statusText} (अंतिम पात्रता सरकारी सत्यापन पर निर्भर करती है)।`;
  }

  if (lang === 'hien') {
    const statusText =
      status === 'likely_eligible'
        ? 'Aapki details ke hisaab se aap iske liye likely eligible lagte hain'
        : 'Aap iske liye eligible ho sakte hain, official portal ya CSC par verify zaroor karayein';
    return `${name}: Ismein aapko ${scheme.shortBenefit} milta hai. Yeh aapke liye match karta hai kyunki ${reasonText}. ${statusText}.`;
  }

  const statusText =
    status === 'likely_eligible'
      ? 'Based on what you shared, you appear likely eligible'
      : 'You may qualify, subject to official document verification';
  return `${name} offers ${scheme.shortBenefit}. It matches your profile because ${reasonText}. ${statusText} (final approval requires official verification).`;
}

export function matchSchemes(
  profile: UserProfile,
  lang: LanguageCode = 'hi',
  limit = 8
): SchemeMatch[] {
  const results: SchemeMatch[] = [];

  for (const scheme of SCHEMES) {
    // State filter
    if (scheme.level === 'state') {
      if (!profile.state) continue;
      const normalizedState = profile.state.toLowerCase();
      const matchesState = scheme.states.some((s) => s.toLowerCase() === normalizedState);
      if (!matchesState) continue;
    }

    let score = 0;
    let hardMismatch = false;
    const reasons: string[] = [];

    const c = scheme.criteria;

    // Hard checks where profile explicitly contradicts criteria
    if (c.gender && profile.gender && profile.gender !== c.gender) {
      hardMismatch = true;
    }
    if (c.minAge !== undefined && profile.age !== undefined && profile.age < c.minAge) {
      hardMismatch = true;
    }
    if (c.maxAge !== undefined && profile.age !== undefined && profile.age > c.maxAge) {
      hardMismatch = true;
    }
    if (
      c.maxAnnualIncome !== undefined &&
      profile.annualIncome !== undefined &&
      profile.annualIncome > c.maxAnnualIncome * 1.15
    ) {
      hardMismatch = true;
    }
    if (c.areaType && profile.areaType && profile.areaType !== c.areaType) {
      hardMismatch = true;
    }
    if (c.requiresLand && profile.farmsLand === false && (profile.landAcres ?? 0) === 0) {
      hardMismatch = true;
    }

    if (hardMismatch) continue;

    // State boost
    if (scheme.level === 'state' && profile.state) {
      score += 28;
      reasons.push(`you live in ${profile.state}`);
    }

    // Occupation match
    if (c.occupations && profile.occupation) {
      if (c.occupations.includes(profile.occupation)) {
        score += 32;
        reasons.push(`your work (${profile.occupation.replace('_', ' ')})`);
      } else if (profile.farmsLand && c.occupations.includes('farmer')) {
        score += 28;
        reasons.push('you cultivate land');
      } else {
        score -= 12;
      }
    }

    // Land ownership
    if (c.requiresLand && ((profile.landAcres ?? 0) > 0 || profile.farmsLand)) {
      score += 24;
      reasons.push(
        profile.landAcres
          ? `you have ${profile.landAcres} acre land`
          : 'you own agricultural land'
      );
    }

    // Needs alignment
    if (profile.needs.includes(scheme.category)) {
      score += 26;
      reasons.push(`your interest in ${scheme.category.replace('_', ' ')}`);
    }

    // Income / BPL alignment
    if (c.maxAnnualIncome !== undefined && profile.annualIncome !== undefined) {
      if (profile.annualIncome <= c.maxAnnualIncome) {
        score += 18;
        reasons.push('your household income fits the limit');
      }
    }
    if (c.requiresBplOrRation && profile.bplOrRationCard) {
      score += 16;
      reasons.push('you hold a Ration/BPL card');
    }

    // Age match
    if (c.minAge !== undefined && profile.age !== undefined && profile.age >= c.minAge) {
      score += 14;
      reasons.push(`your age (${profile.age})`);
    }

    // Special tags
    if (c.specialTags) {
      if (c.specialTags.includes('girl_child') && profile.hasGirlChild) {
        score += 35;
        reasons.push('you have a daughter');
      }
      if (c.specialTags.includes('pregnant_lactating') && profile.isPregnantOrLactating) {
        score += 38;
        reasons.push('maternity support needed');
      }
      if (c.specialTags.includes('widow') && profile.isWidow) {
        score += 38;
        reasons.push('widow pension support');
      }
      if (c.specialTags.includes('student') && profile.occupation === 'student') {
        score += 30;
        reasons.push('you are a student');
      }
    }

    // Gender match boost
    if (c.gender && profile.gender === c.gender) {
      score += 15;
    }

    // General baseline for universal schemes like PM-JAY / e-Shram / MGNREGA when income is modest or unknown
    if (scheme.id === 'pm-jay' && (profile.annualIncome === undefined || profile.annualIncome <= 250000 || profile.age && profile.age >= 70)) {
      score += 12;
      if (reasons.length === 0) reasons.push('healthcare protection for families');
    }
    if (scheme.id === 'pmay-g' && profile.areaType !== 'urban' && profile.needs.includes('housing')) {
      score += 20;
    }

    if (score < 14) continue;

    let status: EligibilityStatus = 'potentially_eligible';
    if (score >= 45 && reasons.length >= 2) {
      status = 'likely_eligible';
    } else if (score < 26) {
      status = 'check_required';
    }

    const finalReasons =
      reasons.length > 0 ? reasons : ['it aligns with your state and general welfare profile'];

    const verificationNote =
      'Potential eligibility estimated by Bolo from your spoken details. Official eligibility is verified only after Aadhaar/document checks on the government portal or CSC.';

    results.push({
      scheme,
      status,
      confidenceScore: Math.min(98, Math.max(35, score)),
      matchedReasons: finalReasons,
      verificationNote,
      spokenExplanation: buildSpokenExplanation(scheme, status, finalReasons, lang),
    });
  }

  return results
    .sort((a, b) => b.confidenceScore - a.confidenceScore)
    .slice(0, limit);
}

export function getAllSchemes(filters?: { state?: string; category?: string; query?: string }): Scheme[] {
  return SCHEMES.filter((s) => {
    if (filters?.state && filters.state !== 'ALL') {
      const st = filters.state.toLowerCase();
      if (s.level === 'state' && !s.states.some((x) => x.toLowerCase() === st)) {
        return false;
      }
    }
    if (filters?.category && filters.category !== 'all') {
      if (s.category !== filters.category) return false;
    }
    if (filters?.query) {
      const q = filters.query.toLowerCase();
      const hay = `${s.name} ${s.shortBenefit} ${s.category} ${s.states.join(' ')} ${Object.values(s.localNames).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
