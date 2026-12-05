// Engineered by uncoalesced
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  Eye,
  Hash,
  Monitor,
  PhoneCall,
  ScanFace,
  Shield,
  ShieldAlert,
} from 'lucide-react';
import type { LegalTab } from './components/LegalDocsModal';
import { ScamSniffMark } from './components/ScamSniffMark';
import { ScreenShield } from './components/ScreenShield';
import { SplashIntro } from './components/SplashIntro';
import { VerdictPanel } from './components/VerdictPanel';

const DeepfakeShield = lazy(() =>
  import('./components/DeepfakeShield').then((m) => ({ default: m.DeepfakeShield })),
);
const EmergencyChat = lazy(() =>
  import('./components/EmergencyChat').then((m) => ({ default: m.EmergencyChat })),
);
const LegalDocsModal = lazy(() =>
  import('./components/LegalDocsModal').then((m) => ({ default: m.LegalDocsModal })),
);
const LiveCallShield = lazy(() =>
  import('./components/LiveCallShield').then((m) => ({ default: m.LiveCallShield })),
);
const NotFoundPage = lazy(() =>
  import('./components/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);
const QuickIdCheck = lazy(() =>
  import('./components/QuickIdCheck').then((m) => ({ default: m.QuickIdCheck })),
);
import { analyzeWithEdge } from './lib/api';
import { analyzeLocally, OFFICIAL_HELPLINES } from './lib/localDetector';
import type { AnalyzeResponse } from './lib/types';

type ActiveTab = 'screen' | 'deepfake' | 'lookup' | 'call';

const SPLASH_KEY = 'scamsniff_splash_seen_v1';

const TABS: Array<{ id: ActiveTab; label: string; icon: typeof Monitor }> = [
  { id: 'screen', label: '1. Screen & Photo', icon: Monitor },
  { id: 'deepfake', label: '2. Deepfake Check', icon: ScanFace },
  { id: 'lookup', label: '3. Number / UPI / Email', icon: Hash },
  { id: 'call', label: '4. Live Call', icon: PhoneCall },
];

function isHomeRoute(): boolean {
  if (typeof window === 'undefined') return true;
  const p = window.location.pathname;
  return p === '/' || p === '/index.html';
}

export default function App() {
  const [notFound, setNotFound] = useState(() => !isHomeRoute());
  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    return !window.sessionStorage.getItem(SPLASH_KEY);
  });
  const [tab, setTab] = useState<ActiveTab>('screen');
  const [largeText, setLargeText] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [emergencyMounted, setEmergencyMounted] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [callTranscript, setCallTranscript] = useState('');
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [analyzingAi, setAnalyzingAi] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const handleFinishSplash = useCallback(() => {
    setShowSplash(false);
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.setItem(SPLASH_KEY, '1');
      } catch {
        // Ignore storage error.
      }
    }
  }, []);

  const runAiCheck = useCallback(
    async (mode: 'live_call' | 'message', text: string, imageDataUrl?: string) => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;
      setAnalyzingAi(true);
      if (imageDataUrl) {
        setResult(null);
      }

      const aiResult = await analyzeWithEdge(
        { mode, text, imageDataUrl },
        controller.signal,
      );

      if (!controller.signal.aborted) {
        setAnalyzingAi(false);
        if (aiResult) {
          setResult(aiResult);
        } else if (imageDataUrl) {
          setResult({
            ok: true,
            riskLevel: 'caution',
            riskScore: 45,
            scamCategory: 'none',
            headline: 'Image check needs a live server connection',
            plainSummary:
              'Your screenshot was captured safely, but the cloud check could not be reached right now.',
            signals: [],
            whatToSayNow: 'Do not tap any link or send money until you verify.',
            actionChecklist: [
              'Do not tap any link, QR code, or file shown in the screenshot.',
              'Call 1930 or ask a trusted family member to inspect the message with you.',
              'Use Tab 3 (Number / UPI / Email) for instant 100% offline checks.',
            ],
            officialHelplines: OFFICIAL_HELPLINES,
            providerUsed: 'local-engine',
            modelUsed: 'offline-notice',
            latencyMs: 1,
            fallbackUsed: true,
          });
        }
      }
    },
    [],
  );

  const handleInspectImage = useCallback(
    async (imageDataUrl: string, optionalNoteText = '') => {
      await runAiCheck('message', optionalNoteText, imageDataUrl);
    },
    [runAiCheck],
  );

  const handleInspectText = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      setResult(analyzeLocally(clean, 'message'));
      await runAiCheck('message', clean);
    },
    [runAiCheck],
  );

  const handleCallTranscriptChange = useCallback((nextText: string) => {
    setCallTranscript(nextText);
    if (!nextText.trim()) {
      setResult(null);
      return;
    }
    setResult(analyzeLocally(nextText, 'live_call'));
  }, []);

  const openEmergency = useCallback(() => {
    setEmergencyMounted(true);
    setEmergencyOpen(true);
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (tab !== 'call' || !callTranscript.trim()) return;
    const timer = window.setTimeout(() => {
      void runAiCheck('live_call', callTranscript);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [callTranscript, runAiCheck, tab]);

  if (notFound) {
    return (
      <Suspense fallback={null}>
        <NotFoundPage
          onGoHome={() => {
            window.history.pushState({}, '', '/');
            setNotFound(false);
          }}
        />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-graphite text-porcelain">
      {showSplash && <SplashIntro onDone={handleFinishSplash} />}

      <div
        role="alert"
        className="border-b-2 border-watermelon bg-ground-dark px-4 py-3 sm:px-6"
      >
        <div className="mx-auto flex max-w-6xl items-start gap-3">
          <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-watermelon" />
          <div>
            <p className={`font-mono font-bold text-watermelon-tint ${largeText ? 'text-base' : 'text-sm'}`}>
              If you think that a message or email is malicious, DO NOT COPY IT.
            </p>
            <p className={`mt-0.5 text-porcelain ${largeText ? 'text-sm' : 'text-xs'}`}>
              Copying or tapping a suspicious link or email can expose your IP address or trigger hidden scripts. Take a screenshot or share your screen below instead.
            </p>
          </div>
        </div>
      </div>

      <header className="border-b border-border-dark bg-ground-dark">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <ScamSniffMark size={40} framed />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="ss-heading text-lg leading-none text-porcelain">ScamSniffer</h1>
                <span className="h-2 w-2 animate-pulse rounded-sm bg-palm-leaf" aria-hidden="true" />
              </div>
              <p className="mt-1 font-mono text-xs text-muted-dark">
                Project ArchAngel | Calm Fraud Shield for India
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openEmergency}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-watermelon-shade bg-watermelon px-3.5 py-1.5 font-mono text-xs font-semibold text-porcelain transition-colors hover:bg-watermelon-shade"
            >
              <ShieldAlert className="h-4 w-4" />
              <span>Emergency</span>
            </button>

            <button
              type="button"
              onClick={() => setLargeText((v) => !v)}
              aria-pressed={largeText}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-sm border px-3 py-1.5 font-mono text-xs transition-colors ${
                largeText
                  ? 'border-sandy-brown bg-graphite text-sandy-brown-tint'
                  : 'border-border-dark bg-graphite text-porcelain hover:border-porcelain'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{largeText ? 'Large Text ON' : 'Large Text'}</span>
            </button>
          </div>
        </div>

        <div className="border-t border-border-dark bg-graphite/40">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2 font-mono text-xs sm:px-6">
            <span className="rounded-sm border border-watermelon-shade bg-ground-dark px-2.5 py-0.5 text-watermelon-tint">
              Zero-Touch Screenshots
            </span>
            <span className="rounded-sm border border-sandy-brown-shade bg-ground-dark px-2.5 py-0.5 text-sandy-brown-tint">
              Video & Audio Deepfakes
            </span>
            <span className="rounded-sm border border-palm-leaf-shade bg-ground-dark px-2.5 py-0.5 text-palm-leaf-tint">
              Zero-Open Email Check
            </span>
            <span className="rounded-sm border border-border-dark bg-ground-dark px-2.5 py-0.5 text-moss">
              RBI & TRAI Safe-List
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-5 flex flex-wrap gap-2">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`relative inline-flex min-h-11 items-center gap-2 overflow-hidden rounded-sm border px-4 py-2 font-mono text-xs font-semibold transition-colors duration-200 ${
                  active
                    ? 'border-watermelon text-porcelain'
                    : 'border-border-dark bg-ground-dark text-muted-dark hover:border-porcelain hover:text-porcelain'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 origin-bottom bg-watermelon transition-transform duration-200 ease-out ${
                    active ? 'scale-y-100' : 'scale-y-0'
                  }`}
                />
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>

        <div key={tab} className="ss-fade-up">
          {tab === 'deepfake' ? (
            <Suspense fallback={<div className="rounded-sm border border-border-dark bg-ground-dark p-5 font-mono text-xs text-muted-dark">Loading Deepfake Check...</div>}>
              <DeepfakeShield largeText={largeText} />
            </Suspense>
          ) : tab === 'lookup' ? (
            <div className="mx-auto max-w-3xl">
              <Suspense fallback={<div className="rounded-sm border border-border-dark bg-ground-dark p-5 font-mono text-xs text-muted-dark">Loading Identifier Lookup...</div>}>
                <QuickIdCheck largeText={largeText} />
              </Suspense>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6">
                {tab === 'screen' ? (
                  <ScreenShield
                    largeText={largeText}
                    analyzingAi={analyzingAi}
                    currentRisk={result?.riskLevel ?? null}
                    currentHeadline={result?.headline ?? 'Ready to inspect your screen safely'}
                    onInspectImage={handleInspectImage}
                    onInspectText={handleInspectText}
                  />
                ) : (
                  <Suspense fallback={<div className="rounded-sm border border-border-dark bg-ground-dark p-5 font-mono text-xs text-muted-dark">Loading Live Call Shield...</div>}>
                    <LiveCallShield
                      largeText={largeText}
                      transcript={callTranscript}
                      onTranscriptChange={handleCallTranscriptChange}
                      onClear={() => {
                        setCallTranscript('');
                        setResult(null);
                      }}
                    />
                  </Suspense>
                )}
              </div>

              <div className="lg:col-span-6">
                <VerdictPanel result={result} analyzingAi={analyzingAi} largeText={largeText} />
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="mt-8 border-t border-border-dark bg-ground-dark">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 font-mono text-xs text-muted-dark sm:px-6">
          <div className="flex items-center gap-2">
            <Shield className="h-3.5 w-3.5 text-palm-leaf" />
            <span>Engineered by uncoalesced | All Rights Reserved | Helpline: 1930 / Police: 112</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setLegalTab('license')}
              className="underline hover:text-porcelain"
            >
              License
            </button>
            <button
              type="button"
              onClick={() => setLegalTab('privacy')}
              className="underline hover:text-porcelain"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalTab('data')}
              className="underline hover:text-porcelain"
            >
              Data Usage
            </button>
            <button
              type="button"
              onClick={() => setLegalTab('terms')}
              className="underline hover:text-porcelain"
            >
              Terms & Liability
            </button>
            <a
              href="https://uncoalesced.com/contact"
              target="_blank"
              rel="noopener noreferrer"
              className="text-porcelain underline hover:text-watermelon-tint"
            >
              Contact Us
            </a>
          </div>
        </div>
      </footer>

      {emergencyMounted && (
        <Suspense fallback={null}>
          <EmergencyChat
            open={emergencyOpen}
            largeText={largeText}
            onClose={() => setEmergencyOpen(false)}
          />
        </Suspense>
      )}

      {legalTab !== null && (
        <Suspense fallback={null}>
          <LegalDocsModal
            openTab={legalTab}
            onSelectTab={setLegalTab}
            onClose={() => setLegalTab(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
