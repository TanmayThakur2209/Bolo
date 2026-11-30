export type LanguageCode =
  | 'auto'
  | 'hi'
  | 'hien'
  | 'en'
  | 'bn'
  | 'mr'
  | 'ta'
  | 'te'
  | 'gu'
  | 'kn'
  | 'ml'
  | 'pa'
  | 'or'
  | 'as'
  | 'ur';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  bcp47: string;
  scriptHint: string;
  samplePhrase: string;
  welcomeGreeting: string;
}

export type ConversationStage =
  | 'welcome'
  | 'location'
  | 'occupation'
  | 'demographics'
  | 'needs'
  | 'confirm_details'
  | 'recommendations'
  | 'guidance'
  | 'summary';

export type OccupationType =
  | 'farmer'
  | 'daily_wage'
  | 'student'
  | 'homemaker'
  | 'self_employed'
  | 'artisan'
  | 'street_vendor'
  | 'senior_citizen'
  | 'unemployed'
  | 'salaried';

export type NeedCategory =
  | 'agriculture'
  | 'healthcare'
  | 'housing'
  | 'education'
  | 'women_child'
  | 'pension'
  | 'employment'
  | 'financial_aid';

export interface UserProfile {
  state?: string;
  district?: string;
  areaType?: 'rural' | 'urban';
  occupation?: OccupationType;
  farmsLand?: boolean;
  landAcres?: number;
  annualIncome?: number; // in INR
  age?: number;
  gender?: 'female' | 'male' | 'other';
  bplOrRationCard?: boolean;
  hasGirlChild?: boolean;
  isPregnantOrLactating?: boolean;
  isWidow?: boolean;
  hasDisability?: boolean;
  socialCategory?: 'SC' | 'ST' | 'OBC' | 'General' | 'Minority';
  needs: NeedCategory[];
  confirmedNumbers: boolean;
}

export type EligibilityStatus = 'likely_eligible' | 'potentially_eligible' | 'check_required';

export interface Scheme {
  id: string;
  name: string;
  localNames: Partial<Record<LanguageCode, string>>;
  level: 'central' | 'state';
  states: string[]; // ['ALL'] for central or specific state names
  category: NeedCategory;
  ministryOrDepartment: string;
  shortBenefit: string;
  benefitDetails: string;
  eligibilitySummary: string;
  criteria: {
    occupations?: OccupationType[];
    minAge?: number;
    maxAge?: number;
    maxAnnualIncome?: number;
    requiresLand?: boolean;
    maxLandAcres?: number;
    gender?: 'female' | 'male';
    areaType?: 'rural' | 'urban';
    requiresBplOrRation?: boolean;
    specialTags?: Array<'girl_child' | 'pregnant_lactating' | 'widow' | 'disability' | 'student' | 'artisan' | 'street_vendor'>;
  };
  requiredDocuments: string[];
  applicationSteps: string[];
  officialUrl: string;
  portalName: string;
  assistanceCenters: string[];
  helpline?: string;
  deadlineInfo: string;
  sourceVerifiedNote: string;
}

export interface SchemeMatch {
  scheme: Scheme;
  status: EligibilityStatus;
  confidenceScore: number;
  matchedReasons: string[];
  verificationNote: string;
  spokenExplanation: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: LanguageCode;
  timestamp: number;
  confidence?: number;
  engine?: 'groq_whisper' | 'web_speech' | 'text';
  interrupted?: boolean;
  recommendedSchemes?: SchemeMatch[];
  selectedSchemeId?: string;
  needsClarification?: boolean;
}

export interface VoiceStatusResponse {
  groqSttConfigured: boolean;
  llmConfigured: boolean;
  supportedLanguages: LanguageOption[];
  modeLabel: string;
}

export interface ConversationResponse {
  replyText: string;
  detectedLanguage: LanguageCode;
  activeLanguage: LanguageCode;
  stage: ConversationStage;
  profile: UserProfile;
  matches: SchemeMatch[];
  needsClarification: boolean;
  confirmationPending?: string;
  quickReplies: string[];
  selectedScheme?: SchemeMatch;
  summaryText?: string;
}
