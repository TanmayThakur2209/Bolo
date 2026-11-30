import React from 'react';
import { Mic, MicOff, Volume2, Loader2, ShieldCheck } from 'lucide-react';
import type { VoiceState } from '../voice/useVoiceEngine';

interface MicrophoneHeroProps {
  voiceState: VoiceState;
  audioLevel: number;
  interimText: string;
  noiseThreshold: number;
  onMicPress: () => void;
  onStopSpeaking: () => void;
  hintText: string;
}

export const MicrophoneHero: React.FC<MicrophoneHeroProps> = ({
  voiceState,
  audioLevel,
  interimText,
  onMicPress,
  onStopSpeaking,
  hintText,
}) => {
  const isListening = voiceState === 'listening';
  const isSpeaking = voiceState === 'speaking';
  const isProcessing = voiceState === 'processing';

  const statusLabel = isListening
    ? 'Listening... (सुन रहा हूँ)'
    : isProcessing
      ? 'Understanding... (समझ रहा हूँ)'
      : isSpeaking
        ? 'Bolo is speaking... (बोलो बोल रहा है)'
        : 'Tap mic & speak (माइक दबाएं और बोलें)';

  const ringScale = isListening ? 1 + audioLevel * 0.28 : 1;

  return (
    <div className="flex flex-col items-center justify-center py-4 px-3 bg-gradient-to-b from-bolo-saffronLight/70 to-bolo-cream rounded-3xl border border-orange-200 shadow-sm">
      {/* Status Pill */}
      <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-orange-200 shadow-xs mb-4">
        <span
          className={`w-3 h-3 rounded-full ${
            isListening
              ? 'bg-red-500 animate-pulse'
              : isSpeaking
                ? 'bg-bolo-forest animate-pulse'
                : isProcessing
                  ? 'bg-amber-500 animate-spin'
                  : 'bg-bolo-saffron'
          }`}
        />
        <span className="text-sm font-bold text-bolo-ink">{statusLabel}</span>
      </div>

      {/* Central Animated Microphone */}
      <div className="relative flex items-center justify-center my-2">
        {isListening && (
          <>
            <span
              className="absolute w-32 h-32 rounded-full bg-bolo-saffron/25 mic-ring"
              style={{ transform: `scale(${ringScale})` }}
            />
            <span className="absolute w-28 h-28 rounded-full bg-red-500/20 animate-ping" />
          </>
        )}

        {isSpeaking && (
          <span className="absolute w-32 h-32 rounded-full bg-bolo-forest/20 mic-ring" />
        )}

        <button
          type="button"
          onClick={onMicPress}
          aria-label={isListening ? 'Stop listening' : 'Start speaking to Bolo'}
          className={`relative z-10 w-24 h-24 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 focus:outline-none focus:ring-4 focus:ring-orange-300 ${
            isListening
              ? 'bg-red-600 text-white'
              : isSpeaking
                ? 'bg-bolo-forest text-white'
                : isProcessing
                  ? 'bg-amber-600 text-white'
                  : 'bg-bolo-saffron hover:bg-bolo-saffronDark text-white'
          }`}
        >
          {isProcessing ? (
            <Loader2 className="w-10 h-10 animate-spin" />
          ) : isSpeaking ? (
            <Volume2 className="w-10 h-10" />
          ) : isListening ? (
            <MicOff className="w-10 h-10" />
          ) : (
            <Mic className="w-10 h-10" />
          )}
        </button>
      </div>

      {/* Live audio bars when listening */}
      {isListening && (
        <div className="flex items-end gap-1.5 h-6 mt-2" aria-hidden="true">
          {[0.3, 0.65, 1.0, 0.75, 0.4].map((mult, idx) => (
            <div
              key={idx}
              className="w-1.5 bg-red-500 rounded-full transition-all duration-75"
              style={{
                height: `${Math.max(6, Math.min(24, 6 + audioLevel * 22 * mult))}px`,
              }}
            />
          ))}
        </div>
      )}

      {/* Barge-in Interrupt Button when speaking */}
      {isSpeaking && (
        <button
          type="button"
          onClick={onStopSpeaking}
          className="mt-3 px-5 py-2.5 rounded-full bg-white border-2 border-bolo-forest text-bolo-forest font-bold text-sm shadow-sm active:scale-95"
        >
          ✋ Stop & Speak (रोकें / बोलें)
        </button>
      )}

      {/* Live interim speech display */}
      {interimText ? (
        <p className="mt-3 text-base font-medium text-bolo-ink bg-white/90 px-4 py-2 rounded-2xl border border-orange-200 max-w-full text-center">
          “{interimText}”
        </p>
      ) : (
        <p className="mt-2 text-sm text-bolo-muted text-center max-w-xs">{hintText}</p>
      )}

      <div className="mt-2 flex items-center gap-1.5 text-xs text-bolo-muted">
        <ShieldCheck className="w-3.5 h-3.5 text-bolo-forest" />
        <span>Noise filter active for markets & traffic</span>
      </div>
    </div>
  );
};
