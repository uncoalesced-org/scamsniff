// Engineered by uncoalesced
import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Mail,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  inspectRawEmailHeaders,
  SAMPLE_PHISHING_EML,
  type EmailPrivacyReport,
} from '../lib/emailPrivacyCheck';
import { inspectIndiaIdentifier, type IndiaIdReport } from '../lib/indiaIntel';
import type { RiskLevel } from '../lib/types';

interface QuickIdCheckProps {
  largeText: boolean;
}

const SAMPLES = [
  { label: 'Fake UPI ID', value: 'rbi.verify.desk@okaxis' },
  { label: 'Fake Bank Email', value: 'sbi.kyc.alert@gmail.com' },
  { label: 'Foreign Scam Call', value: '+855 9281 4421' },
  { label: 'Real Bank SMS', value: 'AX-HDFCBK-S' },
  { label: 'Official 1600 Bank Call', value: '1600123456' },
];

const CARD_STYLE: Record<RiskLevel, { border: string; label: string; text: string }> = {
  safe: { border: 'border-palm-leaf', label: 'SAFE FORMAT', text: 'text-palm-leaf-tint' },
  caution: { border: 'border-sandy-brown', label: 'CAUTION', text: 'text-sandy-brown-tint' },
  danger: { border: 'border-watermelon', label: 'SCAM ALERT', text: 'text-watermelon-tint' },
};

