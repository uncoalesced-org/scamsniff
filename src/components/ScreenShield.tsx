// Engineered by uncoalesced
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  Eye,
  Monitor,
  PictureInPicture2,
  ScanSearch,
  Square,
  Upload,
} from 'lucide-react';
import { useScreenShield } from '../hooks/useScreenShield';
import {
  generateDemoScreenshot,
  resizeImageFileToDataUrl,
  type MockScreenshotKind,
} from '../lib/mockScreenshots';
import type { RiskLevel } from '../lib/types';

interface ScreenShieldProps {
  largeText: boolean;
  analyzingAi: boolean;
  currentRisk: RiskLevel | null;
  currentHeadline: string;
  onInspectImage: (imageDataUrl: string, optionalNoteText?: string) => Promise<void>;
  onInspectText: (text: string) => Promise<void>;
}

const DEMO_SCREENS: Array<{ kind: MockScreenshotKind; label: string; toneClass: string }> = [
  {
    kind: 'digital_arrest_whatsapp',
    label: 'Demo 1: Fake CBI Warrant',
    toneClass: 'border-watermelon-shade text-watermelon-tint hover:border-watermelon',
  },
  {
    kind: 'upi_refund_trap',
    label: 'Demo 2: Fake UPI Refund PIN',
    toneClass: 'border-watermelon-shade text-watermelon-tint hover:border-watermelon',
  },
  {
    kind: 'bank_kyc_sms',
    label: 'Demo 3: Fake SBI KYC SMS',
    toneClass: 'border-sandy-brown-shade text-sandy-brown-tint hover:border-sandy-brown',
  },
  {
    kind: 'bank_email_phish',
    label: 'Demo 4: Fake Bank Email',
    toneClass: 'border-sandy-brown-shade text-sandy-brown-tint hover:border-sandy-brown',
  },
  {
    kind: 'safe_bank_sms',
    label: 'Demo 5: Safe HDFC Alert',
    toneClass: 'border-palm-leaf-shade text-palm-leaf-tint hover:border-palm-leaf',
  },
];

