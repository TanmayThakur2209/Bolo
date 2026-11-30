import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageCode, VoiceStatusResponse } from '../../shared/types';
import { getLanguageOption } from '../../shared/languages';
import { computeRmsEnergy, encodeWav16kBase64 } from './audioUtils';

export type VoiceState = 'idle' | 'listening' | 'processing' | 'speaking' | 'error';

interface UseVoiceEngineOptions {
  language: LanguageCode;
  speechRate: number;
  noiseThreshold: number;
  groqSttAvailable: boolean;
  onTranscript: (result: {
    text: string;
    confidence?: number;
    engine: 'groq_whisper' | 'web_speech';
    detectedLanguage?: LanguageCode;
  }) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
  resultIndex: number;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function useVoiceEngine(options: UseVoiceEngineOptions) {
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [interimText, setInterimText] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const [micPermissionError, setMicPermissionError] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(true);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Float32Array[]>([]);
  const silenceTimerRef = useRef<number | null>(null);
  const listeningActiveRef = useRef(false);
  const spokenOnceRef = useRef(false);

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const hasWebSpeech = Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
    const hasMedia = Boolean(navigator.mediaDevices?.getUserMedia);
    setSpeechSupported(hasWebSpeech || (hasMedia && options.groqSttAvailable));
  }, [options.groqSttAvailable]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setVoiceState((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  const speak = useCallback(
    (text: string, langCode: LanguageCode) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();

      const cleanText = text.replace(/[•*#]/g, '').replace(/\n+/g, '. ');
      const utterance = new SpeechSynthesisUtterance(cleanText);
      const langOpt = getLanguageOption(langCode);
      utterance.lang = langOpt.bcp47;
      utterance.rate = options.speechRate;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const exactVoice = voices.find((v) =>
        v.lang.toLowerCase().startsWith(langOpt.bcp47.toLowerCase())
      );
      const langPrefixVoice = voices.find((v) =>
        v.lang.toLowerCase().startsWith(langOpt.bcp47.split('-')[0].toLowerCase())
      );
      const fallbackIndianVoice = voices.find((v) => v.lang.toLowerCase().includes('-in'));

      if (exactVoice) utterance.voice = exactVoice;
      else if (langPrefixVoice) utterance.voice = langPrefixVoice;
      else if (fallbackIndianVoice) utterance.voice = fallbackIndianVoice;

      utterance.onstart = () => setVoiceState('speaking');
      utterance.onend = () => setVoiceState('idle');
      utterance.onerror = () => setVoiceState('idle');

      window.speechSynthesis.speak(utterance);
    },
    [options.speechRate]
  );

  const cleanupAudioPipeline = useCallback(() => {
    listeningActiveRef.current = false;
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const finishGroqCapture = useCallback(async () => {
    const chunks = chunksRef.current;
    const sampleRate = audioCtxRef.current?.sampleRate ?? 48000;
    cleanupAudioPipeline();

    if (chunks.length === 0 || !spokenOnceRef.current) {
      setVoiceState('idle');
      return;
    }

    setVoiceState('processing');
    const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }

    try {
      const audioBase64 = encodeWav16kBase64(merged, sampleRate);
      const res = await fetch('/api/voice/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64, language: options.language }),
      });
      const data = (await res.json()) as {
        usedGroq?: boolean;
        text?: string;
        detectedLanguage?: LanguageCode;
        error?: string;
      };
      if (data.usedGroq && data.text) {
        setVoiceState('idle');
        options.onTranscript({
          text: data.text,
          confidence: 0.95,
          engine: 'groq_whisper',
          detectedLanguage: data.detectedLanguage,
        });
        return;
      }
      setMicPermissionError(
        data.error || 'Could not hear speech clearly. Please tap the mic again or type below.'
      );
      setVoiceState('idle');
    } catch {
      setMicPermissionError('Network interruption during transcription. You can type below.');
      setVoiceState('idle');
    }
  }, [cleanupAudioPipeline, options]);

  const startListening = useCallback(async () => {
    // Support instant barge-in: interrupt Bolo speaking when user taps mic
    stopSpeaking();
    setMicPermissionError(null);
    setInterimText('');

    // Start Web Audio Noise Suppression + VAD meter
    let mediaStream: MediaStream | null = null;
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = mediaStream;
    } catch {
      setMicPermissionError(
        'Microphone access was blocked or unavailable. Please allow mic permission or type your message below.'
      );
      setVoiceState('error');
      return;
    }

    listeningActiveRef.current = true;
    spokenOnceRef.current = false;
    chunksRef.current = [];
    setVoiceState('listening');

    try {
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(mediaStream);

      // High-pass filter at 100Hz reduces Indian street traffic / fan / wind rumble
      const highPass = ctx.createBiquadFilter();
      highPass.type = 'highpass';
      highPass.frequency.value = 100;

      const processor = ctx.createScriptProcessor(2048, 1, 1);
      source.connect(highPass);
      highPass.connect(processor);
      processor.connect(ctx.destination);

      processor.onaudioprocess = (ev) => {
        if (!listeningActiveRef.current) return;
        const input = ev.inputBuffer.getChannelData(0);
        const copy = new Float32Array(input.length);
        copy.set(input);
        const rms = computeRmsEnergy(copy);
        setAudioLevel(Math.min(1, rms * 10));

        if (options.groqSttAvailable) {
          chunksRef.current.push(copy);
          if (rms > options.noiseThreshold) {
            spokenOnceRef.current = true;
            if (silenceTimerRef.current) {
              window.clearTimeout(silenceTimerRef.current);
              silenceTimerRef.current = null;
            }
          } else if (spokenOnceRef.current && !silenceTimerRef.current) {
            silenceTimerRef.current = window.setTimeout(() => {
              finishGroqCapture();
            }, 1300);
          }
        }
      };
    } catch {
      // Continue with Web Speech even if Web Audio meter fails
    }

    if (options.groqSttAvailable) {
      return;
    }

    // Modular Fallback: Browser Web Speech API
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      cleanupAudioPipeline();
      setMicPermissionError(
        'Voice recognition is not supported in this browser. Please type your message below.'
      );
      setVoiceState('error');
      return;
    }

    const rec = new SpeechRec();
    const langOpt = getLanguageOption(options.language);
    rec.lang = langOpt.bcp47;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    recognitionRef.current = rec;

    let finalText = '';
    let finalConfidence = 0.85;

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const alt = res[0];
        if (res.isFinal) {
          finalText += (finalText ? ' ' : '') + alt.transcript;
          if (typeof alt.confidence === 'number' && alt.confidence > 0) {
            finalConfidence = alt.confidence;
          }
        } else {
          interim += alt.transcript;
        }
      }
      setInterimText(finalText || interim);
    };

    rec.onerror = (ev) => {
      cleanupAudioPipeline();
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setMicPermissionError('Microphone permission denied. Please type below or enable mic access.');
      } else if (ev.error === 'no-speech') {
        setMicPermissionError('Koi aawaz nahi sunai di — please tap the mic and speak closer.');
      } else {
        setMicPermissionError(`Voice error (${ev.error}). You can type below.`);
      }
      setVoiceState('idle');
    };

