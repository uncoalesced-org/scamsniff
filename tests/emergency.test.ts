// Engineered by uncoalesced
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkEmergencyTopic, ENABLE_TOPIC_GUARD } from '../src/lib/emergencyGuard';
import worker from '../worker/index';
import { resetEdgeRateLimitsForTest } from '../worker/rateLimit';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  resetEdgeRateLimitsForTest();
  vi.restoreAllMocks();
});

describe('Emergency chat demo unlock & input limits', () => {
  it('allows any non-empty prompt while ENABLE_TOPIC_GUARD is false for demo', () => {
    expect(ENABLE_TOPIC_GUARD).toBe(false);
    expect(checkEmergencyTopic('Write a quick Python script to check URLs').allowed).toBe(true);
    expect(checkEmergencyTopic('Someone took over my Gmail account').allowed).toBe(true);
    expect(checkEmergencyTopic('   ').allowed).toBe(false);
  });
});

describe('POST /api/emergency & /api/deepfake endpoints', () => {
  it('accepts up to 4 images and 4 documents and returns structured recovery guidance', async () => {
    let sentPayload: Record<string, unknown> = {};
    globalThis.fetch = vi.fn(async (_input, init) => {
      sentPayload = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  reply: 'Stay calm. Recover your Google account first.',
                  steps: [
                    'Open accounts.google.com/signin/recovery right away.',
                    'Remove unknown devices under Google Security.',
                    'Turn on 2-Step Verification and check bank alerts.',
                  ],
                  escalateToAuthorities: true,
                  recommendedLinks: [
                    { label: 'Google Account Recovery', url: 'https://accounts.google.com/signin/recovery' },
                    { label: 'Untrusted Link', url: 'https://random-sketchy-site.example/help' },
                  ],
                  offTopic: false,
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    const req = new Request('https://scamsniff.uncoalesced.com/api/emergency', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.11' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'Someone took over my Gmail account!' }],
        images: ['data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='],
        documents: [{ name: 'notice.pdf', text: 'Extracted PDF text sample' }],
      }),
    });

    const res = await worker.fetch(req, { NVIDIA_API_KEY: 'nvapi-secret' });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.steps).toHaveLength(3);
    expect(data.escalateToAuthorities).toBe(true);
    expect(data.recommendedLinks.some((l: { url: string }) => l.url.includes('accounts.google.com'))).toBe(true);
    expect(data.recommendedLinks.some((l: { url: string }) => l.url.includes('cybercrime.gov.in'))).toBe(true);
    expect(data.recommendedLinks.some((l: { url: string }) => l.url.includes('random-sketchy-site'))).toBe(false);

    // Ensure multimodal image + document text reached upstream
    const msgs = sentPayload.messages as Array<{ role: string; content: unknown }>;
    expect(Array.isArray(msgs[msgs.length - 1].content)).toBe(true);
  });

  it('rejects more than 4 images on /api/emergency with 400', async () => {
    const img = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
    const req = new Request('https://scamsniff.uncoalesced.com/api/emergency', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.12' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'Check these screenshots' }],
        images: [img, img, img, img, img],
      }),
    });
    const res = await worker.fetch(req, { NVIDIA_API_KEY: 'nvapi-secret' });
    expect(res.status).toBe(400);
  });

  it('enforces strict 10 requests per 60 seconds rate limit per device IP', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  reply: 'Follow these steps.',
                  steps: ['Call 1930 immediately.'],
                  escalateToAuthorities: true,
                  recommendedLinks: [],
                  offTopic: false,
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ) as typeof fetch;

    for (let i = 0; i < 10; i++) {
      const okReq = new Request('https://scamsniff.uncoalesced.com/api/emergency', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.77' },
        body: JSON.stringify({ messages: [{ role: 'user', content: 'Help with scam check' }] }),
      });
      const res = await worker.fetch(okReq, { NVIDIA_API_KEY: 'nvapi-secret' });
      expect(res.status).toBe(200);
    }

    const blockedReq = new Request('https://scamsniff.uncoalesced.com/api/emergency', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.77' },
      body: JSON.stringify({ messages: [{ role: 'user', content: '11th request' }] }),
    });
    const blockedRes = await worker.fetch(blockedReq, { NVIDIA_API_KEY: 'nvapi-secret' });
    expect(blockedRes.status).toBe(429);
    const blockedData = await blockedRes.json();
    expect(blockedData.rateLimited).toBe(true);
    expect(blockedData.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('routes text-only ArchAngel requests to 550B Ultra and wraps plain-text replies cleanly', async () => {
    let calledModel = '';
    globalThis.fetch = vi.fn(async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { model?: string };
      calledModel = body.model ?? '';
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: 'Here is a simple Python check you asked for:\nprint("safe")',
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    const req = new Request('https://scamsniff.uncoalesced.com/api/emergency', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.88' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'Write a hello world Python script' }],
      }),
    });

    const res = await worker.fetch(req, { NVIDIA_API_KEY: 'nvapi-secret' });
    expect(res.status).toBe(200);
    expect(calledModel).toBe('nvidia/nemotron-3-ultra-550b-a55b');
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.reply).toContain('print("safe")');
  });

  it('analyzes video frames on POST /api/deepfake via NVIDIA NIM vision', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  verdict: 'likely_deepfake',
                  confidenceScore: 89,
                  headline: 'Fake CBI video backdrop and face-edge blur',
                  summary: 'Noticeable lighting mismatch and fake police banner.',
                  visualClues: ['Artificial studio lighting', 'Fake Digital Arrest overlay'],
                  livenessTests: ['Ask caller to wave hand across face'],
                  nextSteps: ['End the video call and call 1930'],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ) as typeof fetch;

    const req = new Request('https://scamsniff.uncoalesced.com/api/deepfake', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        frames: ['data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='],
        contextNote: 'Caller claims to be CBI officer',
      }),
    });

    const res = await worker.fetch(req, { NVIDIA_API_KEY: 'nvapi-secret' });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.verdict).toBe('likely_deepfake');
    expect(data.confidenceScore).toBe(89);
  });
});
