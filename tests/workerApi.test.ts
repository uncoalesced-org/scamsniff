// Engineered by uncoalesced
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from '../worker/index';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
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

describe('ScamSniff Worker API routes', () => {
  it('allows display-capture, camera, and picture-in-picture in Permissions-Policy', async () => {
    const req = new Request('https://scamsniff.uncoalesced.com/api/health');
    const res = await worker.fetch(req, {});
    const policy = res.headers.get('Permissions-Policy') ?? '';
    expect(policy).toContain('display-capture=(self)');
    expect(policy).toContain('camera=(self)');
    expect(policy).toContain('picture-in-picture=(self)');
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
      OPENAI_API_KEY: 'sk-openai-secret',
      NVIDIA_API_KEY: 'nvapi-nim-secret',
      NVIDIA_VISION_MODEL: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    });

    expect(res.status).toBe(200);
    expect(calledUrls).toHaveLength(1);
    expect(calledUrls[0].url).toContain('integrate.api.nvidia.com');
    expect(calledUrls[0].model).toBe('nvidia/nemotron-3.5-super-vl-120b-a12b');

    const raw = await res.text();
    expect(raw).not.toContain('sk-openai-secret');
    expect(raw).not.toContain('nvapi-nim-secret');

    const data = JSON.parse(raw);
    expect(data.ok).toBe(true);
    expect(data.riskLevel).toBe('danger');
    expect(data.providerUsed).toBe('nvidia-nim');
    expect(data.fallbackUsed).toBe(false);
  });

  it('falls back cleanly from OpenAI 429 to NVIDIA NIM flagship on text analysis', async () => {
    const modelsTried: string[] = [];
    globalThis.fetch = vi.fn(async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { model?: string };
      modelsTried.push(body.model ?? '');
      if (body.model === 'gpt-6-luna') {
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
      OPENAI_API_KEY: 'sk-openai-secret',
      OPENAI_TEXT_MODEL: 'gpt-6-luna',
      NVIDIA_API_KEY: 'nvapi-nim-secret',
      NVIDIA_TEXT_MODEL: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    });

    expect(res.status).toBe(200);
    expect(modelsTried).toEqual(['gpt-6-luna', 'nvidia/nemotron-3.5-super-vl-120b-a12b']);
    const data = await res.json();
    expect(data.providerUsed).toBe('nvidia-nim');
    expect(data.fallbackUsed).toBe(true);
  });

  it('returns 503 cleanly if all upstream providers fail', async () => {
    globalThis.fetch = vi.fn(async () => new Response('upstream error', { status: 503 })) as typeof fetch;

    const req = new Request('https://scamsniff.uncoalesced.com/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'message', text: 'Send OTP now.' }),
    });

    const res = await worker.fetch(req, {
      OPENAI_API_KEY: 'sk-openai-secret',
      NVIDIA_API_KEY: 'nvapi-nim-secret',
    });

    expect(res.status).toBe(503);
    const data = await res.json();
    expect(data.ok).toBe(false);
    expect(data.error).toBe('all_providers_unavailable');
  });

  it('returns 503 with web-speech fallback on /api/transcribe when key unset or OpenAI fails', async () => {
    const noKeyReq = new Request('https://scamsniff.uncoalesced.com/api/transcribe', {
      method: 'POST',
    });
    const noKeyRes = await worker.fetch(noKeyReq, {});
    expect(noKeyRes.status).toBe(503);
    const noKeyData = await noKeyRes.json();
    expect(noKeyData.fallback).toBe('web-speech');
  });
});