    rec.onend = () => {
      cleanupAudioPipeline();
      const spoken = finalText.trim();
      setInterimText('');
      if (spoken) {
        setVoiceState('idle');
        options.onTranscript({
          text: spoken,
          confidence: finalConfidence,
          engine: 'web_speech',
        });
      } else {
        setVoiceState('idle');
      }
    };

    try {
      rec.start();
    } catch {
      cleanupAudioPipeline();
      setVoiceState('idle');
    }
  }, [cleanupAudioPipeline, finishGroqCapture, options, stopSpeaking]);

  const stopListening = useCallback(() => {
    if (options.groqSttAvailable && listeningActiveRef.current) {
      finishGroqCapture();
      return;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        cleanupAudioPipeline();
        setVoiceState('idle');
      }
    } else {
      cleanupAudioPipeline();
      setVoiceState('idle');
    }
  }, [cleanupAudioPipeline, finishGroqCapture, options.groqSttAvailable]);

  useEffect(() => {
    return () => {
      cleanupAudioPipeline();
      stopSpeaking();
    };
  }, [cleanupAudioPipeline, stopSpeaking]);

  return {
    voiceState,
    setVoiceState,
    interimText,
    audioLevel,
    micPermissionError,
    setMicPermissionError,
    speechSupported,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}

export async function fetchVoiceStatus(): Promise<VoiceStatusResponse | null> {
  try {
    const res = await fetch('/api/voice/status');
    if (!res.ok) return null;
    return (await res.json()) as VoiceStatusResponse;
  } catch {
    return null;
  }
}

/** Returns true if Groq Whisper STT is configured on the server */
export function isServerSideSTTAvailable(status: VoiceStatusResponse | null): boolean {
  return Boolean(status?.groqSttConfigured);
}
