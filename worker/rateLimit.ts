// Engineered by uncoalesced
const MAX_REQUESTS = 10;
const WINDOW_MS = 60_000;

// Ephemeral per-isolate sliding window map. Never logged or persisted.
const buckets = new Map<string, number[]>();

export interface EdgeRateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkEdgeRateLimit(clientKey: string, now = Date.now()): EdgeRateLimitResult {
  const key = clientKey || 'anonymous';
  const existing = buckets.get(key) ?? [];
  const recent = existing.filter((t) => now - t < WINDOW_MS);

  if (recent.length >= MAX_REQUESTS) {
    buckets.set(key, recent);
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(now);
  buckets.set(key, recent);

  // Keep memory bounded if many distinct visitors arrive.
  if (buckets.size > 2000) {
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
    remaining: Math.max(0, MAX_REQUESTS - recent.length),
    retryAfterSeconds: 0,
  };
}

export function resetEdgeRateLimitsForTest(): void {
  buckets.clear();
}
