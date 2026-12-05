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
  OPENAI_API_KEY?: string;
  OPENAI_TEXT_MODEL?: string;
  NVIDIA_API_KEY?: string;
  NVIDIA_BASE_URL?: string;
  NVIDIA_ULTRA_MODEL?: string;
  NVIDIA_TEXT_MODEL?: string;
  NVIDIA_FALLBACK_MODEL?: string;
  NVIDIA_FAST_MODEL?: string;
  NVIDIA_VISION_MODEL?: string;
}

interface ProviderTarget {
  provider: 'openai' | 'nvidia-nim';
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
  providerUsed: string,
  modelUsed: string,
  latencyMs: number,
  fallbackUsed: boolean,
): AnalyzeResponse {
  const rawRisk = raw.riskLevel;
  const riskLevel: RiskLevel =
    rawRisk === 'safe' || rawRisk === 'caution' || rawRisk === 'danger' ? rawRisk : 'caution';

  const rawScore = typeof raw.riskScore === 'number' && Number.isFinite(raw.riskScore)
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
    providerUsed,
    modelUsed,
    latencyMs,
    fallbackUsed,
  };
}

function buildTargetChain(env: WorkerProviderEnv, hasImage: boolean): ProviderTarget[] {
  const targets: ProviderTarget[] = [];
  const openaiKey = env.OPENAI_API_KEY?.trim();
  const nimKey = env.NVIDIA_API_KEY?.trim();
  const nimBase = (env.NVIDIA_BASE_URL?.trim() || 'https://integrate.api.nvidia.com/v1').replace(/\/$/, '');

  if (hasImage) {
    if (nimKey) {
      const visionModel = env.NVIDIA_VISION_MODEL?.trim() || 'nvidia/nemotron-3.5-super-vl-120b-a12b';
      targets.push({
        provider: 'nvidia-nim',
        endpoint: `${nimBase}/chat/completions`,
        apiKey: nimKey,
        model: visionModel,
        isNemotron: visionModel.includes('nemotron'),
      });
      targets.push({
        provider: 'nvidia-nim',
        endpoint: `${nimBase}/chat/completions`,
        apiKey: nimKey,
        model: 'google/gemma-3-12b-it',
        isNemotron: false,
      });
    }
    if (openaiKey) {
      targets.push({
        provider: 'openai',
        endpoint: 'https://api.openai.com/v1/chat/completions',
        apiKey: openaiKey,
        model: env.OPENAI_TEXT_MODEL?.trim() || 'gpt-6-luna',
        isNemotron: false,
      });
    }
    return targets;
  }

  if (openaiKey) {
    targets.push({
      provider: 'openai',
      endpoint: 'https://api.openai.com/v1/chat/completions',
      apiKey: openaiKey,
      model: env.OPENAI_TEXT_MODEL?.trim() || 'gpt-6-luna',
      isNemotron: false,
    });
  }

  if (nimKey) {
    const primaryNim = env.NVIDIA_TEXT_MODEL?.trim() || 'nvidia/nemotron-3.5-super-vl-120b-a12b';
    const bigFallback = env.NVIDIA_FALLBACK_MODEL?.trim() || 'mistralai/mistral-large-4-1t-a52b';
    const fastFallback = env.NVIDIA_FAST_MODEL?.trim() || 'nvidia/nemotron-3.5-lightning-30b-a3b';

    const seen = new Set<string>();
    for (const model of [primaryNim, bigFallback, fastFallback]) {
      if (!model || seen.has(model)) continue;
      seen.add(model);
      targets.push({
        provider: 'nvidia-nim',
        endpoint: `${nimBase}/chat/completions`,
        apiKey: nimKey,
        model,
        isNemotron: model.includes('nemotron'),
      });
    }
  }

  return targets;
}

export async function analyzeWithFallback(
  payload: AnalyzeRequest,
  env: WorkerProviderEnv,
): Promise<AnalyzeResponse | null> {
  const hasImage = Boolean(payload.imageDataUrl);
  const targets = buildTargetChain(env, hasImage);
  if (targets.length === 0) return null;

  const userPrompt = `Channel: ${payload.mode === 'live_call' ? 'Live phone/video call transcript' : 'SMS / WhatsApp / Email / Screenshot'}\n\nContent to inspect:\n${payload.text || '(No text provided; inspect the attached screenshot carefully.)'}`;

  const userContent = hasImage
    ? [
        { type: 'text', text: userPrompt },
        { type: 'image_url', image_url: { url: payload.imageDataUrl } },
      ]
    : userPrompt;

  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    const started = Date.now();
    try {
      const body: Record<string, unknown> = {
        model: target.model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userContent },
        ],
        temperature: 0.1,
      };

      if (target.provider === 'openai') {
        body.max_completion_tokens = 650;
        body.response_format = { type: 'json_object' };
      } else {
        body.max_tokens = 750;
        if (target.isNemotron) {
          body.chat_template_kwargs = { enable_thinking: false };
        }
      }

      const res = await fetch(target.endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${target.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(12000),
      });

      if (!res.ok) continue;

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string | null } }>;
      };
      const content = json.choices?.[0]?.message?.content;
      if (!content) continue;

      const parsed = extractJsonObject(content);
      if (!parsed) continue;

      const latencyMs = Math.max(1, Date.now() - started);
      return normalizeResponse(parsed, target.provider, target.model, latencyMs, i > 0);
    } catch {
      // Try next fallback model in chain.
    }
  }

  return null;
}

