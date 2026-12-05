// Engineered by uncoalesced
import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  PhoneCall,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { speakPlainText } from '../hooks/useLiveSpeech';
import type { AnalyzeResponse, RiskLevel } from '../lib/types';
import { StatusPill } from './StatusPill';
import { VerdictSkeleton } from './VerdictSkeleton';

interface VerdictPanelProps {
  result: AnalyzeResponse | null;
  analyzingAi: boolean;
  largeText: boolean;
}

const RISK_STYLE: Record<
  RiskLevel,
  {
    badge: string;
    border: string;
    accentBar: string;
    textAccent: string;
  }
> = {
  safe: {
    badge: 'SAFE',
    border: 'border-palm-leaf',
    accentBar: 'bg-palm-leaf',
    textAccent: 'text-palm-leaf-tint',
  },
  caution: {
    badge: 'CAUTION',
    border: 'border-sandy-brown',
    accentBar: 'bg-sandy-brown',
    textAccent: 'text-sandy-brown-tint',
  },
  danger: {
    badge: 'SCAM ALERT',
    border: 'border-watermelon',
    accentBar: 'bg-watermelon',
    textAccent: 'text-watermelon-tint',
  },
};

export function VerdictPanel({ result, analyzingAi, largeText }: VerdictPanelProps) {
  const [copiedFamily, setCopiedFamily] = useState(false);

  if (!result) {
    if (analyzingAi) {
      return <VerdictSkeleton />;
    }
    return (
      <section
        aria-label="Verdict standby"
        className="rounded-md border border-border-dark bg-ground-dark p-6"
      >
        <p className="ss-eyebrow">Your Safety Answer</p>
        <h2 className={`ss-heading mt-2 text-porcelain ${largeText ? 'text-2xl' : 'text-xl'}`}>
          Your result appears here in plain English.
        </h2>
        <p className={`mt-2 text-muted-dark ${largeText ? 'text-lg' : 'text-sm'}`}>
          Use the steps on the left to scan a screenshot, check a phone number or UPI ID, or test one of the demo screens.
        </p>
        <div className="mt-4 rounded-sm border border-border-dark bg-graphite p-3.5 text-xs text-muted-dark">
          Colors are simple: <strong className="text-palm-leaf-tint">SAFE</strong> means no trap found,{' '}
          <strong className="text-sandy-brown-tint">CAUTION</strong> means slow down and verify, and{' '}
          <strong className="text-watermelon-tint">SCAM ALERT</strong> means stop immediately.
        </div>
      </section>
    );
  }

  const style = RISK_STYLE[result.riskLevel];
  const familyAlertText = `ScamSniffer Alert (${style.badge}): ${result.headline}. ${result.plainSummary} Please call me right now before I do anything.`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(familyAlertText)}`;

  const handleCopyFamily = async () => {
    try {
      await navigator.clipboard.writeText(familyAlertText);
      setCopiedFamily(true);
      setTimeout(() => setCopiedFamily(false), 1800);
    } catch {
      // Ignore clipboard failure.
    }
  };

  return (
    <section aria-label="Scam verdict" className="space-y-4">
      <div className={`rounded-md border-2 ${style.border} bg-ground-dark p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {result.riskLevel === 'safe' ? (
              <ShieldCheck className="h-5 w-5 text-palm-leaf" />
            ) : result.riskLevel === 'caution' ? (
              <AlertTriangle className="h-5 w-5 text-sandy-brown" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-watermelon" />
            )}
            <span className={`font-mono text-sm font-bold tracking-wider ${style.textAccent}`}>
              {style.badge}
            </span>
          </div>

          {analyzingAi && <StatusPill tone="warn" label="Checking..." />}
        </div>

        <h2 className={`ss-heading mt-3 text-porcelain ${largeText ? 'text-2xl' : 'text-xl'}`}>
          {result.headline}
        </h2>
        <p className={`mt-2 text-porcelain ${largeText ? 'text-lg leading-relaxed' : 'text-sm'}`}>
          {result.plainSummary}
        </p>

        <div className="mt-4 h-2 w-full overflow-hidden rounded-sm border border-border-dark bg-graphite">
          <div
            className={`h-full ${style.accentBar}`}
            style={{ width: `${Math.max(6, Math.min(100, result.riskScore))}%` }}
          />
        </div>
      </div>

      <div className="rounded-md border border-border-dark bg-ground-dark p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="ss-eyebrow">What you should do to protect yourself</p>
          <button
            type="button"
            onClick={() => speakPlainText(result.actionChecklist.join('. '))}
            className="inline-flex items-center gap-1.5 rounded-sm border border-border-dark bg-graphite px-2.5 py-1.5 font-mono text-xs text-porcelain hover:border-porcelain"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Read Aloud</span>
          </button>
        </div>

        <ol className={`mt-3 space-y-2 ${largeText ? 'text-base' : 'text-sm'}`}>
          {result.actionChecklist.slice(0, 3).map((step, idx) => (
            <li
              key={step}
              className="flex items-start gap-2.5 rounded-sm border border-border-dark bg-graphite px-3 py-2.5 text-porcelain"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-palm-leaf" />
              <span>
                <strong className="font-mono text-xs text-moss">{idx + 1}. </strong>
                {step}
              </span>
            </li>
          ))}
        </ol>

        {result.safeQuestionCheck && (
          <div className="mt-3 rounded-sm border border-sandy-brown-shade bg-graphite p-3.5">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-sandy-brown-tint">
              Verify Family Identity First
            </p>
            <p className={`mt-1 text-porcelain ${largeText ? 'text-base' : 'text-sm'}`}>
              {result.safeQuestionCheck}
            </p>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-border-dark pt-4">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-watermelon-shade bg-watermelon px-4 py-2 font-mono text-xs font-semibold text-porcelain hover:bg-watermelon-shade"
          >
            <Share2 className="h-4 w-4" />
            <span>Alert Family on WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={handleCopyFamily}
            className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-border-dark bg-graphite px-3.5 py-2 font-mono text-xs text-porcelain hover:border-porcelain"
          >
            {copiedFamily ? <Check className="h-4 w-4 text-palm-leaf" /> : <Copy className="h-4 w-4" />}
            <span>{copiedFamily ? 'Alert Copied' : 'Copy Alert'}</span>
          </button>
          <a
            href="tel:1930"
            className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-palm-leaf-shade bg-graphite px-3.5 py-2 font-mono text-xs text-palm-leaf-tint hover:border-palm-leaf"
          >
            <PhoneCall className="h-4 w-4" />
            <span>Call 1930</span>
          </a>
        </div>
      </div>

      {result.signals.length > 0 && (
        <div className="rounded-md border border-border-dark bg-ground-dark p-5">
          <div className="flex items-center justify-between">
            <p className="ss-eyebrow">Why This Was Flagged</p>
            <span className="font-mono text-xs text-muted-dark">
              {result.signals.length} warning sign(s)
            </span>
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {result.signals.map((matched, idx) => {
              const borderCls =
                matched.severity === 'high' ? 'border-watermelon' : 'border-sandy-brown';
              const badgeCls =
                matched.severity === 'high' ? 'text-watermelon-tint' : 'text-sandy-brown-tint';

              return (
                <div
                  key={`${matched.tactic}-${idx}`}
                  className={`rounded-sm border ${borderCls} bg-graphite p-3`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-porcelain">
                      {matched.label}
                    </span>
                    <span className={`font-mono text-xs font-semibold uppercase ${badgeCls}`}>
                      {matched.severity}
                    </span>
                  </div>
                  <p className="mt-1.5 rounded-sm border border-border-dark bg-ground-dark px-2 py-1 font-mono text-xs text-porcelain">
                    "{matched.quote}"
                  </p>
                  <p className={`mt-1.5 text-muted-dark ${largeText ? 'text-sm' : 'text-xs'}`}>
                    {matched.explanation}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
