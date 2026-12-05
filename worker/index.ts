// Engineered by uncoalesced
//
// ScamSniff edge API Worker.
// Static SPA assets are served directly by Cloudflare Edge via [assets] in
// wrangler.toml (`run_worker_first = ["/api/*"]`), so page views cost zero
// Worker invocations. Only /api/* requests execute here within Free-plan
// CPU limits (10 ms CPU/request, 100k requests/day).

import type { AnalyzeRequest } from '../src/lib/types';
import { checkEmergencyTopic } from '../src/lib/emergencyGuard';
import {
  analyzeDeepfakeFrames,
  analyzeWithFallback,
  askEmergencyAdvisor,
  type EmergencyChatMessage,
} from './providers';
import { checkEdgeRateLimit } from './rateLimit';

export interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  ASSETS?: AssetsBinding;
  APP_ENV?: string;
  APP_DOMAIN?: string;
  OPENAI_API_KEY?: string;
  OPENAI_TEXT_MODEL?: string;
  OPENAI_AUDIO_MODEL?: string;
  NVIDIA_API_KEY?: string;
  NVIDIA_BASE_URL?: string;
  NVIDIA_ULTRA_MODEL?: string;
  NVIDIA_TEXT_MODEL?: string;
  NVIDIA_FALLBACK_MODEL?: string;
  NVIDIA_FAST_MODEL?: string;
  NVIDIA_VISION_MODEL?: string;
}

const PERMISSIONS_POLICY =
  'accelerometer=(), autoplay=(), camera=(self), display-capture=(self), encrypted-media=(), ' +
  'fullscreen=(self), geolocation=(), gyroscope=(), magnetometer=(), microphone=(self), ' +
  'midi=(), payment=(), picture-in-picture=(self), publickey-credentials-get=(), ' +
  'screen-wake-lock=(), sync-xhr=(), usb=(), xr-spatial-tracking=(), ' +
  'browsing-topics=(), interest-cohort=()';

const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; connect-src 'self'; " +
  "worker-src 'self' blob:; object-src 'none'; base-uri 'self'; " +
  "form-action 'self'; frame-ancestors 'none'";

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const MAX_TEXT_CHARS = 8000;
const MAX_IMAGE_CHARS = 2_800_000;
const DATA_URL_IMAGE_RX = /^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(body), { status: init.status ?? 200, headers });
}

export function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('Content-Security-Policy', CSP);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Strict-Transport-Security', 'max-age=15552000');
  headers.set('Permissions-Policy', PERMISSIONS_POLICY);
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  return new Response(response.body, { status: response.status, headers });
}

function getProviderReadiness(env: Env) {
  return {
    openai: {
      configured: Boolean(env.OPENAI_API_KEY?.trim()),
      textModel: env.OPENAI_TEXT_MODEL ?? 'gpt-6-luna',
      audioModel: env.OPENAI_AUDIO_MODEL ?? 'gpt-transcribe',
    },
    nvidiaNim: {
      configured: Boolean(env.NVIDIA_API_KEY?.trim()),
      baseUrl: env.NVIDIA_BASE_URL ?? 'https://integrate.api.nvidia.com/v1',
      textModel: env.NVIDIA_TEXT_MODEL ?? 'nvidia/nemotron-3.5-super-vl-120b-a12b',
      fallbackModel: env.NVIDIA_FALLBACK_MODEL ?? 'mistralai/mistral-large-4-1t-a52b',
      visionModel: env.NVIDIA_VISION_MODEL ?? 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    },
  };
}

async function handleAnalyze(request: Request, env: Env): Promise<Response> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse({ ok: false, message: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!rawBody || typeof rawBody !== 'object') {
    return jsonResponse({ ok: false, message: 'Request body must be a JSON object.' }, { status: 400 });
  }

  const body = rawBody as Record<string, unknown>;
  const mode = body.mode === 'live_call' ? 'live_call' : 'message';
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl.trim() : undefined;

  if (!text && !imageDataUrl) {
    return jsonResponse(
      { ok: false, message: 'Provide message text, call transcript, or a screenshot.' },
      { status: 400 },
    );
  }
  if (text.length > MAX_TEXT_CHARS) {
    return jsonResponse(
      { ok: false, message: `Text exceeds maximum length of ${MAX_TEXT_CHARS} characters.` },
      { status: 400 },
    );
  }
  if (imageDataUrl) {
    if (imageDataUrl.length > MAX_IMAGE_CHARS || !DATA_URL_IMAGE_RX.test(imageDataUrl)) {
      return jsonResponse(
        { ok: false, message: 'Screenshot must be a PNG, JPEG, or WebP image under 2 MB.' },
        { status: 400 },
      );
    }
  }

  const payload: AnalyzeRequest = { mode, text, imageDataUrl };
  const result = await analyzeWithFallback(payload, env);
  if (!result) {
    return jsonResponse(
      {
        ok: false,
        error: 'all_providers_unavailable',
        message: 'Cloud AI providers are currently unavailable. Local instant detection remains active.',
      },
      { status: 503 },
    );
  }

  return jsonResponse(result);
}