const ALLOWED_RECOVERY_HOSTS = new Set([
  'cybercrime.gov.in',
  'sancharsaathi.gov.in',
  'accounts.google.com',
  'support.google.com',
  'faq.whatsapp.com',
  'cert-in.org.in',
  'rbi.org.in',
]);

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
      const allowed = Array.from(ALLOWED_RECOVERY_HOSTS).some(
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
  const baseTargets = buildTargetChain(env, images.length > 0);
  if (baseTargets.length === 0) return null;

  const nimKey = env.NVIDIA_API_KEY?.trim();
  const nimBase = (env.NVIDIA_BASE_URL?.trim() || 'https://integrate.api.nvidia.com/v1').replace(/\/$/, '');

  // When text-only, upgrade ArchAngel primary to 550B Ultra first, then Mistral Large 4, 120B VL, and OpenAI.
  let orderedTargets: ProviderTarget[];
  if (images.length > 0) {
    orderedTargets = baseTargets;
  } else {
    const ultraModel = env.NVIDIA_ULTRA_MODEL?.trim() || 'nvidia/nemotron-3-ultra-550b-a55b';
    const extraUltra: ProviderTarget[] = nimKey
      ? [
          {
            provider: 'nvidia-nim',
            endpoint: `${nimBase}/chat/completions`,
            apiKey: nimKey,
            model: ultraModel,
            isNemotron: true,
          },
        ]
      : [];
    const seen = new Set<string>();
    orderedTargets = [
      ...extraUltra,
      ...baseTargets.filter((t) => t.provider === 'nvidia-nim'),
      ...baseTargets.filter((t) => t.provider === 'openai'),
    ].filter((t) => {
      const key = `${t.provider}:${t.model}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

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

  for (const target of orderedTargets) {
    try {
      const body: Record<string, unknown> = {
        model: target.model,
        messages: apiMessages,
        temperature: 0.2,
      };
      if (target.provider === 'openai') {
        body.max_completion_tokens = 950;
        body.response_format = { type: 'json_object' };
      } else {
        body.max_tokens = 950;
        if (target.isNemotron) {
          body.chat_template_kwargs = { enable_thinking: false };
        }
      }

      const res = await fetch(target.endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${target.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(14000),
      });
      if (!res.ok) continue;

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string | null } }>;
      };
      const content = json.choices?.[0]?.message?.content;
      if (!content) continue;

      const parsed = extractJsonObject(content);
      if (!parsed) {
        // Wrap plain-text responses cleanly (e.g. coding/general demo prompts) instead of dropping them.
        return {
          ok: true,
          reply: cleanPlainText(content, 'Here is my response.', 1800),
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
    } catch {
      // Try next fallback model.
    }
  }

  return null;
}

export async function analyzeDeepfakeFrames(
  frames: string[],
  contextNote: string,
  env: WorkerProviderEnv,
): Promise<DeepfakeResponse | null> {
  const cleanFrames = frames.slice(0, 3);
  if (cleanFrames.length === 0) return null;

  const targets = buildTargetChain(env, true);
  if (targets.length === 0) return null;

  const promptText =
    `Inspect ${cleanFrames.length} video-call frame(s) or photo(s) for AI deepfake artifacts, face-swap blending, or fake police/authority staging.` +
    (contextNote.trim() ? `\nUser context: ${contextNote.trim().slice(0, 400)}` : '');

  for (const target of targets) {
    try {
      const body: Record<string, unknown> = {
        model: target.model,
        messages: [
          { role: 'system', content: DEEPFAKE_SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              { type: 'text', text: promptText },
              ...cleanFrames.map((url) => ({ type: 'image_url', image_url: { url } })),
            ],
          },
        ],
        temperature: 0.1,
      };

      if (target.provider === 'openai') {
        body.max_completion_tokens = 700;
        body.response_format = { type: 'json_object' };
      } else {
        body.max_tokens = 750;
        if (target.isNemotron) {
          body.chat_template_kwargs = { enable_thinking: false };
        }
      }

      const res = await fetch(target.endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${target.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(14000),
      });
      if (!res.ok) continue;

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string | null } }>;
      };
      const content = json.choices?.[0]?.message?.content;
      if (!content) continue;

      const parsed = extractJsonObject(content);
      if (!parsed) continue;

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
    } catch {
      // Try next vision fallback.
    }
  }

  return null;
}