export function ScreenShield({
  largeText,
  analyzingAi,
  currentRisk,
  currentHeadline,
  onInspectImage,
  onInspectText,
}: ScreenShieldProps) {
  const shield = useScreenShield();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [autoWatch, setAutoWatch] = useState(false);
  const [showManualText, setShowManualText] = useState(false);
  const [manualText, setManualText] = useState('');
  const [localNote, setLocalNote] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const busyRef = useRef(analyzingAi);
  busyRef.current = analyzingAi;

  const handleCaptureAndInspect = useCallback(async () => {
    if (busyRef.current) return;
    const frameUrl = shield.captureFrame();
    if (!frameUrl) {
      setLocalNote('Could not capture frame yet. Make sure you shared a screen or app window.');
      return;
    }
    setLocalNote(null);
    setPreviewUrl(frameUrl);
    await onInspectImage(frameUrl);
  }, [onInspectImage, shield]);

  useEffect(() => {
    shield.updateFloatingStatus(currentRisk, currentHeadline, analyzingAi);
  }, [analyzingAi, currentHeadline, currentRisk, shield]);

  useEffect(() => {
    if (!shield.sharing || !autoWatch) return;
    const timer = window.setInterval(() => {
      if (!busyRef.current) {
        void handleCaptureAndInspect();
      }
    }, 8000);
    return () => window.clearInterval(timer);
  }, [autoWatch, handleCaptureAndInspect, shield.sharing]);

  const handleStartScreenWatch = async () => {
    setLocalNote(null);
    const ok = await shield.startSharing();
    if (ok && shield.pipSupported) {
      await shield.openFloatingButton(
        () => {
          void handleCaptureAndInspect();
        },
        currentRisk,
        currentHeadline,
      );
    }
  };

  const handleImageSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      setLocalNote(null);
      const resized = await resizeImageFileToDataUrl(file, 1024);
      setPreviewUrl(resized);
      await onInspectImage(resized);
    } catch {
      setLocalNote('Could not read that image file. Try a PNG or JPG screenshot.');
    }
  };

  const handleDemoScreenshot = async (kind: MockScreenshotKind) => {
    setLocalNote(null);
    const dataUrl = generateDemoScreenshot(kind);
    if (!dataUrl) return;
    setPreviewUrl(dataUrl);
    await onInspectImage(dataUrl);
  };

  return (
    <div className="space-y-4">
      {shield.sharing && (
        <div className="sticky top-2 z-20 rounded-md border-2 border-watermelon bg-ground-dark p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm bg-watermelon" aria-hidden="true" />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-porcelain">
                Screen Shield Active
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={analyzingAi}
                onClick={() => void handleCaptureAndInspect()}
                className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-watermelon-shade bg-watermelon px-3.5 py-2 font-mono text-xs font-semibold text-porcelain hover:bg-watermelon-shade disabled:opacity-60"
              >
                <ScanSearch className="h-4 w-4" />
                <span>{analyzingAi ? 'Checking Screen...' : 'Sniff Screen Now'}</span>
              </button>

              {shield.pipSupported && (
                <button
                  type="button"
                  onClick={() =>
                    void shield.openFloatingButton(
                      () => {
                        void handleCaptureAndInspect();
                      },
                      currentRisk,
                      currentHeadline,
                    )
                  }
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-border-dark bg-graphite px-3 py-2 font-mono text-xs text-porcelain hover:border-porcelain"
                >
                  <PictureInPicture2 className="h-4 w-4" />
                  <span>{shield.pipOpen ? 'Floating Button Open' : 'Pop Out Button'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setAutoWatch((v) => !v)}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-sm border px-3 py-2 font-mono text-xs ${
                  autoWatch
                    ? 'border-palm-leaf bg-palm-leaf-shade text-porcelain'
                    : 'border-border-dark bg-graphite text-muted-dark hover:text-porcelain'
                }`}
              >
                <Eye className="h-4 w-4" />
                <span>{autoWatch ? 'Auto-Watch ON' : 'Auto-Watch OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAutoWatch(false);
                  shield.stopSharing();
                }}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-border-dark bg-graphite px-3 py-2 font-mono text-xs text-watermelon-tint hover:border-watermelon"
              >
                <Square className="h-3.5 w-3.5" />
                <span>Stop</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <section className="rounded-md border border-border-dark bg-ground-dark p-5">
        <p className="ss-eyebrow">Follow These 3 Easy Steps</p>
        <ol className={`mt-2.5 space-y-2 ${largeText ? 'text-base' : 'text-sm'}`}>
          <li className="rounded-sm border border-border-dark bg-graphite px-3 py-2 text-porcelain">
            <strong className="font-mono text-xs text-watermelon-tint">STEP 1: </strong>
            Take a screenshot of the SMS, WhatsApp, or Email (Android: Power + Volume Down. iPhone: Side + Volume Up). Do NOT tap or copy any link.
          </li>
          <li className="rounded-sm border border-border-dark bg-graphite px-3 py-2 text-porcelain">
            <strong className="font-mono text-xs text-sandy-brown-tint">STEP 2: </strong>
            Tap one of the 3 buttons below to pick your screenshot, take a photo of another phone, or share your screen.
          </li>
          <li className="rounded-sm border border-border-dark bg-graphite px-3 py-2 text-porcelain">
            <strong className="font-mono text-xs text-palm-leaf-tint">STEP 3: </strong>
            Read your color answer (SAFE, CAUTION, or SCAM ALERT) and follow the protection tips.
          </li>
        </ol>

        <div className="mt-3 rounded-sm border border-sandy-brown-shade bg-graphite px-3 py-2 text-xs text-sandy-brown-tint">
          <strong>Privacy reminder:</strong> Do not upload any sensitive information with very personal details (such as passwords, bank PINs, OTPs, CVV, or Aadhaar/PAN numbers).
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={analyzingAi}
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-14 items-center justify-center gap-2.5 rounded-sm border border-watermelon-shade bg-watermelon px-4 py-3 font-mono text-sm font-semibold text-porcelain hover:bg-watermelon-shade disabled:opacity-60 sm:col-span-2"
          >
            <Upload className="h-5 w-5" />
            <span>A. Pick Screenshot From Phone Gallery</span>
          </button>

          <button
            type="button"
            disabled={analyzingAi}
            onClick={() => cameraInputRef.current?.click()}
            className="flex min-h-12 items-center justify-center gap-2 rounded-sm border border-border-dark bg-graphite px-4 py-2.5 font-mono text-xs font-semibold text-porcelain hover:border-porcelain disabled:opacity-60"
          >
            <Camera className="h-4 w-4 text-palm-leaf" />
            <span>B. Point Camera at Phone</span>
          </button>

          <button
            type="button"
            onClick={() => (shield.sharing ? void handleCaptureAndInspect() : void handleStartScreenWatch())}
            disabled={analyzingAi}
            className="flex min-h-12 items-center justify-center gap-2 rounded-sm border border-border-dark bg-graphite px-4 py-2.5 font-mono text-xs font-semibold text-porcelain hover:border-porcelain disabled:opacity-60"
          >
            <Monitor className="h-4 w-4 text-sandy-brown" />
            <span>{shield.sharing ? 'Sniff Shared Screen Now' : 'C. Share Screen + Floating Button'}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => void handleImageSelected(e)}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void handleImageSelected(e)}
            className="hidden"
          />
        </div>

        {(shield.error || localNote) && (
          <p className="mt-3 rounded-sm border border-sandy-brown-shade bg-graphite px-3 py-2 text-xs text-sandy-brown-tint">
            {shield.error ?? localNote}
          </p>
        )}

        <div className="mt-5 border-t border-border-dark pt-4">
          <p className="ss-eyebrow">Try Silent Visual Demos (SMS, Email, UPI & WhatsApp)</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {DEMO_SCREENS.map((demo) => (
              <button
                key={demo.kind}
                type="button"
                disabled={analyzingAi}
                onClick={() => void handleDemoScreenshot(demo.kind)}
                className={`rounded-sm border bg-graphite px-3 py-2 font-mono text-xs disabled:opacity-60 ${demo.toneClass}`}
              >
                {demo.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {previewUrl && (
        <section className="rounded-md border border-border-dark bg-ground-dark p-4">
          <div className="flex items-center justify-between">
            <p className="ss-eyebrow">Screen Capture Checked</p>
            <button
              type="button"
              onClick={() => setPreviewUrl(null)}
              className="font-mono text-xs text-muted-dark hover:text-porcelain"
            >
              Clear Preview
            </button>
          </div>
          <img
            src={previewUrl}
            alt="Captured screen inspected by ScamSniffer"
            className="mt-3 max-h-72 w-full rounded-sm border border-border-dark bg-graphite object-contain"
          />
        </section>
      )}

      <section className="rounded-md border border-border-dark bg-ground-dark p-4">
        <button
          type="button"
          onClick={() => setShowManualText((v) => !v)}
          className="flex w-full items-center justify-between font-mono text-xs text-muted-dark hover:text-porcelain"
        >
          <span>Last resort: Type what a message says by hand (DO NOT copy-paste)</span>
          <span>{showManualText ? 'Hide' : 'Open'}</span>
        </button>

        {showManualText && (
          <div className="mt-3 space-y-3 border-t border-border-dark pt-3">
            <textarea
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              rows={4}
              placeholder="Type or describe what the SMS or email says in your own words without copying or tapping any link..."
              className="w-full rounded-sm border border-border-dark bg-graphite p-3 text-sm text-porcelain placeholder:text-muted-dark"
            />
            <button
              type="button"
              disabled={analyzingAi || !manualText.trim()}
              onClick={() => void onInspectText(manualText)}
              className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-border-dark bg-graphite px-4 py-2 font-mono text-xs font-semibold text-porcelain hover:border-porcelain disabled:opacity-50"
            >
              <ScanSearch className="h-4 w-4" />
              <span>Check Typed Text</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
