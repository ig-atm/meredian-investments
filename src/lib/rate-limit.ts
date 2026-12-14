import { NextResponse } from "next/server";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

const DEFAULT_LIMIT = 15;
const DEFAULT_WINDOW_MS = 60_000;
const CLEANUP_THRESHOLD = 500;

const globalForRateLimit = globalThis as typeof globalThis & {
  __rateLimitBuckets?: Map<string, number[]>;
};

const buckets =
  globalForRateLimit.__rateLimitBuckets ?? new Map<string, number[]>();
if (!globalForRateLimit.__rateLimitBuckets) {
  globalForRateLimit.__rateLimitBuckets = buckets;
}

export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  return "127.0.0.1";
}

function pruneExpiredBuckets(now: number, windowMs: number) {
  if (buckets.size < CLEANUP_THRESHOLD) return;
  const cutoff = now - windowMs;
  for (const [key, timestamps] of buckets.entries()) {
    const active = timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      buckets.delete(key);
    } else {
      buckets.set(key, active);
    }
  }
}

export function checkRateLimit(params: {
  key: string;
  limit?: number;
  windowMs?: number;
}): RateLimitResult {
  const limit = params.limit ?? DEFAULT_LIMIT;
  const windowMs = params.windowMs ?? DEFAULT_WINDOW_MS;
  const now = Date.now();
  const windowStart = now - windowMs;

  pruneExpiredBuckets(now, windowMs);

  const existing = buckets.get(params.key) ?? [];
  const activeTimestamps = existing.filter((ts) => ts > windowStart);

  if (activeTimestamps.length >= limit) {
    const oldestInWindow = activeTimestamps[0] ?? now;
    const resetAt = oldestInWindow + windowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((resetAt - now) / 1000)
    );
    buckets.set(params.key, activeTimestamps);

    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt,
      retryAfterSeconds,
    };
  }

  activeTimestamps.push(now);
  buckets.set(params.key, activeTimestamps);

  const oldest = activeTimestamps[0] ?? now;
  const resetAt = oldest + windowMs;

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - activeTimestamps.length),
    resetAt,
    retryAfterSeconds: 0,
  };
}

export function enforceRateLimit(
  request: Request,
  params: {
    scope: string;
    userId?: string | null;
    limit?: number;
    windowMs?: number;
  }
): NextResponse | null {
  const identifier = params.userId
    ? `user:${params.userId}`
    : `ip:${getClientIp(request)}`;

  const result = checkRateLimit({
    key: `${params.scope}:${identifier}`,
    limit: params.limit,
    windowMs: params.windowMs,
  });

  if (result.allowed) {
    return null;
  }

  return NextResponse.json(
    {
      error: "Too many requests. Please try again later.",
      retryAfterSeconds: result.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
      },
    }
  );
}
