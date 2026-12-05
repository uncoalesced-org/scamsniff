// Engineered by uncoalesced
import type {
  AnalyzeRequest,
  AnalyzeResponse,
  DetectedSignal,
  HookTacticId,
  RiskLevel,
  ScamCategory,
} from '../src/lib/types';
import { HOOK_TACTIC_META, OFFICIAL_HELPLINES } from '../src/lib/localDetector';
import { DEEPFAKE_SYSTEM_PROMPT, EMERGENCY_SYSTEM_PROMPT, SYSTEM_PROMPT } from './prompts';

export interface EmergencyChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface EmergencyAttachments {
  images?: string[];
  documents?: Array<{ name: string; text: string }>;
}

export interface EmergencyChatResponse {
  ok: boolean;
  reply: string;
  steps: string[];
  escalateToAuthorities: boolean;
  recommendedLinks: Array<{ label: string; url: string }>;
  offTopic: boolean;
}

export type DeepfakeVerdict = 'likely_authentic' | 'suspicious' | 'likely_deepfake';

export interface DeepfakeResponse {
  ok: boolean;
  verdict: DeepfakeVerdict;
  confidenceScore: number;
  headline: string;
  summary: string;
  visualClues: string[];
  livenessTests: string[];
  nextSteps: string[];
}

export interface WorkerProviderEnv {
  NVIDIA_API_KEY?: string;
  NVIDIA_BASE_URL?: string;
  NVIDIA_ULTRA_MODEL?: string;
  NVIDIA_TEXT_MODEL?: string;
  NVIDIA_FALLBACK_MODEL?: string;
  NVIDIA_FAST_MODEL?: string;
  NVIDIA_VISION_MODEL?: string;
}

interface ProviderTarget {
  endpoint: string;
  apiKey: string;
  model: string;
  isNemotron: boolean;
}

const VALID_TACTICS = new Set<HookTacticId>([
  'authority_impersonation',
  'urgency_deadline',
  'secrecy_isolation',
  'fear_threat',
  'payment_otp_remote',
  'cloned_voice_emergency',
]);

const VALID_CATEGORIES = new Set<ScamCategory>([
  'digital_arrest',
  'bank_kyc',
  'upi_refund',
  'cloned_voice_relative',
  'courier_customs',
  'job_investment',
  'phishing_link',
  'none',
]);

const ALLOWED_RECOVERY_HOSTS = new Set([
  'cybercrime.gov.in',
  'sancharsaathi.gov.in',
  'accounts.google.com',
  'support.google.com',
  'faq.whatsapp.com',
  'cert-in.org.in',
  'rbi.org.in',
]);

const ALLOWED_RECOVERY_HOST_LIST = Array.from(ALLOWED_RECOVERY_HOSTS);
const NIM_TOTAL_DEADLINE_MS = 16_000;
const NIM_MIN_ATTEMPT_MS = 1_500;
const NIM_FALLBACK_TIMEOUT_MS = 6_000;

function cleanPlainText(value: unknown, fallback: string, maxLen = 360): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

