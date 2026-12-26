export interface RateLimitPolicy {
  name: string;
  windowMs: number;
  maxRequests: number;
  baseBlockMs: number;
  maxBlockMs: number;
  strikeDecayMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  strikes: number;
  blockedUntil: number;
}

interface RateLimitBucket {
  timestamps: number[];
  strikes: number;
  blockedUntil: number;
  lastViolationAt: number;
}

export const RATE_LIMIT_POLICIES = {
  // Public storefront page requests
  storefrontPage: {
    name: "storefront_page",
    windowMs: 60_000,
    maxRequests: 120,
    baseBlockMs: 30_000,
    maxBlockMs: 3_600_000, // 1 hour max
    strikeDecayMs: 1_800_000,
  },
  // Public click tracking endpoint
  publicClicks: {
    name: "public_clicks",
    windowMs: 60_000,
    maxRequests: 30,
    baseBlockMs: 30_000,
    maxBlockMs: 3_600_000, // 1 hour max
    strikeDecayMs: 3_600_000,
  },
  // Strict compounding limit for login, password reset, OTP, and TOTP attempts
  authStrict: {
    name: "auth_strict",
    windowMs: 300_000, // 5 minutes
    maxRequests: 5,
    baseBlockMs: 60_000, // 1m -> 2m -> 4m -> 8m -> ...
    maxBlockMs: 86_400_000, // 24 hours max
    strikeDecayMs: 7_200_000, // 2 hours clean before strikes reset
  },
  // Admin mutations & file uploads
  adminMutation: {
    name: "admin_mutation",
    windowMs: 60_000,
    maxRequests: 30,
    baseBlockMs: 30_000,
    maxBlockMs: 3_600_000,
    strikeDecayMs: 3_600_000,
  },
} as const satisfies Record<string, RateLimitPolicy>;

// Bounded in-memory store (works in both Edge Middleware and Node.js runtimes)
const globalForRateLimit = globalThis as typeof globalThis & {
  __otoRateLimitStore?: Map<string, RateLimitBucket>;
};

const store =
  globalForRateLimit.__otoRateLimitStore ??
  new Map<string, RateLimitBucket>();

if (!globalForRateLimit.__otoRateLimitStore) {
  globalForRateLimit.__otoRateLimitStore = store;
}

const MAX_STORE_ENTRIES = 10_000;

function pruneStoreIfNeeded(now: number) {
  if (store.size < MAX_STORE_ENTRIES) return;
  for (const [k, bucket] of store.entries()) {
    const expiredBlock = bucket.blockedUntil > 0 && now > bucket.blockedUntil + 60_000;
    const stale =
      bucket.timestamps.length === 0 &&
      now - bucket.lastViolationAt > 3_600_000;
    if (expiredBlock || stale) {
      store.delete(k);
    }
  }
  if (store.size >= MAX_STORE_ENTRIES) {
    store.clear();
  }
}

export function getClientIpFromHeaders(headers: Headers): string {
  const vercelIp = headers.get("x-vercel-forwarded-for");
  if (vercelIp) {
    return vercelIp.split(",")[0].trim();
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return "unknown";
}

export function checkCompoundingRateLimit(
  identifier: string,
  policy: RateLimitPolicy
): RateLimitResult {
  const now = Date.now();
  pruneStoreIfNeeded(now);

  const key = `${policy.name}:${identifier}`;
  const bucket: RateLimitBucket = store.get(key) ?? {
    timestamps: [],
    strikes: 0,
    blockedUntil: 0,
    lastViolationAt: 0,
  };

  // Currently under an active compounding block
  if (bucket.blockedUntil > now) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((bucket.blockedUntil - now) / 1000)
    );
    return {
      allowed: false,
      limit: policy.maxRequests,
      remaining: 0,
      retryAfterSeconds,
      strikes: bucket.strikes,
      blockedUntil: bucket.blockedUntil,
    };
  }

  // Decay strikes if enough clean time has passed since last violation
  if (
    bucket.strikes > 0 &&
    bucket.lastViolationAt > 0 &&
    now - bucket.lastViolationAt >= policy.strikeDecayMs
  ) {
    bucket.strikes = 0;
  }

  // Filter sliding window timestamps
  bucket.timestamps = bucket.timestamps.filter(
    (ts) => now - ts < policy.windowMs
  );

  if (bucket.timestamps.length >= policy.maxRequests) {
    bucket.strikes += 1;
    bucket.lastViolationAt = now;
    const blockMs = Math.min(
      policy.maxBlockMs,
      policy.baseBlockMs * Math.pow(2, bucket.strikes - 1)
    );
    bucket.blockedUntil = now + blockMs;
    store.set(key, bucket);

    return {
      allowed: false,
      limit: policy.maxRequests,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil(blockMs / 1000)),
      strikes: bucket.strikes,
      blockedUntil: bucket.blockedUntil,
    };
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);

  return {
    allowed: true,
    limit: policy.maxRequests,
    remaining: Math.max(0, policy.maxRequests - bucket.timestamps.length),
    retryAfterSeconds: 0,
    strikes: bucket.strikes,
    blockedUntil: 0,
  };
}

export function buildRateLimitHeaders(
  result: RateLimitResult
): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Strikes": String(result.strikes),
  };
  if (!result.allowed) {
    headers["Retry-After"] = String(result.retryAfterSeconds);
  }
  return headers;
}