export function QuickIdCheck({ largeText }: QuickIdCheckProps) {
  const [input, setInput] = useState('');
  const [report, setReport] = useState<IndiaIdReport | null>(null);
  const [emailReport, setEmailReport] = useState<EmailPrivacyReport | null>(null);

  const emlInputRef = useRef<HTMLInputElement | null>(null);

  const runCheck = (rawValue: string) => {
    const clean = rawValue.trim();
    if (!clean) return;
    setInput(clean);
    setReport(inspectIndiaIdentifier(clean));
  };

  const handleEmlUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const raw = await file.text();
    setEmailReport(inspectRawEmailHeaders(raw));
  };

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-border-dark bg-ground-dark p-5">
        <p className="ss-eyebrow">100% On-Device India Check</p>
        <h2 className={`ss-heading mt-1.5 text-porcelain ${largeText ? 'text-2xl' : 'text-lg'}`}>
          Check a Phone Number, SMS Sender, UPI ID, or Email
        </h2>
        <p className={`mt-2 text-muted-dark ${largeText ? 'text-base' : 'text-sm'}`}>
          Type just the number, sender code (like AX-HDFCBK-S), UPI ID, or email address below. Never copy a full suspicious message. Runs locally on your device.
        </p>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') runCheck(input);
            }}
            placeholder="Example: rbi.verify@okaxis, +855..., AX-HDFCBK-S, or sbi@gmail.com"
            className="min-h-12 flex-1 rounded-sm border border-border-dark bg-graphite px-3.5 py-2 text-sm text-porcelain placeholder:text-muted-dark"
          />
          <button
            type="button"
            disabled={!input.trim()}
            onClick={() => runCheck(input)}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-sm border border-watermelon-shade bg-watermelon px-5 py-2.5 font-mono text-xs font-semibold text-porcelain transition-colors hover:bg-watermelon-shade disabled:opacity-50"
          >
            <Search className="h-4 w-4" />
            <span>Check Safely</span>
          </button>
        </div>

        <div className="mt-4 border-t border-border-dark pt-4">
          <p className="ss-eyebrow">Tap an Example to Test Silently</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {SAMPLES.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => runCheck(sample.value)}
                className="rounded-sm border border-border-dark bg-graphite px-3 py-1.5 font-mono text-xs text-porcelain transition-colors hover:border-porcelain"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {report && (
        <section className={`rounded-md border-2 ${CARD_STYLE[report.riskLevel].border} bg-ground-dark p-5`}>
          <div className="flex items-center gap-2">
            {report.riskLevel === 'safe' ? (
              <ShieldCheck className="h-5 w-5 text-palm-leaf" />
            ) : report.riskLevel === 'caution' ? (
              <AlertTriangle className="h-5 w-5 text-sandy-brown" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-watermelon" />
            )}
            <span className={`font-mono text-xs font-bold tracking-wider ${CARD_STYLE[report.riskLevel].text}`}>
              {CARD_STYLE[report.riskLevel].label}
            </span>
          </div>

          <h3 className={`ss-heading mt-2.5 text-porcelain ${largeText ? 'text-xl' : 'text-lg'}`}>
            {report.title}
          </h3>
          <p className={`mt-2 text-porcelain ${largeText ? 'text-base' : 'text-sm'}`}>
            {report.plainExplanation}
          </p>

          <ul className="mt-3 space-y-1.5">
            {report.rulesTriggered.map((rule) => (
              <li
                key={rule}
                className="rounded-sm border border-border-dark bg-graphite px-3 py-2 text-xs text-muted-dark"
              >
                {rule}
              </li>
            ))}
          </ul>

          <p className={`mt-3 font-medium text-porcelain ${largeText ? 'text-base' : 'text-sm'}`}>
            Next step: {report.nextStep}
          </p>

          <div className="mt-4 flex flex-wrap gap-2.5 border-t border-border-dark pt-3">
            <a
              href={report.cybercrimeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-border-dark bg-graphite px-3 py-1.5 font-mono text-xs text-porcelain hover:border-porcelain"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Verify on cybercrime.gov.in</span>
            </a>
            <a
              href={report.chakshuUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-border-dark bg-graphite px-3 py-1.5 font-mono text-xs text-porcelain hover:border-porcelain"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Report on Sanchar Saathi Chakshu</span>
            </a>
          </div>
        </section>
      )}

      <section className="rounded-md border border-border-dark bg-ground-dark p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="ss-eyebrow">Zero-Open Email Privacy Check (100% On-Device)</p>
            <h3 className={`ss-heading mt-1.5 text-porcelain ${largeText ? 'text-xl' : 'text-lg'}`}>
              Inspect an email without loading tracking pixels or forwarding private mail
            </h3>
          </div>
          <Mail className="h-5 w-5 shrink-0 text-moss" />
        </div>

        <p className={`mt-2 text-muted-dark ${largeText ? 'text-base' : 'text-sm'}`}>
          Opening a phishing email loads hidden 1x1 images that leak your IP address, while forwarding emails risks exposing private mail.
          On phones, screenshot the lock-screen notification or inbox preview in Tab 1. On desktop, drop a downloaded <code className="font-mono text-porcelain">.eml</code> file here so your browser inspects SPF/DKIM/DMARC and hidden trackers with zero bytes sent anywhere.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <input
            ref={emlInputRef}
            type="file"
            accept=".eml,.txt,message/rfc822"
            onChange={(e) => void handleEmlUpload(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => emlInputRef.current?.click()}
            className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-border-dark bg-graphite px-4 py-2 font-mono text-xs font-semibold text-porcelain transition-colors hover:border-porcelain"
          >
            <Upload className="h-4 w-4 text-sandy-brown" />
            <span>Drop / Pick .eml File</span>
          </button>

          <button
            type="button"
            onClick={() => setEmailReport(inspectRawEmailHeaders(SAMPLE_PHISHING_EML))}
            className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-watermelon-shade bg-graphite px-4 py-2 font-mono text-xs text-watermelon-tint transition-colors hover:border-watermelon"
          >
            <Mail className="h-4 w-4" />
            <span>Try Sample Phishing .eml</span>
          </button>
        </div>

        {emailReport && (
          <div className={`mt-4 rounded-sm border-2 ${CARD_STYLE[emailReport.riskLevel].border} bg-graphite p-4`}>
            <p className={`font-mono text-xs font-bold ${CARD_STYLE[emailReport.riskLevel].text}`}>
              {emailReport.headline}
            </p>
            <p className="mt-1.5 text-sm text-porcelain">{emailReport.summary}</p>
            <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-sm border border-border-dark bg-ground-dark p-2.5">
                <span className="font-mono text-muted-dark">From: </span>
                <span className="text-porcelain">{emailReport.senderFrom}</span>
              </div>
              <div className="rounded-sm border border-border-dark bg-ground-dark p-2.5">
                <span className="font-mono text-muted-dark">Hidden IP Trackers: </span>
                <span className="text-porcelain">{emailReport.trackingPixelsFound}</span>
              </div>
            </div>
            {emailReport.findings.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {emailReport.findings.map((f) => (
                  <li key={f} className="rounded-sm border border-border-dark bg-ground-dark px-3 py-2 text-xs text-porcelain">
                    {f}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
