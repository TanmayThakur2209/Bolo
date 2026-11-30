import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Globe,
  HelpCircle,
  Layers,
  Mic,
  RefreshCw,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  ConversationResponse,
  ConversationStage,
  LanguageCode,
  Scheme,
  SchemeMatch,
  UserProfile,
  VoiceStatusResponse,
} from '../shared/types';
import { SUPPORTED_LANGUAGES, getLanguageOption } from '../shared/languages';
import { MicrophoneHero } from './components/MicrophoneHero';
import { SchemeCard } from './components/SchemeCard';
import { ConsentModal } from './components/ConsentModal';
import { fetchVoiceStatus, isServerSideSTTAvailable, useVoiceEngine } from './voice/useVoiceEngine';

type ActiveTab = 'talk' | 'schemes' | 'saved';

const STORAGE_KEY = 'bolo_user_state_v1';

function createSessionId(): string {
  return `bolo-${Math.random().toString(36).slice(2, 10)}`;
}

export default function App() {
  const [sessionId] = useState<string>(() => createSessionId());
  const [activeTab, setActiveTab] = useState<ActiveTab>('talk');
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageCode>('auto');
  const [detectedLanguage, setDetectedLanguage] = useState<LanguageCode>('hi');
  const [stage, setStage] = useState<ConversationStage>('welcome');
  const [profile, setProfile] = useState<UserProfile>({
    needs: [],
    confirmedNumbers: false,
  });
  const [matches, setMatches] = useState<SchemeMatch[]>([]);
  const [allSchemes, setAllSchemes] = useState<Scheme[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [consentGiven, setConsentGiven] = useState<boolean>(false);
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [pendingSaveId, setPendingSaveId] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome-msg',
      role: 'assistant',
      text: getLanguageOption('auto').welcomeGreeting,
      language: 'hi',
      timestamp: Date.now(),
    },
  ]);

  const [quickReplies, setQuickReplies] = useState<string[]>([
    'Main Haryana mein rehta hoon aur mere paas do acre zameen hai',
    'मैं महाराष्ट्र से हूँ, मेरी उम्र 62 साल है',
    'I am a college student from Bihar',
  ]);

  const [textInput, setTextInput] = useState('');
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatusResponse | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speechRate, setSpeechRate] = useState(0.95);
  const [noiseThreshold, setNoiseThreshold] = useState(0.02);
  const [showSettings, setShowSettings] = useState(false);
  const [guidedMatch, setGuidedMatch] = useState<SchemeMatch | null>(null);
  const [schemeFilter, setSchemeFilter] = useState<string>('all');
  const [schemeSearch, setSchemeSearch] = useState<string>('');
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [summaryText, setSummaryText] = useState<string>('');

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Restore consented local state if present
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          consentGiven?: boolean;
          savedIds?: string[];
          profile?: UserProfile;
          selectedLanguage?: LanguageCode;
        };
        if (parsed.consentGiven) {
          setConsentGiven(true);
          if (parsed.savedIds) setSavedIds(parsed.savedIds);
          if (parsed.profile) setProfile(parsed.profile);
          if (parsed.selectedLanguage) setSelectedLanguage(parsed.selectedLanguage);
        }
      }
    } catch {
      // ignore storage read errors
    }
  }, []);

  // Persist only when consent is explicitly granted
  useEffect(() => {
    if (!consentGiven) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ consentGiven: true, savedIds, profile, selectedLanguage })
      );
    } catch {
      // ignore
    }
  }, [consentGiven, savedIds, profile, selectedLanguage]);

  // Load voice status & full scheme directory
  useEffect(() => {
    fetchVoiceStatus().then((st) => {
      if (st) setVoiceStatus(st);
    });
    fetch('/api/schemes')
      .then((r) => r.json())
      .then((d: { schemes?: Scheme[] }) => {
        if (d.schemes) setAllSchemes(d.schemes);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const activeVoiceLang = selectedLanguage === 'auto' ? detectedLanguage : selectedLanguage;

  const sendMessageToBolo = useCallback(
    async (params: {
      text: string;
      confidence?: number;
      engine: 'groq_whisper' | 'web_speech' | 'text';
      overrideLang?: LanguageCode;
      selectedSchemeId?: string;
    }) => {
      const clean = params.text.trim();
      if (!clean && !params.selectedSchemeId) return;

      setNetworkError(null);
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: clean,
        language: params.overrideLang ?? activeVoiceLang,
        timestamp: Date.now(),
        confidence: params.confidence,
        engine: params.engine,
      };
      setMessages((prev) => [...prev, userMsg]);

      try {
        const res = await fetch('/api/conversation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            text: clean,
            language: params.overrideLang ?? selectedLanguage,
            confidence: params.confidence,
            profile,
            stage,
            selectedSchemeId: params.selectedSchemeId,
          }),
        });

        if (!res.ok) throw new Error(`Server returned ${res.status}`);
        const data = (await res.json()) as ConversationResponse;

        setDetectedLanguage(data.detectedLanguage);
        setStage(data.stage);
        setProfile(data.profile);
        setMatches(data.matches);
        setQuickReplies(data.quickReplies);
        if (data.summaryText) setSummaryText(data.summaryText);

        const botMsg: ChatMessage = {
          id: `b-${Date.now()}`,
          role: 'assistant',
          text: data.replyText,
          language: data.activeLanguage,
          timestamp: Date.now(),
          needsClarification: data.needsClarification,
          recommendedSchemes: data.stage === 'recommendations' ? data.matches.slice(0, 3) : undefined,
        };
        setMessages((prev) => [...prev, botMsg]);

        if (autoSpeak) {
          speakRef.current(data.replyText, data.activeLanguage);
        }
      } catch {
        setNetworkError('Connection interrupted. Please check your internet or try again.');
      }
    },
    [activeVoiceLang, autoSpeak, profile, selectedLanguage, sessionId, stage]
  );

  const serverSideSTT = isServerSideSTTAvailable(voiceStatus);

  const voice = useVoiceEngine({
    language: selectedLanguage,
    speechRate,
    noiseThreshold,
    groqSttAvailable: serverSideSTT,
    onTranscript: (result) => {
      sendMessageToBolo({
        text: result.text,
        confidence: result.confidence,
        engine: result.engine,
        overrideLang: result.detectedLanguage,
      });
    },
  });

  const speakRef = useRef(voice.speak);
  speakRef.current = voice.speak;

  const handleMicPress = () => {
    if (voice.voiceState === 'listening') {
      voice.stopListening();
    } else if (voice.voiceState === 'speaking') {
      // Interrupt and start listening right away
      voice.startListening();
    } else {
      voice.startListening();
    }
  };

  const handleLanguageChange = (code: LanguageCode) => {
    voice.stopSpeaking();
    setSelectedLanguage(code);
    const opt = getLanguageOption(code);
    if (code !== 'auto') setDetectedLanguage(code);

    const greeting = opt.welcomeGreeting;
    setMessages((prev) => [
      ...prev,
      {
        id: `lang-${Date.now()}`,
        role: 'assistant',
        text: greeting,
        language: code === 'auto' ? 'hi' : code,
        timestamp: Date.now(),
      },
    ]);
    if (autoSpeak) {
      voice.speak(greeting, code === 'auto' ? 'hi' : code);
    }
  };

  const handleToggleSave = async (schemeId: string) => {
    if (!consentGiven) {
      setPendingSaveId(schemeId);
      setConsentModalOpen(true);
      return;
    }

    const updated = savedIds.includes(schemeId)
      ? savedIds.filter((id) => id !== schemeId)
      : [...savedIds, schemeId];
    setSavedIds(updated);

    fetch('/api/saved', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        consentGiven: true,
        savedSchemeIds: updated,
        profile,
      }),
    }).catch(() => {});
  };

  const handleAcceptConsent = () => {
    setConsentGiven(true);
    setConsentModalOpen(false);
    if (pendingSaveId) {
      const updated = Array.from(new Set([...savedIds, pendingSaveId]));
      setSavedIds(updated);
      fetch('/api/saved', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          consentGiven: true,
          savedSchemeIds: updated,
          profile,
        }),
      }).catch(() => {});
      setPendingSaveId(null);
    }
  };

  const handleResetConversation = async () => {
    voice.stopSpeaking();
    setStage('welcome');
    setProfile({ needs: [], confirmedNumbers: false });
    setMatches([]);
    setSummaryText('');
    setGuidedMatch(null);
    const opt = getLanguageOption(selectedLanguage);
    setMessages([
      {
        id: `reset-${Date.now()}`,
        role: 'assistant',
        text: opt.welcomeGreeting,
        language: selectedLanguage === 'auto' ? 'hi' : selectedLanguage,
        timestamp: Date.now(),
      },
    ]);
    setQuickReplies([
      'Main Haryana mein rehta hoon aur mere paas do acre zameen hai',
      'मैं महाराष्ट्र से हूँ, मेरी उम्र 62 साल है',
      'I am a college student from Bihar',
    ]);
  };

  const handleDeleteAllData = async () => {
    voice.stopSpeaking();
    setConsentGiven(false);
    setSavedIds([]);
    localStorage.removeItem(STORAGE_KEY);
    await fetch(`/api/saved/${sessionId}`, { method: 'DELETE' }).catch(() => {});
    handleResetConversation();
  };

  const handleGuideMe = (match: SchemeMatch) => {
    setGuidedMatch(match);
    const stepsSpeech = `${match.scheme.name}. ${match.scheme.shortBenefit}. Step 1: ${match.scheme.applicationSteps.join('. Next, ')}`;
    if (autoSpeak) {
      voice.speak(stepsSpeech, activeVoiceLang);
    }
  };

  const displayedSchemes: SchemeMatch[] = useMemo(() => {
    const base: SchemeMatch[] =
      matches.length > 0
        ? matches
        : allSchemes.map((s) => ({
            scheme: s,
            status: 'check_required',
            confidenceScore: 50,
            matchedReasons: ['listed in verified central & state scheme directory'],
            verificationNote: 'Complete the short voice chat to personalize eligibility.',
            spokenExplanation: `${s.name}: ${s.shortBenefit}`,
          }));

    return base.filter((m) => {
      if (schemeFilter !== 'all' && m.scheme.category !== schemeFilter) return false;
      if (schemeSearch.trim()) {
        const q = schemeSearch.toLowerCase();
        const hay = `${m.scheme.name} ${m.scheme.shortBenefit} ${m.scheme.states.join(' ')} ${Object.values(m.scheme.localNames).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allSchemes, matches, schemeFilter, schemeSearch]);

  const savedMatches: SchemeMatch[] = useMemo(() => {
    return savedIds
      .map((id) => {
        const inMatches = matches.find((m) => m.scheme.id === id);
        if (inMatches) return inMatches;
        const raw = allSchemes.find((s) => s.id === id);
        if (!raw) return null;
        return {
          scheme: raw,
          status: 'potentially_eligible' as const,
          confidenceScore: 65,
          matchedReasons: ['saved by you'],
          verificationNote: 'Verify final eligibility at the official portal or CSC.',
          spokenExplanation: `${raw.name}: ${raw.shortBenefit}`,
        };
      })
      .filter((x): x is SchemeMatch => x !== null);
  }, [allSchemes, matches, savedIds]);

  const consolidatedDocs = useMemo(() => {
    const source = savedMatches.length > 0 ? savedMatches : matches.slice(0, 3);
    return Array.from(new Set(source.flatMap((m) => m.scheme.requiredDocuments)));
  }, [matches, savedMatches]);

  const speakSummary = () => {
    const top = (savedMatches.length > 0 ? savedMatches : matches).slice(0, 3);
    if (top.length === 0) {
      voice.speak(
        'Please complete the voice chat first so Bolo can prepare your scheme summary.',
        activeVoiceLang
      );
      return;
    }
    const text =
      summaryText ||
      `Your Bolo Summary: ${top.length} key schemes found: ${top
        .map((m) => `${m.scheme.name}, offering ${m.scheme.shortBenefit}`)
        .join('. ')}. Key documents to keep ready: ${consolidatedDocs.slice(0, 4).join(', ')}.`;
    voice.speak(text, activeVoiceLang);
  };

  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant');

  return (
    <div className="min-h-screen bg-bolo-sand/60 flex justify-center">
      {/* Mobile-First Shell */}
      <div className="w-full max-w-lg min-h-screen bg-bolo-cream flex flex-col shadow-xl border-x border-stone-200">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-bolo-cream/95 backdrop-blur border-b border-orange-200 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-bolo-saffron text-white flex items-center justify-center font-black text-xl shadow-sm">
                बो
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-bolo-ink leading-none">
                  Bolo <span className="text-bolo-saffron font-bold">बोलो</span>
                </h1>
                <p className="text-[11px] font-semibold text-bolo-muted mt-0.5">
                  Voice Scheme Assistant • भारत
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoSpeak((v) => !v)}
                aria-label={autoSpeak ? 'Mute automatic voice replies' : 'Enable voice replies'}
                className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 ${
                  autoSpeak
                    ? 'bg-bolo-forestLight border-green-300 text-bolo-forest'
                    : 'bg-stone-100 border-stone-300 text-stone-600'
                }`}
              >
                {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setShowSettings((s) => !s)}
                aria-label="Voice and noise settings"
                className="p-2.5 rounded-xl bg-white border border-stone-300 text-bolo-ink hover:bg-bolo-sand"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleResetConversation}
                aria-label="Start new conversation"
                className="p-2.5 rounded-xl bg-white border border-stone-300 text-bolo-ink hover:bg-bolo-sand"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Language Selector + Honest Voice Engine Status */}
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <Globe className="w-4 h-4 text-bolo-saffron shrink-0" />
              <select
                aria-label="Select spoken language"
                value={selectedLanguage}
                onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
                className="w-full bg-white border-2 border-orange-200 rounded-xl px-2.5 py-1.5 text-sm font-bold text-bolo-ink focus:outline-none focus:border-bolo-saffron"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName} — {l.name}
                  </option>
                ))}
              </select>
            </div>

            <span
              title={voiceStatus?.modeLabel ?? 'Checking voice engine...'}
              className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                voiceStatus?.groqSttConfigured
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-amber-50 text-amber-900 border-amber-300'
              }`}
            >
              {voiceStatus?.groqSttConfigured ? 'Groq Whisper + AI' : 'Fallback Voice'}
            </span>
          </div>

          {/* Collapsible Accessibility & Noise Settings */}
          {showSettings && (
            <div className="mt-3 p-3 bg-white rounded-2xl border border-orange-200 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-bolo-ink">
                  Speech Speed ({speechRate.toFixed(2)}x)
                </span>
                <div className="flex gap-1.5">
                  {[
                    { label: 'Slow', val: 0.8 },
                    { label: 'Normal', val: 0.95 },
                    { label: 'Fast', val: 1.15 },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setSpeechRate(opt.val)}
                      className={`px-2.5 py-1 rounded-lg font-bold border ${
                        speechRate === opt.val
                          ? 'bg-bolo-saffron text-white border-bolo-saffron'
                          : 'bg-bolo-cream text-bolo-ink border-stone-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="font-bold text-bolo-ink">Noise Gate (Traffic/Market)</span>
                <input
                  type="range"
                  min={0.005}
                  max={0.08}
                  step={0.005}
                  value={noiseThreshold}
                  onChange={(e) => setNoiseThreshold(parseFloat(e.target.value))}
                  className="accent-bolo-saffron w-32"
                />
              </div>

              <p className="text-[11px] text-bolo-muted">
                Active Engine:{' '}
                <strong>
                  {voiceStatus?.modeLabel ?? 'STT: Browser Web Speech | LLM: Built-in Rule Engine'}
                </strong>
                {selectedLanguage === 'auto' && (
                  <>
                    {' '}
                    • Detected: <strong>{getLanguageOption(detectedLanguage).name}</strong>
                  </>
                )}
              </p>
            </div>
          )}
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 py-3 pb-24 space-y-4 overflow-y-auto">
          {networkError && (
            <div className="flex items-center gap-2 p-3 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-sm font-semibold">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{networkError}</span>
            </div>
          )}

          {activeTab === 'talk' && (
            <>
              {/* Step 1-2: Prominent Animated Mic */}
              <MicrophoneHero
                voiceState={voice.voiceState}
                audioLevel={voice.audioLevel}
                interimText={voice.interimText}
                noiseThreshold={noiseThreshold}
                onMicPress={handleMicPress}
                onStopSpeaking={voice.stopSpeaking}
                hintText={getLanguageOption(selectedLanguage).scriptHint}
              />

              {voice.micPermissionError && (
                <div className="flex items-start gap-2 p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{voice.micPermissionError}</span>
                </div>
              )}

              {/* Live Extracted Profile Summary Chips */}
              {(profile.state ||
                profile.occupation ||
                profile.age ||
                profile.landAcres ||
                profile.annualIncome) && (
                <div className="bg-white rounded-2xl border border-stone-200 p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wide text-bolo-muted">
                      Understood Profile (समझी गई जानकारी)
                    </span>
                    {matches.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('schemes')}
                        className="text-xs font-extrabold text-bolo-saffron underline"
                      >
                        View {matches.length} Schemes →
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                    {profile.state && (
                      <span className="px-2.5 py-1 rounded-full bg-bolo-sand text-bolo-ink">
                        📍 {profile.state}
                      </span>
                    )}
                    {profile.occupation && (
                      <span className="px-2.5 py-1 rounded-full bg-bolo-sand text-bolo-ink">
                        🛠️ {profile.occupation.replace('_', ' ')}
                      </span>
                    )}
                    {profile.landAcres !== undefined && profile.landAcres > 0 && (
                      <span className="px-2.5 py-1 rounded-full bg-bolo-forestLight text-bolo-forest">
                        🌾 {profile.landAcres} acre
                      </span>
                    )}
                    {profile.age !== undefined && (
                      <span className="px-2.5 py-1 rounded-full bg-bolo-sand text-bolo-ink">
                        🎂 {profile.age} yrs
                      </span>
                    )}
                    {profile.annualIncome !== undefined && (
                      <span className="px-2.5 py-1 rounded-full bg-bolo-sand text-bolo-ink">
                        💰 ₹{profile.annualIncome.toLocaleString('en-IN')}/yr
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Conversational Transcript with Audio Playback */}
              <section aria-label="Conversation transcript" className="space-y-3">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[90%] rounded-3xl px-4 py-3 text-base leading-relaxed shadow-xs whitespace-pre-line ${
                        msg.role === 'user'
                          ? 'bg-bolo-saffron text-white rounded-br-md'
                          : 'bg-white border-2 border-stone-200 text-bolo-ink rounded-bl-md'
                      }`}
                    >
                      {msg.text}

                      {msg.role === 'assistant' && (
                        <div className="mt-2 pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => voice.speak(msg.text, msg.language)}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-bolo-saffronDark hover:underline"
                          >
                            <Volume2 className="w-4 h-4" />
                            Listen Again (सुनें)
                          </button>
                          <span className="text-[10px] font-semibold text-bolo-muted uppercase">
                            {getLanguageOption(msg.language).name}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Inline Top Scheme Previews inside Chat */}
                    {msg.recommendedSchemes && msg.recommendedSchemes.length > 0 && (
                      <div className="w-full mt-2 space-y-2">
                        {msg.recommendedSchemes.map((m) => (
                          <div
                            key={m.scheme.id}
                            className="bg-bolo-forestLight/40 border border-green-300 rounded-2xl p-3 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-extrabold text-bolo-ink truncate">
                                {m.scheme.localNames[activeVoiceLang] ?? m.scheme.name}
                              </p>
                              <p className="text-xs font-semibold text-bolo-forest">
                                {m.scheme.shortBenefit}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleGuideMe(m)}
                              className="shrink-0 px-3 py-2 rounded-xl bg-bolo-saffron text-white text-xs font-bold"
                            >
                              Guide Me
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => setActiveTab('schemes')}
                          className="w-full py-2.5 rounded-2xl bg-white border-2 border-bolo-saffron text-bolo-saffron font-bold text-sm"
                        >
                          See All {matches.length} Matching Schemes →
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                <div ref={chatEndRef} />
              </section>

              {/* Quick Voice / Tap Prompts + Repeat */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-bolo-muted flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-bolo-saffron" />
                    Tap to try or speak naturally:
                  </span>
                  {lastAssistantMsg && (
                    <button
                      type="button"
                      onClick={() =>
                        voice.speak(lastAssistantMsg.text, lastAssistantMsg.language)
                      }
                      className="text-xs font-bold text-bolo-forest flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> Repeat
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {quickReplies.map((qr) => (
                    <button
                      key={qr}
                      type="button"
                      onClick={() => {
                        if (qr.startsWith('Guide: ')) {
                          const target = matches.find((m) =>
                            m.scheme.name.startsWith(qr.replace('Guide: ', ''))
                          );
                          if (target) {
                            handleGuideMe(target);
                            return;
                          }
                        }
                        sendMessageToBolo({ text: qr, engine: 'text' });
                      }}
                      className="text-left text-xs font-bold px-3 py-2 rounded-2xl bg-white border border-orange-300 text-bolo-ink hover:bg-bolo-saffronLight active:scale-95 transition"
                    >
                      “{qr}”
                    </button>
                  ))}
                </div>
              </div>

              {/* Accessible Text Input Fallback */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!textInput.trim()) return;
                  sendMessageToBolo({ text: textInput, engine: 'text' });
                  setTextInput('');
                }}
                className="flex items-center gap-2 bg-white p-2 rounded-2xl border-2 border-stone-300 focus-within:border-bolo-saffron"
              >
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Or type here in any language... (यहाँ लिखें)"
                  className="flex-1 bg-transparent px-2 py-2 text-base text-bolo-ink placeholder:text-stone-400 focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="p-3 rounded-xl bg-bolo-saffron hover:bg-bolo-saffronDark text-white"
                >
                  <Send className="w-5 h-5" />
                </button>
              </form>
            </>
          )}

          {activeTab === 'schemes' && (
            <section className="space-y-4">
              <div className="bg-white rounded-3xl p-4 border border-orange-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-extrabold text-bolo-ink">
                      {matches.length > 0
                        ? `${matches.length} Matching Schemes`
                        : 'Verified Scheme Directory'}
                    </h2>
                    <p className="text-xs text-bolo-muted">
                      {matches.length > 0
                        ? 'Estimated eligibility — tap Listen or Step-by-Step Guide'
                        : 'Tell Bolo about yourself in Talk tab for personalized matches'}
                    </p>
                  </div>
                </div>

                <input
                  type="search"
                  value={schemeSearch}
                  onChange={(e) => setSchemeSearch(e.target.value)}
                  placeholder="Search scheme (e.g. Kisan, Health, Haryana, Housing)"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-bolo-cream border border-stone-300 text-sm font-medium focus:outline-none focus:border-bolo-saffron"
                />

                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'agriculture', label: 'Farming' },
                    { id: 'healthcare', label: 'Health' },
                    { id: 'housing', label: 'Housing' },
                    { id: 'women_child', label: 'Women/Child' },
                    { id: 'pension', label: 'Pension' },
                    { id: 'employment', label: 'Jobs/Skill' },
                    { id: 'education', label: 'Education' },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSchemeFilter(cat.id)}
                      className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border ${
                        schemeFilter === cat.id
                          ? 'bg-bolo-saffron text-white border-bolo-saffron'
                          : 'bg-bolo-cream text-bolo-ink border-stone-300'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {displayedSchemes.map((m) => (
                  <SchemeCard
                    key={m.scheme.id}
                    match={m}
                    language={activeVoiceLang}
                    isSaved={savedIds.includes(m.scheme.id)}
                    onToggleSave={handleToggleSave}
                    onGuideMe={handleGuideMe}
                    onListen={(txt) => voice.speak(txt, activeVoiceLang)}
                  />
                ))}
              </div>
            </section>
          )}

          {activeTab === 'saved' && (
            <section className="space-y-4">
              {/* Step 6: Spoken & Visual Summary Card */}
              <div className="bg-gradient-to-br from-bolo-saffron to-bolo-saffronDark text-white rounded-3xl p-5 shadow-md space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-extrabold">Your Bolo Summary (सारांश)</h2>
                    <p className="text-xs text-orange-100">
                      Recommended schemes, documents & next steps
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={speakSummary}
                    className="px-3.5 py-2 rounded-2xl bg-white text-bolo-saffronDark font-extrabold text-xs flex items-center gap-1.5 shadow"
                  >
                    <Volume2 className="w-4 h-4" /> Listen Summary
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="bg-white/15 rounded-2xl p-3">
                    <p className="text-2xl font-black">{matches.length}</p>
                    <p className="text-xs font-semibold text-orange-100">Matched Schemes</p>
                  </div>
                  <div className="bg-white/15 rounded-2xl p-3">
                    <p className="text-2xl font-black">{savedMatches.length}</p>
                    <p className="text-xs font-semibold text-orange-100">Saved by You</p>
                  </div>
                </div>
              </div>

              {/* Consolidated Documents Checklist */}
              {consolidatedDocs.length > 0 && (
                <div className="bg-white rounded-3xl p-4 border border-stone-200 space-y-2.5">
                  <h3 className="text-base font-extrabold text-bolo-ink flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-bolo-forest" />
                    Documents to Keep Ready (जरूरी कागज़)
                  </h3>
                  <ul className="space-y-1.5">
                    {consolidatedDocs.map((doc) => (
                      <li
                        key={doc}
                        className="flex items-center gap-2 text-sm text-bolo-ink bg-bolo-cream px-3 py-2 rounded-xl"
                      >
                        <CheckCircle2 className="w-4 h-4 text-bolo-forest shrink-0" />
                        <span>{doc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Saved Schemes List */}
              <div className="space-y-3">
                <h3 className="text-base font-extrabold text-bolo-ink">
                  Saved Schemes ({savedMatches.length})
                </h3>
                {savedMatches.length === 0 ? (
                  <div className="bg-white rounded-3xl p-6 border border-stone-200 text-center space-y-2">
                    <HelpCircle className="w-8 h-8 text-bolo-saffron mx-auto" />
                    <p className="text-sm font-bold text-bolo-ink">No saved schemes yet</p>
                    <p className="text-xs text-bolo-muted">
                      Tap the bookmark icon on any scheme card to save it here for easy CSC or
                      online application.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('schemes')}
                      className="mt-2 px-4 py-2 rounded-xl bg-bolo-saffron text-white text-xs font-bold"
                    >
                      Browse Schemes
                    </button>
                  </div>
                ) : (
                  savedMatches.map((m) => (
                    <SchemeCard
                      key={m.scheme.id}
                      match={m}
                      language={activeVoiceLang}
                      isSaved={true}
                      onToggleSave={handleToggleSave}
                      onGuideMe={handleGuideMe}
                      onListen={(txt) => voice.speak(txt, activeVoiceLang)}
                    />
                  ))
                )}
              </div>

              {/* Privacy & Consent Control */}
              <div className="bg-white rounded-3xl p-4 border border-stone-200 space-y-2">
                <p className="text-xs font-bold text-bolo-ink">
                  Privacy & Data Control (डेटा सुरक्षा)
                </p>
                <p className="text-xs text-bolo-muted">
                  Consent status:{' '}
                  <strong>{consentGiven ? 'Granted (Saved locally)' : 'Not saved'}</strong>
                </p>
                <button
                  type="button"
                  onClick={handleDeleteAllData}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold text-xs"
                >
                  <Trash2 className="w-4 h-4" /> Delete All My Data & Reset
                </button>
              </div>
            </section>
          )}
        </main>

        {/* Bottom Mobile Navigation */}
        <nav
          aria-label="Primary navigation"
          className="fixed bottom-0 w-full max-w-lg bg-white border-t-2 border-stone-200 grid grid-cols-3 z-30"
        >
          <button
            type="button"
            onClick={() => setActiveTab('talk')}
            className={`flex flex-col items-center justify-center py-2.5 gap-0.5 text-xs font-extrabold ${
              activeTab === 'talk' ? 'text-bolo-saffron bg-bolo-saffronLight/50' : 'text-bolo-muted'
            }`}
          >
            <Mic className="w-5 h-5" />
            <span>Talk • बोलो</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('schemes')}
            className={`relative flex flex-col items-center justify-center py-2.5 gap-0.5 text-xs font-extrabold ${
              activeTab === 'schemes'
                ? 'text-bolo-saffron bg-bolo-saffronLight/50'
                : 'text-bolo-muted'
            }`}
          >
            <Layers className="w-5 h-5" />
            <span>Schemes ({matches.length || allSchemes.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('saved')}
            className={`flex flex-col items-center justify-center py-2.5 gap-0.5 text-xs font-extrabold ${
              activeTab === 'saved'
                ? 'text-bolo-saffron bg-bolo-saffronLight/50'
                : 'text-bolo-muted'
            }`}
          >
            <BookmarkCheck className="w-5 h-5" />
            <span>Saved ({savedIds.length})</span>
          </button>
        </nav>
      </div>

      {/* Step 5: Interactive Step-by-Step Application Guide Drawer */}
      {guidedMatch && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-3"
        >
          <div className="w-full max-w-lg bg-white rounded-3xl p-5 max-h-[88vh] overflow-y-auto space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-xs font-bold uppercase text-bolo-saffron">
                  Step-by-Step Application Guide
                </span>
                <h2 className="text-lg font-extrabold text-bolo-ink mt-0.5">
                  {guidedMatch.scheme.localNames[activeVoiceLang] ?? guidedMatch.scheme.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  voice.stopSpeaking();
                  setGuidedMatch(null);
                }}
                aria-label="Close guide"
                className="p-2 rounded-full bg-stone-100 text-bolo-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  voice.speak(
                    `${guidedMatch.scheme.name}. Steps: ${guidedMatch.scheme.applicationSteps.join('. Next, ')}`,
                    activeVoiceLang
                  )
                }
                className="flex-1 py-2.5 px-3 rounded-2xl bg-bolo-forest text-white font-bold text-sm flex items-center justify-center gap-1.5"
              >
                <Volume2 className="w-4 h-4" /> Listen to Steps
              </button>
              <button
                type="button"
                onClick={() => {
                  setGuidedMatch(null);
                  setActiveTab('talk');
                  sendMessageToBolo({
                    text: `Guide me for ${guidedMatch.scheme.name}`,
                    engine: 'text',
                    selectedSchemeId: guidedMatch.scheme.id,
                  });
                }}
                className="flex-1 py-2.5 px-3 rounded-2xl bg-bolo-saffronLight text-bolo-saffronDark font-bold text-sm border border-orange-300"
              >
                Ask Questions in Chat
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-extrabold text-bolo-ink">
                1. Required Documents (जरूरी कागज़)
              </h3>
              <ul className="space-y-1">
                {guidedMatch.scheme.requiredDocuments.map((d) => (
                  <li key={d} className="text-sm bg-bolo-cream px-3 py-2 rounded-xl flex gap-2">
                    <CheckCircle2 className="w-4 h-4 text-bolo-forest shrink-0 mt-0.5" />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-extrabold text-bolo-ink">
                2. Application Steps (आवेदन कैसे करें)
              </h3>
              <ol className="space-y-2">
                {guidedMatch.scheme.applicationSteps.map((step, i) => (
                  <li key={i} className="flex gap-2.5 text-sm text-bolo-ink bg-stone-50 p-3 rounded-2xl">
                    <span className="w-6 h-6 rounded-full bg-bolo-saffron text-white font-bold text-xs flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="bg-bolo-sand p-3 rounded-2xl text-xs space-y-1 text-bolo-ink">
              <p>
                <strong>Deadline:</strong> {guidedMatch.scheme.deadlineInfo}
              </p>
              <p>
                <strong>Authorised Assistance Centres:</strong>{' '}
                {guidedMatch.scheme.assistanceCenters.join(' • ')}
              </p>
              {guidedMatch.scheme.helpline && (
                <p>
                  <strong>Official Helpline:</strong> {guidedMatch.scheme.helpline}
                </p>
              )}
            </div>

            <a
              href={guidedMatch.scheme.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 rounded-2xl bg-bolo-saffron text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              Open Official Portal ({guidedMatch.scheme.portalName})
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      )}

      {/* Privacy Consent Modal */}
      <ConsentModal
        open={consentModalOpen}
        onAccept={handleAcceptConsent}
        onDecline={() => {
          setConsentModalOpen(false);
          setPendingSaveId(null);
        }}
      />
    </div>
  );
}
