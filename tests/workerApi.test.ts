// Engineered by uncoalesced
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from '../worker/index';
import { resetEdgeRateLimitsForTest } from '../worker/rateLimit';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  resetEdgeRateLimitsForTest();
  vi.restoreAllMocks();
});

const SAMPLE_AI_JSON = JSON.stringify({
  riskLevel: 'danger',
  riskScore: 94,
  scamCategory: 'digital_arrest',
  headline: 'SCAM ALERT: Fake CBI Digital Arrest Screen',
  plainSummary: 'Indian police and CBI never conduct digital arrests on video calls or ask for money.',
  signals: [
    {
      tactic: 'authority_impersonation',
      label: 'Fake Authority',
      quote: 'CBI Officer Sharma',
      explanation: 'Real officers never send warrants on WhatsApp.',
      severity: 'high',
    },
  ],
  whatToSayNow: 'Real police do not arrest on video calls. I am hanging up and calling 1930.',
  safeQuestionCheck: '',
  actionChecklist: [
    'End the video call immediately.',
    'Tell a family member right now.',
    'Report on 1930 or cybercrime.gov.in.',
  ],
});

describe('ScamSniffer Worker API routes & security controls', () => {
  it('allows display-capture, camera, and picture-in-picture in Permissions-Policy', async () => {
    const req = new Request('https://scamsniff.uncoalesced.com/api/health');
    const res = await worker.fetch(req, {});
    const policy = res.headers.get('Permissions-Policy') ?? '';
    expect(policy).toContain('display-capture=(self)');
    expect(policy).toContain('camera=(self)');
    expect(policy).toContain('picture-in-picture=(self)');
  });

  it('blocks cross-origin POST requests with 403', async () => {
    const req = new Request('https://scamsniff.uncoalesced.com/api/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil-attacker.example',
      },
      body: JSON.stringify({ mode: 'message', text: 'Test' }),
    });
    const res = await worker.fetch(req, { NVIDIA_API_KEY: 'nvapi-nim-secret' });
    expect(res.status).toBe(403);
  });

  it('rejects oversized POST /api/analyze requests with 413 before parsing JSON', async () => {
    const req = new Request('https://scamsniff.uncoalesced.com/api/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': '7000000',
      },
      body: '{}',
    });
    const res = await worker.fetch(req, { NVIDIA_API_KEY: 'nvapi-nim-secret' });
    expect(res.status).toBe(413);
  });

  it('rejects empty or invalid POST /api/analyze payloads with 400', async () => {
    const emptyReq = new Request('https://scamsniff.uncoalesced.com/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'message', text: '   ' }),
    });
    const emptyRes = await worker.fetch(emptyReq, {});
    expect(emptyRes.status).toBe(400);

    const badImageReq = new Request('https://scamsniff.uncoalesced.com/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'message', text: '', imageDataUrl: 'https://evil.example/a.png' }),
    });
    const badImageRes = await worker.fetch(badImageReq, {});
    expect(badImageRes.status).toBe(400);
  });

  it('routes screenshot vision checks to NVIDIA NIM Nemotron 3.5 VL first', async () => {
    const calledUrls: Array<{ url: string; model: string }> = [];
    globalThis.fetch = vi.fn(async (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      const body = JSON.parse(String(init?.body ?? '{}')) as { model?: string };
      calledUrls.push({ url, model: body.model ?? '' });
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '```json\n' + SAMPLE_AI_JSON + '\n```' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    const req = new Request('https://scamsniff.uncoalesced.com/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'message',
        text: '',
        imageDataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==',
      }),
    });

    const res = await worker.fetch(req, {
      NVIDIA_API_KEY: 'nvapi-nim-secret',
      NVIDIA_VISION_MODEL: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    });

    expect(res.status).toBe(200);
    expect(calledUrls).toHaveLength(1);
    expect(calledUrls[0].url).toContain('integrate.api.nvidia.com');
    expect(calledUrls[0].model).toBe('nvidia/nemotron-3.5-super-vl-120b-a12b');

    const raw = await res.text();
    expect(raw).not.toContain('nvapi-nim-secret');

    const data = JSON.parse(raw);
    expect(data.ok).toBe(true);
    expect(data.riskLevel).toBe('danger');
    expect(data.providerUsed).toBe('nvidia-nim');
    expect(data.fallbackUsed).toBe(false);
  });

  it('falls back cleanly within NVIDIA NIM from 120B to Mistral Large 4 on text 429', async () => {
    const modelsTried: string[] = [];
    globalThis.fetch = vi.fn(async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { model?: string };
      modelsTried.push(body.model ?? '');
      if (body.model === 'nvidia/nemotron-3.5-super-vl-120b-a12b') {
        return new Response(JSON.stringify({ error: { message: 'rate limit' } }), { status: 429 });
      }
      return new Response(
        JSON.stringify({ choices: [{ message: { content: SAMPLE_AI_JSON } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    const req = new Request('https://scamsniff.uncoalesced.com/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'live_call',
        text: 'CBI Officer Sharma: you are under digital arrest.',
      }),
    });

    const res = await worker.fetch(req, {
      NVIDIA_API_KEY: 'nvapi-nim-secret',
      NVIDIA_TEXT_MODEL: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
      NVIDIA_FALLBACK_MODEL: 'mistralai/mistral-large-4-1t-a52b',
    });

    expect(res.status).toBe(200);
    expect(modelsTried).toEqual([
      'nvidia/nemotron-3.5-super-vl-120b-a12b',
      'mistralai/mistral-large-4-1t-a52b',
    ]);
    const data = await res.json();
    expect(data.providerUsed).toBe('nvidia-nim');
    expect(data.fallbackUsed).toBe(true);
  });

  it('rate-limits /api/analyze at 20 requests per 60 seconds per IP', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: SAMPLE_AI_JSON } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ) as typeof fetch;

    for (let i = 0; i < 20; i++) {
      const req = new Request('https://scamsniff.uncoalesced.com/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.99' },
        body: JSON.stringify({ mode: 'message', text: 'Test message' }),
      });
      const res = await worker.fetch(req, { NVIDIA_API_KEY: 'nvapi-nim-secret' });
      expect(res.status).toBe(200);
    }

    const blocked = new Request('https://scamsniff.uncoalesced.com/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.99' },
      body: JSON.stringify({ mode: 'message', text: '21st request' }),
    });
    const blockedRes = await worker.fetch(blocked, { NVIDIA_API_KEY: 'nvapi-nim-secret' });
    expect(blockedRes.status).toBe(429);
  });

  it('returns 503 cleanly if all upstream NIM models fail', async () => {
    globalThis.fetch = vi.fn(async () => new Response('upstream error', { status: 503 })) as typeof fetch;

    const req = new Request('https://scamsniff.uncoalesced.com/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'message', text: 'Send OTP now.' }),
    });

    const res = await worker.fetch(req, { NVIDIA_API_KEY: 'nvapi-nim-secret' });

    expect(res.status).toBe(503);
    const data = await res.json();
    expect(data.ok).toBe(false);
    expect(data.error).toBe('all_providers_unavailable');
  });

  it('returns 404 on removed /api/transcribe route', async () => {
    const req = new Request('https://scamsniff.uncoalesced.com/api/transcribe', {
      method: 'POST',
    });
    const res = await worker.fetch(req, {});
    expect(res.status).toBe(404);
  });

  it('short-circuits immediately on NVIDIA NIM 401 without retrying fallback models', async () => {
    const modelsTried: string[] = [];
    globalThis.fetch = vi.fn(async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { model?: string };
      modelsTried.push(body.model ?? '');
      return new Response('unauthorized', { status: 401 });
    }) as typeof fetch;

    const req = new Request('https://scamsniff.uncoalesced.com/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'message', text: 'Send OTP immediately.' }),
    });

    const res = await worker.fetch(req, { NVIDIA_API_KEY: 'nvapi-bad-key' });
    expect(res.status).toBe(503);
    expect(modelsTried).toHaveLength(1);
  });
});
