import type {
  ConversationResponse,
  ConversationStage,
  LanguageCode,
  UserProfile,
} from '../../shared/types.js';
import { detectLanguageFromText } from './languageDetector.js';
import { extractProfileUpdates } from './nluExtractor.js';
import { matchSchemes } from './schemeMatcher.js';
import { getLLMConversationTurn } from './llmConversation.js';
import { isGroqConfigured } from './groqAdapter.js';

// Re-export the original rule-based handler for the fallback path
export { handleConversationTurn as handleConversationTurnRuleBased } from './conversationEngine.js';

export interface HybridConversationInput {
  text: string;
  language: LanguageCode;
  confidence?: number;
  profile: UserProfile;
  stage: ConversationStage;
  selectedSchemeId?: string;
  lastBotReply?: string;
}

function mergeProfile(
  base: UserProfile,
  updates: Partial<UserProfile>,
  addedNeeds: UserProfile['needs']
): UserProfile {
  const mergedNeeds = Array.from(new Set([...(base.needs ?? []), ...addedNeeds]));
  return { ...base, ...updates, needs: mergedNeeds };
}

/**
 * Hybrid conversation engine:
 * 1. When GROQ_API_KEY is set:
 *    - Use NLU extractor as a fast pre-pass for profile fields
 *    - Run scheme matcher on preliminary profile to give LLM grounded context
 *    - Call Groq LLaMA for natural multilingual reply + richer profile extraction
 *    - Merge LLM profile deltas (LLM takes priority over rule extractor)
 *    - Re-run scheme matcher on final merged profile
 *    - Falls back to rule engine automatically if LLM call fails
 * 2. When GROQ_API_KEY is not set:
 *    - Use rule-based conversationEngine directly (zero-key mode for judges)
 */
export async function handleHybridConversationTurn(
  input: HybridConversationInput
): Promise<ConversationResponse & { usedLLM: boolean; llmError?: string }> {
  // Low-confidence voice — handle before any LLM call (fast path)
  if (input.confidence !== undefined && input.confidence > 0 && input.confidence < 0.52) {
    const { handleConversationTurn } = await import('./conversationEngine.js');
    const result = handleConversationTurn({
      text: input.text,
      language: input.language,
      confidence: input.confidence,
      profile: input.profile,
      stage: input.stage,
      selectedSchemeId: input.selectedSchemeId,
      lastBotReply: input.lastBotReply,
    });
    return { ...result, usedLLM: false };
  }

  // --- Rule-based pre-pass (always run — fast, no network) ---
  const ruleExtracted = extractProfileUpdates(input.text);
  const detectedLang = detectLanguageFromText(input.text, input.language);
  const activeLang: LanguageCode = input.language === 'auto' ? detectedLang : input.language;

  // Preliminary profile merge from rule extractor
  const prelimProfile = mergeProfile(
    input.profile,
    ruleExtracted.updates,
    ruleExtracted.addedNeeds
  );

  // Get scheme matches with preliminary profile to give LLM grounded context
  const prelimMatches = matchSchemes(prelimProfile, activeLang);

  // --- LLM Path ---
  if (isGroqConfigured()) {
    const llmResult = await getLLMConversationTurn({
      userText: input.text,
      language: activeLang,
      profile: prelimProfile,
      stage: input.stage,
      matches: prelimMatches,
      lastBotReply: input.lastBotReply,
      selectedSchemeId: input.selectedSchemeId,
    });

    if (llmResult.usedLLM && llmResult.replyText) {
      // LLM succeeded — merge its profile updates on top of rule-based updates
      // (LLM takes priority for newly detected fields)
      const finalProfile = mergeProfile(
        prelimProfile,
        llmResult.profileUpdates,
        llmResult.addedNeeds
      );

      // Apply confirmation flag from rule engine if the LLM said pending
      if (llmResult.confirmationPending) {
        finalProfile.confirmedNumbers = false;
      }
      if (llmResult.nextStage === 'recommendations' || llmResult.nextStage === 'guidance' || llmResult.nextStage === 'summary') {
        finalProfile.confirmedNumbers = true;
      }

      // Final scheme match with merged profile
      const finalMatches = matchSchemes(finalProfile, llmResult.detectedLanguage);

      return {
        replyText: llmResult.replyText,
        detectedLanguage: llmResult.detectedLanguage,
        activeLanguage: llmResult.detectedLanguage,
        stage: llmResult.nextStage,
        profile: finalProfile,
        matches: finalMatches,
        needsClarification: llmResult.needsClarification,
        quickReplies: llmResult.quickReplies,
        selectedScheme: llmResult.selectedSchemeId
          ? finalMatches.find((m) => m.scheme.id === llmResult.selectedSchemeId)
          : undefined,
        usedLLM: true,
      };
    }

    // LLM call failed — fall through to rule engine and log error
    console.warn(`[Bolo] LLM turn failed, falling back to rule engine: ${llmResult.error}`);
  }

  // --- Rule Engine Fallback ---
  const { handleConversationTurn } = await import('./conversationEngine.js');
  const ruleResult = handleConversationTurn({
    text: input.text,
    language: input.language,
    confidence: input.confidence,
    profile: input.profile,
    stage: input.stage,
    selectedSchemeId: input.selectedSchemeId,
    lastBotReply: input.lastBotReply,
  });

  return {
    ...ruleResult,
    usedLLM: false,
    llmError: isGroqConfigured() ? 'LLM call failed; using rule engine' : undefined,
  };
}
