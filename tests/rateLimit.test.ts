// Engineered by uncoalesced
import { beforeEach, describe, expect, it } from 'vitest';
import { checkEdgeRateLimit, resetEdgeRateLimitsForTest } from '../worker/rateLimit';

describe('Edge sliding-window rate limiter', () => {
  beforeEach(() => {
    resetEdgeRateLimitsForTest();
  });

  it('allows 10 requests in 60s and blocks the 11th until window expires', () => {
    const t0 = 1_700_000_000_000;
    for (let i = 0; i < 10; i++) {
      const r = checkEdgeRateLimit('198.51.100.1', t0 + i * 100);
      expect(r.allowed).toBe(true);
      expect(r.remaining).toBe(9 - i);
    }

    const blocked = checkEdgeRateLimit('198.51.100.1', t0 + 5_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Other client IPs stay unaffected.
    expect(checkEdgeRateLimit('198.51.100.2', t0 + 5_000).allowed).toBe(true);

    // After 60s elapses, the window opens again.
    expect(checkEdgeRateLimit('198.51.100.1', t0 + 61_000).allowed).toBe(true);
  });
});
