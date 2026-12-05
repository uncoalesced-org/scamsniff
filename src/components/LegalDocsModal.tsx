// Engineered by uncoalesced
import { X } from 'lucide-react';

export type LegalTab = 'privacy' | 'terms' | 'data';

interface LegalDocsModalProps {
  openTab: LegalTab | null;
  onSelectTab: (tab: LegalTab) => void;
  onClose: () => void;
}

export function LegalDocsModal({ openTab, onSelectTab, onClose }: LegalDocsModalProps) {
  if (!openTab) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ScamSniff Privacy, Terms, and Data Usage"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ground-dark/90 p-4"
    >
      <div className="w-full max-w-xl rounded-md border border-border-dark bg-graphite p-5 text-porcelain">
        <div className="flex items-center justify-between border-b border-border-dark pb-3">
          <h2 className="ss-heading text-base text-porcelain">
            ScamSniff Docs: Privacy, Data Usage & Terms
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal dialog"
            className="rounded-sm border border-border-dark bg-ground-dark p-1.5 text-muted-dark hover:text-porcelain"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {([
            ['privacy', 'Privacy Policy'],
            ['data', 'Data Usage'],
            ['terms', 'Terms & Liability'],
          ] as Array<[LegalTab, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className={`rounded-sm border px-3 py-1.5 font-mono text-xs ${
                openTab === id
                  ? 'border-watermelon bg-watermelon text-porcelain'
                  : 'border-border-dark bg-ground-dark text-muted-dark hover:text-porcelain'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-3 rounded-sm border border-border-dark bg-ground-dark p-4 text-sm text-porcelain">
          {openTab === 'privacy' && (
            <>
              <p className="font-mono text-xs uppercase tracking-wider text-palm-leaf-tint">
                Zero-Knowledge Privacy (uncoalesced)
              </p>
              <p>
                uncoalesced (the host of ScamSniff and ArchAngel) knows nothing about you. We only see anonymous, aggregate edge counts (how many users visit the page and total API request counts) and nothing else.
              </p>
              <p className="text-muted-dark">
                There are no user accounts, no tracking cookies, no advertising pixels, and no database storing your chats, phone numbers, audio, or screenshots. ArchAngel chat memory stays only in your browser tab sessionStorage and clears when you close the tab.
              </p>
            </>
          )}

          {openTab === 'data' && (
            <>
              <p className="font-mono text-xs uppercase tracking-wider text-sandy-brown-tint">
                Where Data Goes (OpenAI & NVIDIA NIM)
              </p>
              <p>
                Number, SMS header, UPI ID, email format, audio forensics, and topic checks run locally in your browser. When you scan a screenshot, shared screen, message, or use ArchAngel, that single request is sent transiently over HTTPS strictly to our AI providers (OpenAI and NVIDIA NIM) to compute your immediate answer and is never stored by uncoalesced.
              </p>
              <p className="text-sandy-brown-tint">
                Important: Do not upload any sensitive information with very personal details (passwords, OTPs, bank PINs, CVV, or Aadhaar/PAN numbers).
              </p>
            </>
          )}

          {openTab === 'terms' && (
            <>
              <p className="font-mono text-xs uppercase tracking-wider text-watermelon-tint">
                Advisory Only & No Liability
              </p>
              <p>
                ArchAngel is AI and can make mistakes. Double check steps and advice before taking action. ScamSniff and ArchAngel provide general informational guidance only and are NOT legal advice, law enforcement, or a substitute for your bank. Neither uncoalesced, ScamSniff, nor ArchAngel is liable for any financial loss, account takeover, damages, or issues arising from use of this tool. All decisions and actions remain solely the user's responsibility.
              </p>
              <p className="text-muted-dark">
                Engineered by uncoalesced. Proprietary software (All Rights Reserved). For any urgent threat or cyber fraud in India, immediately call Police (112) or National Cyber Crime Helpline (1930) or report at cybercrime.gov.in.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
