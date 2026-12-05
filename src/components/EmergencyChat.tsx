// Engineered by uncoalesced
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Paperclip,
  PhoneCall,
  RotateCcw,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import { sendEmergencyMessage, type EmergencyDocumentAttachment } from '../lib/api';
import { checkEmergencyTopic } from '../lib/emergencyGuard';
import { resizeImageFileToDataUrl } from '../lib/mockScreenshots';
import { extractDocumentText } from '../lib/pdfTextExtract';
import { checkClientRateLimit, recordClientRequest } from '../lib/rateLimit';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  steps?: string[];
  escalateToAuthorities?: boolean;
  recommendedLinks?: Array<{ label: string; url: string }>;
}

interface AttachedItem {
  id: string;
  kind: 'image' | 'doc';
  name: string;
  sizeBytes: number;
  dataUrl?: string;
  text?: string;
}

interface EmergencyChatProps {
  open: boolean;
  largeText: boolean;
  onClose: () => void;
}

const SESSION_KEY = 'scamsniff_emergency_session_v1';
const MAX_IMAGES = 4;
const MAX_DOCS = 4;
const MAX_TOTAL_BYTES = 50 * 1024 * 1024;

const THINKING_MESSAGES = [
  'ArchAngel is thinking... kindly wait',
  'Request is processing...',
  'Checking safety details carefully...',
  'Verifying official India helplines...',
  'Reviewing recovery steps for you...',
  'Putting guidance in plain English...',
  'Double-checking protection tips...',
  'Organizing clear next steps...',
  'Almost ready with your answer...',
];

const QUICK_STARTERS = [
  'Someone took over my Gmail account',
  'I sent money to a scammer on UPI',
  'They made me install AnyDesk on my phone',
  'Someone is blackmailing me on WhatsApp',
];

function loadSessionTurns(): ChatTurn[] {
  if (typeof window === 'undefined' || !window.sessionStorage) return [];
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatTurn[]) : [];
  } catch {
    return [];
  }
}

