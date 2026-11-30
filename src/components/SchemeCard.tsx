import React from 'react';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ExternalLink,
  FileText,
  HelpCircle,
  MapPin,
  Phone,
  Volume2,
} from 'lucide-react';
import type { LanguageCode, SchemeMatch } from '../../shared/types';

interface SchemeCardProps {
  match: SchemeMatch;
  language: LanguageCode;
  isSaved: boolean;
  onToggleSave: (schemeId: string) => void;
  onGuideMe: (match: SchemeMatch) => void;
  onListen: (text: string) => void;
}

export const SchemeCard: React.FC<SchemeCardProps> = ({
  match,
  language,
  isSaved,
  onToggleSave,
  onGuideMe,
  onListen,
}) => {
  const { scheme, status, matchedReasons, spokenExplanation } = match;
  const localTitle = scheme.localNames[language] ?? scheme.localNames.hi;

  const badgeStyle =
    status === 'likely_eligible'
      ? 'bg-bolo-forestLight text-bolo-forest border-green-300'
      : status === 'potentially_eligible'
        ? 'bg-amber-100 text-amber-900 border-amber-300'
        : 'bg-stone-100 text-stone-700 border-stone-300';

  const badgeLabel =
    status === 'likely_eligible'
      ? 'Likely Eligible (संभावित पात्र)'
      : status === 'potentially_eligible'
        ? 'Potentially Eligible — Verify Docs'
        : 'Check Eligibility (जांच करें)';

  return (
    <article className="bg-white rounded-3xl border-2 border-stone-200 p-4 shadow-sm space-y-3">
      {/* Header Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border ${badgeStyle}`}
          >
            {status === 'likely_eligible' ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <HelpCircle className="w-3.5 h-3.5" />
            )}
            {badgeLabel}
          </span>
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-bolo-sand text-bolo-ink">
            {scheme.level === 'central' ? 'Central Govt' : `${scheme.states[0]} State`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onToggleSave(scheme.id)}
          aria-label={isSaved ? 'Remove from saved schemes' : 'Save scheme'}
          className={`p-2.5 rounded-full border transition-colors ${
            isSaved
              ? 'bg-bolo-saffron text-white border-bolo-saffron'
              : 'bg-bolo-cream text-bolo-ink border-stone-300 hover:bg-bolo-sand'
          }`}
        >
          {isSaved ? <BookmarkCheck className="w-5 h-5" /> : <Bookmark className="w-5 h-5" />}
        </button>
      </div>

      {/* Title */}
      <div>
        {localTitle && localTitle !== scheme.name && (
          <p className="text-lg font-extrabold text-bolo-saffronDark leading-snug">{localTitle}</p>
        )}
        <h3 className="text-lg font-extrabold text-bolo-ink leading-snug">{scheme.name}</h3>
        <p className="text-xs text-bolo-muted mt-0.5">{scheme.ministryOrDepartment}</p>
      </div>

      {/* Key Benefit */}
      <div className="bg-bolo-saffronLight/60 border border-orange-200 rounded-2xl p-3">
        <p className="text-xs font-bold uppercase tracking-wide text-bolo-saffronDark">
          Key Benefit (मुख्य लाभ)
        </p>
        <p className="text-base font-bold text-bolo-ink mt-0.5">{scheme.shortBenefit}</p>
        <p className="text-sm text-bolo-muted mt-1">{scheme.benefitDetails}</p>
      </div>

      {/* Why it matches */}
      <div className="text-sm text-bolo-ink">
        <span className="font-bold">Why relevant: </span>
        <span>Matched based on {matchedReasons.join(', ')}.</span>
      </div>

      {/* Required Documents */}
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-bolo-muted flex items-center gap-1.5 mb-1.5">
          <FileText className="w-3.5 h-3.5" /> Required Documents (जरूरी कागज़)
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {scheme.requiredDocuments.map((doc) => (
            <li
              key={doc}
              className="text-xs font-medium bg-bolo-sand px-2.5 py-1 rounded-lg text-bolo-ink"
            >
              {doc}
            </li>
          ))}
        </ul>
      </div>

      {/* Assistance & Helpline */}
      <div className="text-xs text-bolo-muted space-y-1 pt-1 border-t border-stone-100">
        <p className="flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 shrink-0 text-bolo-saffron" />
          <span>
            <strong>Help Centre:</strong> {scheme.assistanceCenters.join(' • ')}
          </span>
        </p>
        {scheme.helpline && (
          <p className="flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 shrink-0 text-bolo-forest" />
            <span>
              <strong>Helpline:</strong> {scheme.helpline}
            </span>
          </p>
        )}
      </div>

      {/* Disclaimer */}
      <p className="text-[11px] text-bolo-muted bg-stone-50 p-2 rounded-xl border border-stone-200">
        ℹ️ Potential eligibility only. Official eligibility is verified at{' '}
        <span className="font-semibold">{scheme.portalName}</span> or your nearest CSC.
      </p>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
        <button
          type="button"
          onClick={() => onListen(spokenExplanation)}
          className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-2xl bg-bolo-sand hover:bg-orange-100 text-bolo-ink font-bold text-sm"
        >
          <Volume2 className="w-4 h-4 text-bolo-saffron" />
          Listen
        </button>

        <button
          type="button"
          onClick={() => onGuideMe(match)}
          className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-2xl bg-bolo-saffron hover:bg-bolo-saffronDark text-white font-bold text-sm shadow-xs"
        >
          Step-by-Step Guide
        </button>

        <a
          href={scheme.officialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-2xl border-2 border-bolo-forest text-bolo-forest hover:bg-bolo-forestLight font-bold text-sm"
        >
          Official Site
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </article>
  );
};
