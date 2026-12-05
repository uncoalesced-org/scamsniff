// Engineered by uncoalesced
const DEFAULT_MAX_REQUESTS = 10;
const WINDOW_MS = 60_000;

// Stateless Free-plan per-isolate sliding window map. Never logged or persisted.
const buckets = new Map<string, number[]>();

export interface EdgeRateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkEdgeRateLimit(
  clientKey: string,
  now = Date.now(),
  maxRequests = DEFAULT_MAX_REQUESTS,
): EdgeRateLimitResult {
  const key = clientKey || 'anonymous';
  const existing = buckets.get(key) ?? [];
  const recent = existing.filter((t) => now - t < WINDOW_MS);

  if (recent.length >= maxRequests) {
    buckets.set(key, recent);
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(now);
  buckets.set(key, recent);

  if (buckets.size > 500) {
    for (const [k, stamps] of buckets.entries()) {
      const fresh = stamps.filter((t) => now - t < WINDOW_MS);
      if (fresh.length === 0) {
        buckets.delete(k);
      } else {
        buckets.set(k, fresh);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSeconds: 0,
  };
}

export function resetEdgeRateLimitsForTest(): void {
  buckets.clear();
}
