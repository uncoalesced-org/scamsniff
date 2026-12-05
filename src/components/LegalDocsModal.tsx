// Engineered by uncoalesced
import { X } from 'lucide-react';

export type LegalTab = 'privacy' | 'terms' | 'data' | 'license';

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
      aria-label="ScamSniffer Legal, Privacy, and License Docs"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ground-dark/90 p-4"
    >
      <div className="ss-fade-up w-full max-w-xl rounded-md border border-border-dark bg-graphite p-5 text-porcelain">
        <div className="flex items-center justify-between border-b border-border-dark pb-3">
          <h2 className="ss-heading text-base text-porcelain">
            ScamSniffer Docs: Privacy, Data, Terms & License
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal dialog"
            className="rounded-sm border border-border-dark bg-ground-dark p-1.5 text-muted-dark transition-colors hover:text-porcelain"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {([
            ['privacy', 'Privacy Policy'],
            ['data', 'Data Usage'],
            ['terms', 'Terms & Liability'],
            ['license', 'License'],
          ] as Array<[LegalTab, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className={`rounded-sm border px-3 py-1.5 font-mono text-xs transition-colors ${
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
                uncoalesced (the host of ScamSniffer and Project ArchAngel) knows nothing about you. We only see anonymous, aggregate Cloudflare counts (page visits and total request counts) and nothing else.
              </p>
              <p className="text-muted-dark">
                There are no user accounts, no tracking cookies, no advertising pixels, and no database storing your chats, phone numbers, audio, or screenshots. ArchAngel chat memory stays only in your browser tab sessionStorage and clears when you close the tab.
              </p>
            </>
          )}

          {openTab === 'data' && (
            <>
              <p className="font-mono text-xs uppercase tracking-wider text-sandy-brown-tint">
                Where Data Goes (100% NVIDIA NIM)
              </p>
              <p>
                Number, RBI safe-list, SMS header, UPI ID, email header/pixel, audio waveform, and video frame-extraction checks run locally in your browser. When you scan a screenshot, shared screen, message, video frame, or use ArchAngel, that single request is sent transiently over HTTPS strictly to NVIDIA NIM to compute your immediate answer and is never stored by uncoalesced.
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
                ArchAngel is AI and can make mistakes. Double check steps and advice before taking action. ScamSniffer and ArchAngel provide general informational guidance only and are NOT legal advice, law enforcement, or a substitute for your bank. Neither uncoalesced, ScamSniffer, nor ArchAngel is liable for any financial loss, account takeover, damages, or issues arising from use of this tool. All decisions and actions remain solely the user's responsibility.
              </p>
              <p className="text-muted-dark">
                For any urgent threat or cyber fraud in India, immediately call Police (112) or National Cyber Crime Helpline (1930) or report at cybercrime.gov.in.
              </p>
            </>
          )}

          {openTab === 'license' && (
            <>
              <p className="font-mono text-xs uppercase tracking-wider text-moss">
                Proprietary Software - All Rights Reserved
              </p>
              <p>
                Copyright (c) 2026 uncoalesced. Engineered by uncoalesced. This software (ScamSniffer and Project ArchAngel) is proprietary and NOT open-source.
              </p>
              <p className="text-muted-dark">
                Public repository access is provided strictly for PromptWars Bengaluru evaluation. Copying, modifying, redistributing, commercial use, hosting, or impersonating uncoalesced, ScamSniffer, or ArchAngel is strictly prohibited.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
