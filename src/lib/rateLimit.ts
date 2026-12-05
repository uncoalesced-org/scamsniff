// Engineered by uncoalesced
const STORAGE_KEY = 'scamsniff_rl_v1';
const MAX_REQUESTS = 10;
const WINDOW_MS = 60_000;

export interface RateLimitStatus {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

function readTimestamps(now: number): number[] {
  if (typeof window === 'undefined' || !window.sessionStorage) return [];
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t): t is number => typeof t === 'number' && Number.isFinite(t) && now - t < WINDOW_MS,
    );
  } catch {
    return [];
  }
}

function writeTimestamps(stamps: number[]): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stamps));
  } catch {
    // Ignore storage quota issues.
  }
}

export function checkClientRateLimit(now = Date.now()): RateLimitStatus {
  const recent = readTimestamps(now);
  if (recent.length >= MAX_REQUESTS) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  return {
    allowed: true,
    remaining: MAX_REQUESTS - recent.length,
    retryAfterSeconds: 0,
  };
}

export function recordClientRequest(now = Date.now()): RateLimitStatus {
  const recent = readTimestamps(now);
  recent.push(now);
  writeTimestamps(recent);
  const remaining = Math.max(0, MAX_REQUESTS - recent.length);
  return {
    allowed: true,
    remaining,
    retryAfterSeconds: 0,
  };
}