export function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const direct = JSON.parse(unfenced);
    if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
      return direct as Record<string, unknown>;
    }
  } catch {
    // Fall through to brace scan.
  }

  const firstBrace = unfenced.indexOf('{');
  const lastBrace = unfenced.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) return null;

  try {
    const sliced = JSON.parse(unfenced.slice(firstBrace, lastBrace + 1));
    if (sliced && typeof sliced === 'object' && !Array.isArray(sliced)) {
      return sliced as Record<string, unknown>;
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeResponse(
  raw: Record<string, unknown>,
  modelUsed: string,
  latencyMs: number,
  fallbackUsed: boolean,
): AnalyzeResponse {
  const rawRisk = raw.riskLevel;
  const riskLevel: RiskLevel =
    rawRisk === 'safe' || rawRisk === 'caution' || rawRisk === 'danger' ? rawRisk : 'caution';

  const rawScore =
    typeof raw.riskScore === 'number' && Number.isFinite(raw.riskScore)
      ? Math.round(Math.min(100, Math.max(0, raw.riskScore)))
      : riskLevel === 'danger'
        ? 85
        : riskLevel === 'caution'
          ? 48
          : 10;

  const rawCategory = raw.scamCategory as ScamCategory;
  const scamCategory: ScamCategory = VALID_CATEGORIES.has(rawCategory) ? rawCategory : 'none';

  const signals: DetectedSignal[] = Array.isArray(raw.signals)
    ? raw.signals
        .slice(0, 4)
        .map((item): DetectedSignal | null => {
          if (!item || typeof item !== 'object') return null;
          const obj = item as Record<string, unknown>;
          const tactic = VALID_TACTICS.has(obj.tactic as HookTacticId)
            ? (obj.tactic as HookTacticId)
            : 'urgency_deadline';
          return {
            tactic,
            label: cleanPlainText(obj.label, HOOK_TACTIC_META[tactic].label, 60),
            quote: cleanPlainText(obj.quote, 'Detected pressure pattern', 120),
            explanation: cleanPlainText(obj.explanation, HOOK_TACTIC_META[tactic].description, 200),
            severity: obj.severity === 'medium' ? 'medium' : 'high',
          };
        })
        .filter((s): s is DetectedSignal => s !== null)
    : [];

  const checklistRaw = Array.isArray(raw.actionChecklist) ? raw.actionChecklist : [];
  const actionChecklist = checklistRaw
    .map((step) => cleanPlainText(step, '', 160))
    .filter(Boolean)
    .slice(0, 3);

  if (actionChecklist.length === 0) {
    actionChecklist.push(
      'Pause and do not send money, share an OTP, or install any remote app.',
      'Hang up and verify directly using a saved number or your official bank app.',
      'Report suspected fraud on 1930 or cybercrime.gov.in.',
    );
  }

  const safeQuestionRaw = cleanPlainText(raw.safeQuestionCheck, '', 260);

  return {
    ok: true,
    riskLevel,
    riskScore: rawScore,
    scamCategory,
    headline: cleanPlainText(raw.headline, 'Review complete', 90),
    plainSummary: cleanPlainText(
      raw.plainSummary,
      'Check the detected pressure signals and follow the calm steps below.',
      300,
    ),
    signals,
    whatToSayNow: cleanPlainText(
      raw.whatToSayNow,
      'I do not handle urgent requests on calls. I will hang up and verify directly.',
      240,
    ),
    ...(safeQuestionRaw ? { safeQuestionCheck: safeQuestionRaw } : {}),
    actionChecklist,
    officialHelplines: OFFICIAL_HELPLINES,
    providerUsed: 'nvidia-nim',
    modelUsed,
    latencyMs,
    fallbackUsed,
  };
}

function buildNimTargets(env: WorkerProviderEnv, mode: 'analyze_text' | 'vision' | 'archangel_text'): ProviderTarget[] {
  const nimKey = env.NVIDIA_API_KEY?.trim();
  if (!nimKey) return [];

  const nimBase = (env.NVIDIA_BASE_URL?.trim() || 'https://integrate.api.nvidia.com/v1').replace(/\/$/, '');
  const endpoint = `${nimBase}/chat/completions`;

  const ultra = env.NVIDIA_ULTRA_MODEL?.trim() || 'nvidia/nemotron-3-ultra-550b-a55b';
  const vision = env.NVIDIA_VISION_MODEL?.trim() || 'nvidia/nemotron-3.5-super-vl-120b-a12b';
  const textPrimary = env.NVIDIA_TEXT_MODEL?.trim() || 'nvidia/nemotron-3.5-super-vl-120b-a12b';
  const bigFallback = env.NVIDIA_FALLBACK_MODEL?.trim() || 'mistralai/mistral-large-4-1t-a52b';
  const fastFallback = env.NVIDIA_FAST_MODEL?.trim() || 'nvidia/nemotron-3.5-lightning-30b-a3b';

  let list: string[];
  if (mode === 'vision') {
    list = [vision, 'google/gemma-3-12b-it'];
  } else if (mode === 'archangel_text') {
    list = [ultra, bigFallback, textPrimary];
  } else {
    list = [textPrimary, bigFallback, fastFallback];
  }

  const seen = new Set<string>();
  const targets: ProviderTarget[] = [];
  for (const model of list) {
    if (!model || seen.has(model)) continue;
    seen.add(model);
    targets.push({
      endpoint,
      apiKey: nimKey,
      model,
      isNemotron: model.includes('nemotron'),
    });
  }
  return targets;
}

type NimCallResult = { ok: true; content: string } | { ok: false; fatal: boolean };

async function callNimChat(
  target: ProviderTarget,
  messages: Array<{ role: string; content: unknown }>,
  maxTokens: number,
  temperature: number,
  timeoutMs: number,
): Promise<NimCallResult> {
  const body: Record<string, unknown> = {
    model: target.model,
    messages,
    max_tokens: maxTokens,
    temperature,
  };
  if (target.isNemotron) {
    body.chat_template_kwargs = { enable_thinking: false };
  }

  try {
    const res = await fetch(target.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${target.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      return { ok: false, fatal: res.status === 401 || res.status === 403 };
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const content = json.choices?.[0]?.message?.content;
    return content ? { ok: true, content } : { ok: false, fatal: false };
  } catch {
    return { ok: false, fatal: false };
  }
}

async function runNimWithFallback<T>(
  targets: ProviderTarget[],
  messages: Array<{ role: string; content: unknown }>,
  maxTokens: number,
  temperature: number,
  primaryTimeoutMs: number,
  parseResult: (
    content: string,
    meta: { model: string; latencyMs: number; fallbackUsed: boolean },
  ) => T | null,
): Promise<T | null> {
  const deadline = Date.now() + NIM_TOTAL_DEADLINE_MS;
  for (let i = 0; i < targets.length; i++) {
    const remainingMs = deadline - Date.now();
    if (remainingMs < NIM_MIN_ATTEMPT_MS) break;

    const perAttemptMs = i === 0 ? primaryTimeoutMs : NIM_FALLBACK_TIMEOUT_MS;
    const timeoutMs = Math.min(perAttemptMs, remainingMs);
    const started = Date.now();
    const call = await callNimChat(targets[i], messages, maxTokens, temperature, timeoutMs);
    if (!call.ok) {
      if (call.fatal) return null;
      continue;
    }

    const latencyMs = Math.max(1, Date.now() - started);
    const result = parseResult(call.content, {
      model: targets[i].model,
      latencyMs,
      fallbackUsed: i > 0,
    });
    if (result !== null) return result;
  }

  return null;
}

export async function analyzeWithFallback(
  payload: AnalyzeRequest,
  env: WorkerProviderEnv,
): Promise<AnalyzeResponse | null> {
  const hasImage = Boolean(payload.imageDataUrl);
  const targets = buildNimTargets(env, hasImage ? 'vision' : 'analyze_text');
  if (targets.length === 0) return null;

  const userPrompt = `Channel: ${payload.mode === 'live_call' ? 'Live phone/video call transcript' : 'SMS / WhatsApp / Email / Screenshot'}\n\nContent to inspect:\n${payload.text || '(No text provided; inspect the attached screenshot carefully.)'}`;
  const userContent = hasImage
    ? [
        { type: 'text', text: userPrompt },
        { type: 'image_url', image_url: { url: payload.imageDataUrl } },
      ]
    : userPrompt;

  return runNimWithFallback(
    targets,
    [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userContent },
    ],
    750,
    0.1,
    hasImage ? 10_000 : 9_000,
    (content, meta) => {
      const parsed = extractJsonObject(content);
      return parsed ? normalizeResponse(parsed, meta.model, meta.latencyMs, meta.fallbackUsed) : null;
    },
  );
}

function sanitizeRecoveryLinks(raw: unknown): Array<{ label: string; url: string }> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ label: string; url: string }> = [];
  for (const item of raw.slice(0, 4)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawUrl = typeof obj.url === 'string' ? obj.url.trim() : '';
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:') continue;
      const host = parsed.hostname.toLowerCase();
      const allowed = ALLOWED_RECOVERY_HOST_LIST.some(
        (d) => host === d || host.endsWith(`.${d}`),
      );
      if (!allowed) continue;
      out.push({
        label: cleanPlainText(obj.label, host, 48),
        url: parsed.toString(),
      });
    } catch {
      continue;
    }
  }
  return out;
}

