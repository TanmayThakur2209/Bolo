import React from 'react';
import { Lock, ShieldCheck } from 'lucide-react';

interface ConsentModalProps {
  open: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export const ConsentModal: React.FC<ConsentModalProps> = ({ open, onAccept, onDecline }) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4"
    >
      <div className="w-full max-w-md bg-white rounded-3xl p-5 shadow-2xl border border-stone-200 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-bolo-forestLight text-bolo-forest flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h2 id="consent-title" className="text-lg font-extrabold text-bolo-ink">
              Save Your Details Safely?
            </h2>
            <p className="text-xs text-bolo-muted">आपकी जानकारी की सुरक्षा और सहमति</p>
          </div>
        </div>

        <p className="text-sm text-bolo-ink leading-relaxed">
          To save your recommended schemes and details (like state, occupation, age, or land), Bolo
          needs your permission. Your details stay private for this device/session, and you can
          delete them anytime with one tap.
        </p>

        <p className="text-sm text-bolo-muted leading-relaxed">
          आगे सहेजने के लिए आपकी अनुमति जरूरी है। आप कभी भी अपना सारा डेटा हटा सकते हैं।
        </p>

        <div className="flex items-center gap-2 text-xs text-bolo-forest font-semibold bg-bolo-forestLight/60 p-2.5 rounded-xl">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>No Aadhaar number or bank password is ever asked or stored.</span>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onDecline}
            className="py-3 px-4 rounded-2xl border-2 border-stone-300 font-bold text-bolo-ink text-sm hover:bg-stone-100"
          >
            Not Now
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="py-3 px-4 rounded-2xl bg-bolo-forest hover:bg-green-800 text-white font-bold text-sm"
          >
            Yes, Save Safely
          </button>
        </div>
      </div>
    </div>
  );
};