export function EmergencyChat({ open, largeText, onClose }: EmergencyChatProps) {
  const [turns, setTurns] = useState<ChatTurn[]>(() => loadSessionTurns());
  const [draft, setDraft] = useState('');
  const [attachments, setAttachments] = useState<AttachedItem[]>([]);
  const [sending, setSending] = useState(false);
  const [thinkingIdx, setThinkingIdx] = useState(0);
  const [note, setNote] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    try {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(turns.slice(-12)));
    } catch {
      // Ignore storage quota errors.
    }
  }, [turns]);

  useEffect(() => {
    if (!open) return;
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, turns.length]);

  useEffect(() => {
    if (!sending) {
      setThinkingIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setThinkingIdx((idx) => (idx + 1) % THINKING_MESSAGES.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [sending]);

  if (!open) return null;

  const handleFilesSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (picked.length === 0) return;

    setNote(null);
    let nextItems = [...attachments];

    for (const file of picked) {
      const currentBytes = nextItems.reduce((sum, item) => sum + item.sizeBytes, 0);
      if (currentBytes + file.size > MAX_TOTAL_BYTES) {
        setNote('Total attached file size limit is 50 MB.');
        break;
      }

      const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name);
      const isDoc =
        file.type === 'application/pdf' ||
        file.type.startsWith('text/') ||
        /\.(pdf|txt|md|csv|json|eml|log)$/i.test(file.name);

      if (isImage) {
        const imageCount = nextItems.filter((i) => i.kind === 'image').length;
        if (imageCount >= MAX_IMAGES) {
          setNote('Maximum 4 images allowed per message.');
          continue;
        }
        try {
          const dataUrl = await resizeImageFileToDataUrl(file, 1024);
          nextItems.push({
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: 'image',
            name: file.name,
            sizeBytes: file.size,
            dataUrl,
          });
        } catch {
          setNote(`Could not read image ${file.name}.`);
        }
      } else if (isDoc) {
        const docCount = nextItems.filter((i) => i.kind === 'doc').length;
        if (docCount >= MAX_DOCS) {
          setNote('Maximum 4 PDF/documents allowed per message.');
          continue;
        }
        try {
          const text = await extractDocumentText(file);
          nextItems.push({
            id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: 'doc',
            name: file.name,
            sizeBytes: file.size,
            text,
          });
        } catch {
          setNote(`Could not read document ${file.name}.`);
        }
      } else {
        setNote(`Unsupported file type: ${file.name}. Attach PNG/JPG/WebP images or PDF/TXT/EML documents.`);
      }
    }

    setAttachments(nextItems);
  };

  const handleSend = async (rawText: string) => {
    const text = rawText.trim() || (attachments.length > 0 ? 'Please check these attached files.' : '');
    if (!text || sending) return;

    const topicCheck = checkEmergencyTopic(text);
    if (!topicCheck.allowed) {
      setNote(topicCheck.reason ?? 'Please type a message.');
      return;
    }

    const clientRate = checkClientRateLimit();
    if (!clientRate.allowed) {
      setNote(
        `You are sending messages too fast. Wait ${clientRate.retryAfterSeconds}s, or call 112 / 1930 if urgent.`,
      );
      return;
    }

    const images = attachments
      .filter((a) => a.kind === 'image' && a.dataUrl)
      .map((a) => a.dataUrl as string);
    const documents: EmergencyDocumentAttachment[] = attachments
      .filter((a) => a.kind === 'doc' && a.text)
      .map((a) => ({ name: a.name, text: a.text as string }));

    const attachSummary =
      attachments.length > 0
        ? `\n[Attached: ${attachments.map((a) => a.name).join(', ')}]`
        : '';

    setNote(null);
    setDraft('');
    setAttachments([]);

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: `${text}${attachSummary}`,
    };
    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);

    recordClientRequest();
    setSending(true);

    const history = nextTurns.slice(-8).map((t) => ({ role: t.role, content: t.content }));
    const res = await sendEmergencyMessage(history, { images, documents });
    setSending(false);

    if (res.rateLimited) {
      setNote(
        res.message ?? `Too many requests right now. Wait ${res.retryAfterSeconds ?? 60}s and try again.`,
      );
      return;
    }

    if (!res.ok) {
      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content:
            res.message ??
            'ArchAngel is temporarily unreachable. Contact Indian Police (112) or National Cyber Crime Helpline (1930) right away.',
          steps: [
            'Call Police (112) immediately if you face threats, extortion, or physical danger.',
            'Call National Cyber Crime Helpline (1930) right away if money left your bank or UPI.',
            'Report online with screenshots at cybercrime.gov.in and freeze your card via your bank.',
          ],
          escalateToAuthorities: true,
          recommendedLinks: [{ label: 'National Cyber Crime Portal', url: 'https://cybercrime.gov.in/' }],
        },
      ]);
      return;
    }

    setTurns((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply ?? 'Follow the calm steps below.',
        steps: res.steps ?? [],
        escalateToAuthorities: Boolean(res.escalateToAuthorities),
        recommendedLinks: res.recommendedLinks ?? [],
      },
    ]);
  };

  const handleClear = () => {
    setTurns([]);
    setAttachments([]);
    setNote(null);
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(SESSION_KEY);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ArchAngel Emergency Protector Chat"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ground-dark/90 p-3 sm:p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col rounded-md border-2 border-watermelon bg-graphite text-porcelain">
        <div className="flex items-center justify-between border-b border-border-dark bg-ground-dark px-4 py-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-watermelon" />
            <div>
              <h2 className="ss-heading text-sm text-porcelain">ArchAngel</h2>
              <p className="font-mono text-xs text-muted-dark">
                Emergency Protector | Local tab session only
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {turns.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1 rounded-sm border border-border-dark bg-graphite px-2.5 py-1 font-mono text-xs text-muted-dark transition-colors hover:text-porcelain"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close emergency chat"
              className="rounded-sm border border-border-dark bg-graphite p-1.5 text-muted-dark transition-colors hover:text-porcelain"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="border-b border-sandy-brown-shade bg-ground-dark px-4 py-2 text-xs text-sandy-brown-tint">
          <strong className="font-mono text-porcelain">ArchAngel is AI and can make mistakes. Double check steps and advice before taking action.</strong>{' '}
          uncoalesced is NOT LIABLE for any loss or issue. Max 4 images & 4 PDFs/docs (50 MB total). Do not upload passwords, OTPs, or PINs.
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {turns.length === 0 && (
            <div className="space-y-3">
              <p className={`text-porcelain ${largeText ? 'text-base' : 'text-sm'}`}>
                Ask anything or explain what happened (for example: someone hacked your Gmail, you sent money, or upload up to 4 screenshots / 4 PDFs for quick help).
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_STARTERS.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => void handleSend(starter)}
                    className="rounded-sm border border-border-dark bg-ground-dark px-3 py-1.5 text-left font-mono text-xs text-porcelain transition-colors hover:border-watermelon"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          )}

          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`rounded-sm border p-3 ${
                turn.role === 'user'
                  ? 'ml-6 border-border-dark bg-ground-dark'
                  : 'mr-4 border-palm-leaf-shade bg-ground-dark'
              }`}
            >
              <p className="font-mono text-xs uppercase tracking-wider text-muted-dark">
                {turn.role === 'user' ? 'You' : 'ArchAngel'}
              </p>
              <p className={`mt-1 whitespace-pre-wrap text-porcelain ${largeText ? 'text-base' : 'text-sm'}`}>
                {turn.content}
              </p>

              {turn.steps && turn.steps.length > 0 && (
                <ol className={`mt-2.5 space-y-1.5 ${largeText ? 'text-sm' : 'text-xs'}`}>
                  {turn.steps.map((step, i) => (
                    <li
                      key={step}
                      className="rounded-sm border border-border-dark bg-graphite px-2.5 py-1.5 text-porcelain"
                    >
                      <strong className="font-mono text-moss">{i + 1}. </strong>
                      {step}
                    </li>
                  ))}
                </ol>
              )}

              {(turn.escalateToAuthorities || (turn.recommendedLinks && turn.recommendedLinks.length > 0)) && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-border-dark pt-2.5">
                  {turn.escalateToAuthorities && (
                    <>
                      <a
                        href="tel:112"
                        className="inline-flex items-center gap-1.5 rounded-sm border border-watermelon-shade bg-watermelon px-2.5 py-1 font-mono text-xs font-semibold text-porcelain"
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                        <span>Call Police (112)</span>
                      </a>
                      <a
                        href="tel:1930"
                        className="inline-flex items-center gap-1.5 rounded-sm border border-palm-leaf-shade bg-palm-leaf-shade px-2.5 py-1 font-mono text-xs font-semibold text-porcelain"
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                        <span>Call Cyber Crime (1930)</span>
                      </a>
                    </>
                  )}
                  {(turn.recommendedLinks ?? []).map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-sm border border-border-dark bg-graphite px-2.5 py-1 font-mono text-xs text-porcelain hover:border-porcelain"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>{link.label}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 font-mono text-xs text-sandy-brown-tint">
              <span className="h-2 w-2 animate-pulse rounded-sm bg-sandy-brown" aria-hidden="true" />
              <span>{THINKING_MESSAGES[thinkingIdx]}</span>
            </div>
          )}
          <div ref={listEndRef} />
        </div>

        {note && (
          <div className="flex items-start gap-2 border-t border-sandy-brown-shade bg-ground-dark px-4 py-2 text-xs text-sandy-brown-tint">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{note}</span>
          </div>
        )}

        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-t border-border-dark bg-ground-dark px-3 py-2">
            {attachments.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1.5 rounded-sm border border-border-dark bg-graphite px-2 py-1 font-mono text-xs text-porcelain"
              >
                {item.kind === 'image' ? (
                  <ImageIcon className="h-3.5 w-3.5 text-sandy-brown" />
                ) : (
                  <FileText className="h-3.5 w-3.5 text-palm-leaf" />
                )}
                <span className="max-w-36 truncate">{item.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${item.name}`}
                  onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== item.id))}
                  className="text-muted-dark hover:text-watermelon"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend(draft);
          }}
          className="flex gap-2 border-t border-border-dark bg-ground-dark p-3"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,application/pdf,.pdf,.txt,.md,.csv,.json,.eml,.log"
            onChange={(e) => void handleFilesSelected(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Attach up to 4 images and 4 PDFs/docs (50 MB total)"
            aria-label="Attach images or PDFs"
            className="inline-flex min-h-11 items-center justify-center rounded-sm border border-border-dark bg-graphite px-3 text-porcelain transition-colors hover:border-porcelain"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={4000}
            placeholder="Describe your issue or ask anything..."
            className="min-h-11 flex-1 rounded-sm border border-border-dark bg-graphite px-3 py-2 text-sm text-porcelain placeholder:text-muted-dark"
          />
          <button
            type="submit"
            disabled={sending || (!draft.trim() && attachments.length === 0)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-watermelon-shade bg-watermelon px-4 py-2 font-mono text-xs font-semibold text-porcelain transition-colors hover:bg-watermelon-shade disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span>Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
}