export async function askEmergencyAdvisor(
  messages: EmergencyChatMessage[],
  env: WorkerProviderEnv,
  attachments: EmergencyAttachments = {},
): Promise<EmergencyChatResponse | null> {
  const images = (attachments.images ?? []).slice(0, 4);
  const docs = (attachments.documents ?? []).slice(0, 4);
  const targets = buildNimTargets(env, images.length > 0 ? 'vision' : 'archangel_text');
  if (targets.length === 0) return null;

  const docContext =
    docs.length > 0
      ? '\n\nAttached documents:\n' +
        docs.map((d, idx) => `[Document ${idx + 1}: ${d.name}]\n${d.text.slice(0, 5000)}`).join('\n\n')
      : '';

  const trimmedHistory = messages.slice(-8).map((m) => ({
    role: m.role,
    content: m.content.slice(0, 4000),
  }));

  const apiMessages: Array<{ role: string; content: unknown }> = [
    { role: 'system', content: EMERGENCY_SYSTEM_PROMPT },
  ];

  trimmedHistory.forEach((m, idx) => {
    const isLastUser = idx === trimmedHistory.length - 1 && m.role === 'user';
    if (!isLastUser) {
      apiMessages.push(m);
      return;
    }
    const fullText = `${m.content}${docContext}`;
    if (images.length > 0) {
      apiMessages.push({
        role: 'user',
        content: [
          { type: 'text', text: fullText },
          ...images.map((url) => ({ type: 'image_url', image_url: { url } })),
        ],
      });
    } else {
      apiMessages.push({ role: 'user', content: fullText });
    }
  });

  return runNimWithFallback(
    targets,
    apiMessages,
    950,
    0.2,
    10_000,
    (content) => {
      const parsed = extractJsonObject(content);
      if (!parsed) {
        return {
          ok: true,
          reply: cleanPlainText(content, 'Here is my response.', 2400),
          steps: [],
          escalateToAuthorities: false,
          recommendedLinks: [],
          offTopic: false,
        };
      }

      const steps = Array.isArray(parsed.steps)
        ? parsed.steps.map((s) => cleanPlainText(s, '', 220)).filter(Boolean).slice(0, 4)
        : [];
      const escalate = parsed.escalateToAuthorities === true;
      const recommendedLinks = sanitizeRecoveryLinks(parsed.recommendedLinks);

      if (escalate && !recommendedLinks.some((l) => l.url.includes('cybercrime.gov.in'))) {
        recommendedLinks.push({
          label: 'Report on National Cyber Crime Portal',
          url: 'https://cybercrime.gov.in/',
        });
      }

      return {
        ok: true,
        reply: cleanPlainText(parsed.reply, 'Here is what you can do next.', 2400),
        steps,
        escalateToAuthorities: escalate,
        recommendedLinks,
        offTopic: false,
      };
    },
  );
}

