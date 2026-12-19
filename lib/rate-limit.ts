import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

import { errorMeta, logError } from '@/lib/log-error';

type Duration =
  `${number} ${'ms' | 's' | 'm' | 'h' | 'd'}` | `${number}${'ms' | 's' | 'm' | 'h' | 'd'}`;

const env = process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? 'development';

function windowToMs(window: Duration): number {
  const match = window.match(/^(\d+)\s*(ms|s|m|h|d)$/);
  if (!match) return 60_000;

  const amount = Number(match[1]);
  switch (match[2]) {
    case 'ms':
      return amount;
    case 's':
      return amount * 1000;
    case 'm':
      return amount * 60_000;
    case 'h':
      return amount * 3_600_000;
    default:
      return amount * 86_400_000;
  }
}

// Connect to Upstash only when configured. If Redis is unavailable or throws,
// fall back to an in-process limiter so auth/order flows never hard-fail on a
// missing or misconfigured rate-limit backend.
const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

let redis: Redis | null = null;
if (redisUrl && redisToken) {
  try {
    redis = new Redis({ url: redisUrl, token: redisToken });
  } catch (error) {
    logError(
      'rate-limit',
      'Redis initialization failed; using in-memory rate limiting',
      errorMeta(error)
    );
    redis = null;
  }
}

// E2E servers run several login-heavy Playwright specs plus retries from one
// IP/account, so they may raise these limits explicitly via env. Production
// defaults stay 5/10m (email), 10/10m (IP), and 5/15m (per user), and Vercel
// production ignores the E2E overrides entirely.
function readPositiveIntEnv(name: string, fallback: number): number {
  if (process.env.VERCEL_ENV === 'production') return fallback;
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
  pending?: Promise<unknown>;
}

class RateLimiter {
  private readonly requests: number;
  private readonly windowMs: number;
  private readonly prefix: string;
  private readonly limiter: Ratelimit | null;
  private readonly memoryHits = new Map<string, number[]>();

  constructor(requests: number, window: Duration, prefix: string) {
    this.requests = requests;
    this.windowMs = windowToMs(window);
    this.prefix = prefix;
    this.limiter = redis
      ? new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(requests, window),
          prefix: `${env}:${prefix}`,
        })
      : null;
  }

  async limit(identifier: string): Promise<RateLimitResult> {
    if (this.limiter) {
      try {
        return await this.limiter.limit(identifier);
      } catch (error) {
        logError(
          'rate-limit',
          'Redis rate limiter unavailable; using in-memory fallback',
          errorMeta(error, { limiter: this.prefix })
        );
      }
    }
    return this.memoryLimit(identifier);
  }

  private memoryLimit(identifier: string): RateLimitResult {
    const now = Date.now();
    const key = `${this.prefix}:${identifier}`;
    const recentHits = (this.memoryHits.get(key) ?? []).filter(
      (timestamp) => now - timestamp < this.windowMs
    );

    // Trim expired entries instead of clearing everything, so one noisy prefix
    // doesn't reset the counters of every other caller.
    if (this.memoryHits.size > 10_000) {
      for (const [mapKey, hits] of this.memoryHits) {
        if (hits.every((timestamp) => now - timestamp >= this.windowMs)) {
          this.memoryHits.delete(mapKey);
        }
      }
    }

    const success = recentHits.length < this.requests;
    if (success) {
      recentHits.push(now);
      this.memoryHits.set(key, recentHits);
    }

    return {
      success,
      limit: this.requests,
      remaining: Math.max(0, this.requests - recentHits.length),
      reset: recentHits.length > 0 ? recentHits[0] + this.windowMs : now + this.windowMs,
    };
  }
}

export const authRateLimit = new RateLimiter(
  readPositiveIntEnv('E2E_AUTH_RATE_LIMIT_MAX', 5),
  '10 m',
  'ratelimit:auth'
);
export const authIpRateLimit = new RateLimiter(
  readPositiveIntEnv('E2E_AUTH_IP_RATE_LIMIT_MAX', 10),
  '10 m',
  'ratelimit:auth-ip'
);
export const passwordResetRateLimit = new RateLimiter(3, '60 m', 'ratelimit:password-reset');
export const demoMutationRateLimit = new RateLimiter(60, '10 m', 'ratelimit:demo-mutation');
export const loginUserRateLimitMax = readPositiveIntEnv('E2E_LOGIN_USER_RATE_LIMIT_MAX', 5);

// Per-user limiters must be shared across requests: in the in-memory fallback
// each RateLimiter owns its hit map, so constructing a new instance per request
// would reset the lockout counter on every login attempt. Cache them in a
// bounded module-level map instead.
const MAX_CACHED_USER_LIMITERS = 5_000;
const userRateLimiters = new Map<string, RateLimiter>();

export function createUserRateLimiter(userId: string, requests = 10, window: Duration) {
  const key = `${userId}:${requests}:${window}`;
  const cached = userRateLimiters.get(key);
  if (cached) {
    // Refresh recency so the bounded eviction behaves LRU.
    userRateLimiters.delete(key);
    userRateLimiters.set(key, cached);
    return cached;
  }

  const limiter = new RateLimiter(requests, window, `ratelimit:user:${key}`);
  if (userRateLimiters.size >= MAX_CACHED_USER_LIMITERS) {
    const oldestKey = userRateLimiters.keys().next().value;
    if (oldestKey !== undefined) userRateLimiters.delete(oldestKey);
  }
  userRateLimiters.set(key, limiter);
  return limiter;
}