async function handleEmergency(request: Request, env: Env): Promise<Response> {
  const clientIp =
    request.headers.get('CF-Connecting-IP')?.trim() ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'local-client';

  const limit = checkEdgeRateLimit(clientIp);
  if (!limit.allowed) {
    return jsonResponse(
      {
        ok: false,
        rateLimited: true,
        retryAfterSeconds: limit.retryAfterSeconds,
        message: `Too many requests right now. Please wait ${limit.retryAfterSeconds}s and try again, or call 112 / 1930 immediately if urgent.`,
      },
      { status: 429 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse({ ok: false, message: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!rawBody || typeof rawBody !== 'object') {
    return jsonResponse({ ok: false, message: 'Request body must be an object.' }, { status: 400 });
  }

  const bodyObj = rawBody as {
    messages?: unknown;
    images?: unknown;
    documents?: unknown;
  };
  const rawMessages = bodyObj.messages;
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    return jsonResponse({ ok: false, message: 'Provide at least one message.' }, { status: 400 });
  }

  const messages: EmergencyChatMessage[] = rawMessages
    .slice(-8)
    .map((m): EmergencyChatMessage | null => {
      if (!m || typeof m !== 'object') return null;
      const obj = m as Record<string, unknown>;
      const role = obj.role === 'assistant' ? 'assistant' : 'user';
      const content = typeof obj.content === 'string' ? obj.content.trim() : '';
      if (!content) return null;
      return { role, content: content.slice(0, 4000) };
    })
    .filter((m): m is EmergencyChatMessage => m !== null);

  const latestUser = [...messages].reverse().find((m) => m.role === 'user');
  if (!latestUser) {
    return jsonResponse({ ok: false, message: 'Missing user message.' }, { status: 400 });
  }

  const rawImages = Array.isArray(bodyObj.images) ? bodyObj.images : [];
  if (rawImages.length > 4) {
    return jsonResponse({ ok: false, message: 'Maximum 4 images allowed per message.' }, { status: 400 });
  }
  const validImages: string[] = [];
  for (const item of rawImages) {
    if (typeof item !== 'string' || item.length > MAX_IMAGE_CHARS || !DATA_URL_IMAGE_RX.test(item)) {
      return jsonResponse({ ok: false, message: 'Invalid attached image format or size.' }, { status: 400 });
    }
    validImages.push(item);
  }

  const rawDocs = Array.isArray(bodyObj.documents) ? bodyObj.documents : [];
  if (rawDocs.length > 4) {
    return jsonResponse({ ok: false, message: 'Maximum 4 documents allowed per message.' }, { status: 400 });
  }
  const validDocs: Array<{ name: string; text: string }> = [];
  for (const doc of rawDocs) {
    if (!doc || typeof doc !== 'object') continue;
    const d = doc as Record<string, unknown>;
    const name = typeof d.name === 'string' ? d.name.trim().slice(0, 80) : 'document';
    const text = typeof d.text === 'string' ? d.text.trim().slice(0, 5500) : '';
    if (text) validDocs.push({ name, text });
  }

  const guard = checkEmergencyTopic(latestUser.content);
  if (!guard.allowed) {
    return jsonResponse({
      ok: true,
      offTopic: true,
      reply: guard.reason ?? 'Please type a message.',
      steps: [],
      escalateToAuthorities: false,
      recommendedLinks: [],
    });
  }

  const advisor = await askEmergencyAdvisor(messages, env, {
    images: validImages,
    documents: validDocs,
  });
  if (!advisor) {
    return jsonResponse(
      {
        ok: false,
        message:
          'ArchAngel is temporarily unreachable. Call Police (112) or National Cyber Crime Helpline (1930) immediately, or report at cybercrime.gov.in.',
      },
      { status: 503 },
    );
  }

  return jsonResponse({
    ...advisor,
  });
}

async function handleDeepfake(request: Request, env: Env): Promise<Response> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse({ ok: false, message: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!rawBody || typeof rawBody !== 'object') {
    return jsonResponse({ ok: false, message: 'Request body must be an object.' }, { status: 400 });
  }

  const body = rawBody as { frames?: unknown; contextNote?: unknown };
  const rawFrames = Array.isArray(body.frames) ? body.frames : [];
  if (rawFrames.length === 0 || rawFrames.length > 3) {
    return jsonResponse({ ok: false, message: 'Provide 1 to 3 video frames or photos.' }, { status: 400 });
  }

  const frames: string[] = [];
  for (const f of rawFrames) {
    if (typeof f !== 'string' || f.length > MAX_IMAGE_CHARS || !DATA_URL_IMAGE_RX.test(f)) {
      return jsonResponse({ ok: false, message: 'Frames must be PNG, JPEG, or WebP images under 2 MB.' }, { status: 400 });
    }
    frames.push(f);
  }

  const contextNote = typeof body.contextNote === 'string' ? body.contextNote.slice(0, 400) : '';
  const result = await analyzeDeepfakeFrames(frames, contextNote, env);
  if (!result) {
    return jsonResponse(
      { ok: false, message: 'Deepfake vision check is currently unavailable.' },
      { status: 503 },
    );
  }

  return jsonResponse(result);
}

async function handleTranscribe(request: Request, env: Env): Promise<Response> {
  const openaiKey = env.OPENAI_API_KEY?.trim();
  if (!openaiKey) {
    return jsonResponse(
      {
        ok: false,
        fallback: 'web-speech',
        message: 'Live browser speech recognition is active.',
      },
      { status: 503 },
    );
  }

  let incomingForm: FormData;
  try {
    incomingForm = await request.formData();
  } catch {
    return jsonResponse({ ok: false, message: 'Expected multipart form-data with audio file.' }, { status: 400 });
  }

  const audioFile = incomingForm.get('file');
  if (!audioFile || typeof audioFile === 'string') {
    return jsonResponse({ ok: false, message: 'Missing audio file field.' }, { status: 400 });
  }

  const forwardForm = new FormData();
  forwardForm.append('file', audioFile);
  forwardForm.append('model', env.OPENAI_AUDIO_MODEL?.trim() || 'gpt-transcribe');
  forwardForm.append('language', 'en');

  try {
    const upstream = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${openaiKey}` },
      body: forwardForm,
      signal: AbortSignal.timeout(10000),
    });

    if (!upstream.ok) {
      return jsonResponse(
        {
          ok: false,
          fallback: 'web-speech',
          message: 'Upstream speech service busy. Browser speech recognition remains active.',
        },
        { status: 503 },
      );
    }

    const payload = (await upstream.json()) as { text?: string };
    return jsonResponse({
      ok: true,
      text: typeof payload.text === 'string' ? payload.text.trim() : '',
      model: env.OPENAI_AUDIO_MODEL?.trim() || 'gpt-transcribe',
    });
  } catch {
    return jsonResponse(
      {
        ok: false,
        fallback: 'web-speech',
        message: 'Speech request timed out. Browser speech recognition remains active.',
      },
      { status: 503 },
    );
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.protocol === 'http:' && !LOCAL_HOSTS.has(url.hostname)) {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    const isApi = url.pathname === '/api' || url.pathname.startsWith('/api/');
    let response: Response;

    try {
      if (url.pathname === '/api/health' && request.method === 'GET') {
        response = jsonResponse({
          ok: true,
          service: 'scamsniff-worker',
          env: env.APP_ENV ?? 'development',
          domain: env.APP_DOMAIN ?? 'scamsniff.uncoalesced.com',
          providers: getProviderReadiness(env),
        });
      } else if (url.pathname === '/api/providers' && request.method === 'GET') {
        response = jsonResponse({
          ok: true,
          providers: getProviderReadiness(env),
        });
      } else if (url.pathname === '/api/analyze' && request.method === 'POST') {
        response = await handleAnalyze(request, env);
      } else if (url.pathname === '/api/emergency' && request.method === 'POST') {
        response = await handleEmergency(request, env);
      } else if (url.pathname === '/api/deepfake' && request.method === 'POST') {
        response = await handleDeepfake(request, env);
      } else if (url.pathname === '/api/transcribe' && request.method === 'POST') {
        response = await handleTranscribe(request, env);
      } else if (isApi) {
        response = jsonResponse({ ok: false, message: 'Not found.' }, { status: 404 });
      } else if (env.ASSETS) {
        response = await env.ASSETS.fetch(request);
      } else {
        response = jsonResponse({ ok: false, message: 'Not found.' }, { status: 404 });
      }
    } catch (err) {
      console.error('unhandled scamsniff worker error', err);
      response = jsonResponse({ ok: false, message: 'Internal edge error.' }, { status: 500 });
    }

    return withSecurityHeaders(response);
  },
};
