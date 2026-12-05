// Engineered by uncoalesced
import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  ClipboardPaste,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Mic,
  PhoneCall,
  ScanEye,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { analyzeDeepfake, type DeepfakeResult } from '../lib/api';
import { analyzeVoiceAudioFile, type AudioForensicReport } from '../lib/audioDeepfake';
import { resizeImageFileToDataUrl } from '../lib/mockScreenshots';

interface DeepfakeShieldProps {
  largeText: boolean;
}

async function loadDemoFaceDataUrl(): Promise<string> {
  const res = await fetch('/deepfake-demo.jpg');
  if (!res.ok) throw new Error('Could not load demo image.');
  const blob = await res.blob();
  const file = new File([blob], 'deepfake-demo.jpg', { type: blob.type || 'image/jpeg' });
  return resizeImageFileToDataUrl(file, 960);
}

async function extractVideoKeyframes(file: File): Promise<string[]> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Could not load video clip.'));
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 2;
    const marks = [duration * 0.15, duration * 0.5, duration * 0.85];
    const frames: string[] = [];

    const maxWidth = 900;
    const scale = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return frames;

    for (const t of marks) {
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
        video.currentTime = Math.min(duration, Math.max(0.05, t));
      });
      ctx.drawImage(video, 0, 0, width, height);
      frames.push(canvas.toDataURL('image/jpeg', 0.8));
    }

    return frames;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function DeepfakeShield({ largeText }: DeepfakeShieldProps) {
  const [frames, setFrames] = useState<string[]>([]);
  const [contextNote, setContextNote] = useState('');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<DeepfakeResult | null>(null);
  const [audioReport, setAudioReport] = useState<AudioForensicReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const runDeepfakeScan = async (pickedFrames: string[], note: string) => {
    if (pickedFrames.length === 0) return;
    setError(null);
    setAudioReport(null);
    setFrames(pickedFrames);
    setChecking(true);
    const res = await analyzeDeepfake(pickedFrames, note);
    setChecking(false);
    setResult(res);
  };

  const handleImagePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []).slice(0, 3);
    e.target.value = '';
    if (picked.length === 0) return;
    try {
      const urls = await Promise.all(picked.map((f) => resizeImageFileToDataUrl(f, 960)));
      await runDeepfakeScan(urls, contextNote);
    } catch {
      setError('Could not read the selected image file.');
    }
  };

  const handleVideoPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 40 * 1024 * 1024) {
      setError('Please pick a short video clip under 40 MB (only 3 still frames are extracted locally).');
      return;
    }
    try {
      setError(null);
      const extracted = await extractVideoKeyframes(file);
      if (extracted.length === 0) {
        setError('Could not extract frames from this video clip.');
        return;
      }
      await runDeepfakeScan(extracted, contextNote);
    } catch {
      setError('Could not decode that video format in this browser. Try a screenshot of the video call instead.');
    }
  };

  const handleAudioPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setError('Please pick an audio voice note under 20 MB.');
      return;
    }
    try {
      setError(null);
      setResult(null);
      setFrames([]);
      setChecking(true);
      const report = await analyzeVoiceAudioFile(file);
      setAudioReport(report);
    } catch {
      setError('Could not decode that audio file in this browser. Try MP3, WAV, M4A, or OGG.');
    } finally {
      setChecking(false);
    }
  };

  const handleDemoVideoFrame = async () => {
    try {
      setError(null);
      const frame = await loadDemoFaceDataUrl();
      await runDeepfakeScan([frame], 'Fake Mumbai Cyber Crime video call claiming Digital Arrest.');
    } catch {
      setError('Could not load demo video frame.');
    }
  };

  const handlePasteFromClipboardEvent = async (items: DataTransferItemList | undefined) => {
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          const url = await resizeImageFileToDataUrl(file, 960);
          await runDeepfakeScan([url], contextNote);
          return;
        }
      }
    }
    setError('No image found in clipboard. Right-click "Copy image" first, then press Ctrl+V here.');
  };

  const handlePasteButtonClick = async () => {
    if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
      setError('Click inside the paste box below and press Ctrl+V (or Cmd+V) to paste an image.');
      return;
    }
    try {
      setError(null);
      const clipboardItems = await navigator.clipboard.read();
      for (const item of clipboardItems) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          const file = new File([blob], 'pasted-image.png', { type: imgType });
          const url = await resizeImageFileToDataUrl(file, 960);
          await runDeepfakeScan([url], contextNote);
          return;
        }
      }
      setError('No image found on clipboard. Copy an image first, then tap Paste Image.');
    } catch {
      setError('Browser blocked clipboard button access. Click the paste box below and press Ctrl+V.');
    }
  };

  const verdictStyle =
    result?.verdict === 'likely_authentic'
      ? { border: 'border-palm-leaf', badge: 'NO OBVIOUS DEEPFAKE', text: 'text-palm-leaf-tint' }
      : result?.verdict === 'likely_deepfake'
        ? { border: 'border-watermelon', badge: 'LIKELY DEEPFAKE / FAKE STAGING', text: 'text-watermelon-tint' }
        : { border: 'border-sandy-brown', badge: 'SUSPICIOUS VIDEO / VERIFY LIVE', text: 'text-sandy-brown-tint' };

  const audioStyle =
    audioReport?.riskLevel === 'safe'
      ? { border: 'border-palm-leaf', badge: 'NO SYNTHETIC SILENCE TRAP', text: 'text-palm-leaf-tint' }
      : audioReport?.riskLevel === 'danger'
        ? { border: 'border-watermelon', badge: 'SUSPICIOUS VOICE SIGNAL', text: 'text-watermelon-tint' }
        : { border: 'border-sandy-brown', badge: 'VERIFY VOICE ON SAVED NUMBER', text: 'text-sandy-brown-tint' };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-6">
        <section className="rounded-md border border-border-dark bg-ground-dark p-5">
          <p className="ss-eyebrow">Video, Photo & Voice-Clone Forensics</p>
          <h2 className={`ss-heading mt-1.5 text-porcelain ${largeText ? 'text-2xl' : 'text-lg'}`}>
            Spot AI face-swaps, cloned voice notes, and fake police video calls
          </h2>
          <p className={`mt-2 text-muted-dark ${largeText ? 'text-base' : 'text-sm'}`}>
            Upload up to 3 call screenshots, a short video clip (3 frames extracted locally), or a suspicious voice note (checked 100% on your device).
          </p>

          <div className="mt-3 rounded-sm border border-sandy-brown-shade bg-graphite px-3 py-2 text-xs text-sandy-brown-tint">
            <strong>Privacy reminder:</strong> Do not upload any sensitive information with very personal details (such as passwords, bank PINs, or Aadhaar numbers).
          </div>

          <input
            type="text"
            value={contextNote}
            onChange={(e) => setContextNote(e.target.value)}
            placeholder="Optional: Who do they claim to be? (e.g. 'Mumbai Police' or 'My son')"
            className="mt-4 min-h-11 w-full rounded-sm border border-border-dark bg-graphite px-3 py-2 text-sm text-porcelain placeholder:text-muted-dark"
          />

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={checking}
              onClick={() => imageInputRef.current?.click()}
              className="flex min-h-12 items-center justify-center gap-2 rounded-sm border border-watermelon-shade bg-watermelon px-4 py-2.5 font-mono text-xs font-semibold text-porcelain transition-colors hover:bg-watermelon-shade disabled:opacity-60"
            >
              <ImageIcon className="h-4 w-4" />
              <span>Call Screenshots (1-3)</span>
            </button>

            <button
              type="button"
              disabled={checking}
              onClick={() => videoInputRef.current?.click()}
              className="flex min-h-12 items-center justify-center gap-2 rounded-sm border border-border-dark bg-graphite px-4 py-2.5 font-mono text-xs font-semibold text-porcelain transition-colors hover:border-porcelain disabled:opacity-60"
            >
              <Film className="h-4 w-4 text-sandy-brown" />
              <span>Short Video Clip</span>
            </button>

            <button
              type="button"
              disabled={checking}
              onClick={() => audioInputRef.current?.click()}
              className="flex min-h-12 items-center justify-center gap-2 rounded-sm border border-border-dark bg-graphite px-4 py-2.5 font-mono text-xs font-semibold text-porcelain transition-colors hover:border-porcelain disabled:opacity-60 sm:col-span-2"
            >
              <Mic className="h-4 w-4 text-palm-leaf" />
              <span>Voice Note / Audio Clip (100% On-Device)</span>
            </button>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Paste copied image here"
            onPaste={(e) => void handlePasteFromClipboardEvent(e.clipboardData?.items)}
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-dashed border-border-dark bg-graphite px-3.5 py-3 text-xs text-muted-dark focus:border-watermelon focus:outline-none"
          >
            <span>Afraid to download the photo? Copy it, click here and press Ctrl+V.</span>
            <button
              type="button"
              disabled={checking}
              onClick={() => void handlePasteButtonClick()}
              className="inline-flex items-center gap-1.5 rounded-sm border border-border-dark bg-ground-dark px-2.5 py-1.5 font-mono text-xs text-porcelain transition-colors hover:border-porcelain disabled:opacity-60"
            >
              <ClipboardPaste className="h-3.5 w-3.5 text-watermelon" />
              <span>Paste Image</span>
            </button>
          </div>

            <input
              ref={imageInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleImagePick(e)}
              className="hidden"
            />
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              onChange={(e) => void handleVideoPick(e)}
              className="hidden"
            />
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
            onChange={(e) => void handleAudioPick(e)}
            className="hidden"
          />

          {error && (
            <p className="mt-3 rounded-sm border border-sandy-brown-shade bg-graphite px-3 py-2 text-xs text-sandy-brown-tint">
              {error}
            </p>
          )}

          <div className="mt-4 border-t border-border-dark pt-4">
            <p className="ss-eyebrow">Try Silent Video-Call Demo</p>
            <button
              type="button"
              disabled={checking}
              onClick={() => void handleDemoVideoFrame()}
              className="mt-2 inline-flex items-center gap-2 rounded-sm border border-watermelon-shade bg-graphite px-3.5 py-2 font-mono text-xs text-watermelon-tint transition-colors hover:border-watermelon disabled:opacity-60"
            >
              <ScanEye className="h-4 w-4" />
              <span>Demo: Fake Police Video Call Frame</span>
            </button>
          </div>
        </section>

        <section className="rounded-md border border-border-dark bg-ground-dark p-5">
          <p className="ss-eyebrow">5-Second Live Liveness Tests (Breaks Real-Time Deepfakes)</p>
          <ol className={`mt-2.5 space-y-2 ${largeText ? 'text-base' : 'text-sm'}`}>
            <li className="rounded-sm border border-border-dark bg-graphite px-3 py-2 text-porcelain">
              <strong className="font-mono text-xs text-moss">1. HAND WAVE: </strong>
              Ask the caller to slowly wave their open hand across their nose and mouth. AI face-swaps glitch or blur immediately.
            </li>
            <li className="rounded-sm border border-border-dark bg-graphite px-3 py-2 text-porcelain">
              <strong className="font-mono text-xs text-moss">2. SIDE PROFILE: </strong>
              Ask them to turn fully sideways. Live face models break around ears, glasses, and jawlines.
            </li>
            <li className="rounded-sm border border-border-dark bg-graphite px-3 py-2 text-porcelain">
              <strong className="font-mono text-xs text-moss">3. HANG UP & REDIAL: </strong>
              Indian police never conduct video-call arrests. Hang up and call your relative's saved number or 1930.
            </li>
          </ol>
        </section>

        <section className="rounded-md border border-border-dark bg-ground-dark p-4">
          <p className="ss-eyebrow">AI Watermarks & Google DeepMind SynthID</p>
          <p className="mt-1.5 text-xs text-muted-dark">
            ScamSniffer checks visual and waveform artifacts locally and via vision AI. For Google-generated AI images, video, and audio (Imagen, Veo, Lyria), Google DeepMind embeds imperceptible <strong className="text-porcelain">SynthID</strong> watermarks for provenance verification.
          </p>
          <a
            href="https://deepmind.google/models/synthid/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 inline-flex items-center gap-1.5 font-mono text-xs text-moss underline hover:text-porcelain"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Learn about Google DeepMind SynthID</span>
          </a>
        </section>
      </div>

      <div className="space-y-4 lg:col-span-6">
        {frames.length > 0 && (
          <section className="rounded-md border border-border-dark bg-ground-dark p-4">
            <p className="ss-eyebrow">Extracted Frame(s) Checked ({frames.length})</p>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {frames.map((src, i) => (
                <img
                  key={`${i}-${src.slice(0, 24)}`}
                  src={src}
                  alt={`Extracted video frame ${i + 1}`}
                  className="h-28 w-full rounded-sm border border-border-dark bg-graphite object-cover"
                />
              ))}
            </div>
          </section>
        )}

        {checking && (
          <section className="rounded-md border border-sandy-brown bg-ground-dark p-5">
            <p className="font-mono text-xs font-semibold text-sandy-brown-tint">
              Inspecting lighting, face edges, and audio waveform...
            </p>
          </section>
        )}

        {audioReport && !checking && (
          <section className={`rounded-md border-2 ${audioStyle.border} bg-ground-dark p-5`}>
            <div className="flex items-center gap-2">
              <Mic className="h-5 w-5 text-sandy-brown" />
              <span className={`font-mono text-xs font-bold tracking-wider ${audioStyle.text}`}>
                {audioStyle.badge}
              </span>
            </div>
            <h3 className={`ss-heading mt-2.5 text-porcelain ${largeText ? 'text-2xl' : 'text-xl'}`}>
              {audioReport.headline}
            </h3>
            <p className={`mt-2 text-porcelain ${largeText ? 'text-base' : 'text-sm'}`}>
              {audioReport.summary}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
              <div className="rounded-sm border border-border-dark bg-graphite p-2">
                <span className="block text-muted-dark">Duration</span>
                <span className="text-porcelain">{audioReport.durationSec}s</span>
              </div>
              <div className="rounded-sm border border-border-dark bg-graphite p-2">
                <span className="block text-muted-dark">Flat Silence</span>
                <span className="text-porcelain">{audioReport.silenceFlatnessPercent}%</span>
              </div>
              <div className="rounded-sm border border-border-dark bg-graphite p-2">
                <span className="block text-muted-dark">Range</span>
                <span className="text-porcelain">{audioReport.dynamicRangeDb} dB</span>
              </div>
            </div>
            <ul className="mt-3 space-y-1.5">
              {audioReport.clues.map((clue) => (
                <li key={clue} className="rounded-sm border border-border-dark bg-graphite px-3 py-2 text-xs text-porcelain">
                  {clue}
                </li>
              ))}
            </ul>
            <ol className="mt-3 space-y-1.5 border-t border-border-dark pt-3">
              {audioReport.advice.map((step, i) => (
                <li key={step} className="rounded-sm border border-border-dark bg-graphite px-3 py-2 text-xs text-porcelain">
                  <strong className="font-mono text-moss">{i + 1}. </strong>
                  {step}
                </li>
              ))}
            </ol>
          </section>
        )}

        {result && !checking && (
          <section className={`rounded-md border-2 ${verdictStyle.border} bg-ground-dark p-5`}>
            <div className="flex items-center gap-2">
              {result.verdict === 'likely_authentic' ? (
                <ShieldCheck className="h-5 w-5 text-palm-leaf" />
              ) : result.verdict === 'likely_deepfake' ? (
                <ShieldAlert className="h-5 w-5 text-watermelon" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-sandy-brown" />
              )}
              <span className={`font-mono text-xs font-bold tracking-wider ${verdictStyle.text}`}>
                {verdictStyle.badge}
              </span>
            </div>

            <h3 className={`ss-heading mt-2.5 text-porcelain ${largeText ? 'text-2xl' : 'text-xl'}`}>
              {result.headline ?? result.message ?? 'Deepfake inspection complete'}
            </h3>
            {result.summary && (
              <p className={`mt-2 text-porcelain ${largeText ? 'text-base' : 'text-sm'}`}>
                {result.summary}
              </p>
            )}

            {result.visualClues && result.visualClues.length > 0 && (
              <div className="mt-4">
                <p className="ss-eyebrow">Visual Clues Found</p>
                <ul className="mt-2 space-y-1.5">
                  {result.visualClues.map((clue) => (
                    <li
                      key={clue}
                      className="rounded-sm border border-border-dark bg-graphite px-3 py-2 text-xs text-porcelain"
                    >
                      {clue}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.nextSteps && result.nextSteps.length > 0 && (
              <div className="mt-4 border-t border-border-dark pt-3">
                <p className="ss-eyebrow">What you should do to protect yourself</p>
                <ol className="mt-2 space-y-1.5">
                  {result.nextSteps.map((step, i) => (
                    <li
                      key={step}
                      className="rounded-sm border border-border-dark bg-graphite px-3 py-2 text-xs text-porcelain"
                    >
                      <strong className="font-mono text-moss">{i + 1}. </strong>
                      {step}
                    </li>
                  ))}
                </ol>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href="tel:112"
                    className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-watermelon-shade bg-watermelon px-3.5 py-2 font-mono text-xs font-semibold text-porcelain"
                  >
                    <PhoneCall className="h-4 w-4" />
                    <span>Call Police (112)</span>
                  </a>
                  <a
                    href="tel:1930"
                    className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-palm-leaf-shade bg-graphite px-3.5 py-2 font-mono text-xs text-palm-leaf-tint hover:border-palm-leaf"
                  >
                    <PhoneCall className="h-4 w-4" />
                    <span>Call Cyber Crime (1930)</span>
                  </a>
                </div>
              </div>
            )}
          </section>
        )}

        {!result && !audioReport && !checking && (
          <section className="rounded-md border border-border-dark bg-ground-dark p-6">
            <p className="ss-eyebrow">Deepfake Inspection Result</p>
            <h3 className={`ss-heading mt-2 text-porcelain ${largeText ? 'text-2xl' : 'text-xl'}`}>
              Check a video-call face, uniform, or voice note before trusting it.
            </h3>
            <p className={`mt-2 text-muted-dark ${largeText ? 'text-base' : 'text-sm'}`}>
              Scammers now use AI face-swaps, cloned voices, and fake police rooms on WhatsApp and Skype calls. Upload a screenshot, clip, voice note, or run the demo on the left.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