export async function analyzeDeepfakeFrames(
  frames: string[],
  contextNote: string,
  env: WorkerProviderEnv,
): Promise<DeepfakeResponse | null> {
  const cleanFrames = frames.slice(0, 3);
  if (cleanFrames.length === 0) return null;

  const targets = buildNimTargets(env, 'vision');
  if (targets.length === 0) return null;

  const promptText =
    `Inspect ${cleanFrames.length} video-call frame(s) or photo(s) for AI deepfake artifacts, face-swap blending, or fake police/authority staging.` +
    (contextNote.trim() ? `\nUser context: ${contextNote.trim().slice(0, 400)}` : '');

  return runNimWithFallback(
    targets,
    [
      { role: 'system', content: DEEPFAKE_SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          { type: 'text', text: promptText },
          ...cleanFrames.map((url) => ({ type: 'image_url', image_url: { url } })),
        ],
      },
    ],
    750,
    0.1,
    10_000,
    (content) => {
      const parsed = extractJsonObject(content);
      if (!parsed) return null;

      const rawVerdict = parsed.verdict;
      const verdict: DeepfakeVerdict =
        rawVerdict === 'likely_authentic' || rawVerdict === 'suspicious' || rawVerdict === 'likely_deepfake'
          ? rawVerdict
          : 'suspicious';

      const confidenceScore =
        typeof parsed.confidenceScore === 'number' && Number.isFinite(parsed.confidenceScore)
          ? Math.round(Math.min(100, Math.max(0, parsed.confidenceScore)))
          : verdict === 'likely_deepfake'
            ? 88
            : verdict === 'suspicious'
              ? 65
              : 18;

      const visualClues = Array.isArray(parsed.visualClues)
        ? parsed.visualClues.map((c) => cleanPlainText(c, '', 160)).filter(Boolean).slice(0, 4)
        : [];
      const livenessTests = Array.isArray(parsed.livenessTests)
        ? parsed.livenessTests.map((c) => cleanPlainText(c, '', 160)).filter(Boolean).slice(0, 3)
        : [
            'Ask them to wave a hand slowly across their face.',
            'Ask them to turn fully sideways to show side profile.',
            'Hang up and verify on their saved phone number or 1930.',
          ];
      const nextSteps = Array.isArray(parsed.nextSteps)
        ? parsed.nextSteps.map((c) => cleanPlainText(c, '', 160)).filter(Boolean).slice(0, 3)
        : [
            'Do not send money or share OTPs based on a video call alone.',
            'Run a 5-second live hand-wave or side-profile check.',
            'Call 1930 if someone impersonated Police, CBI, or a relative.',
          ];

      return {
        ok: true,
        verdict,
        confidenceScore,
        headline: cleanPlainText(parsed.headline, 'Deepfake check complete', 80),
        summary: cleanPlainText(parsed.summary, 'Check the visual clues and run a quick liveness test below.', 260),
        visualClues,
        livenessTests,
        nextSteps,
      };
    },
  );
}
