import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('rate-limit in-memory fallback', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
    vi.stubEnv('E2E_AUTH_RATE_LIMIT_MAX', '');
    vi.stubEnv('E2E_AUTH_IP_RATE_LIMIT_MAX', '');
    vi.stubEnv('E2E_LOGIN_USER_RATE_LIMIT_MAX', '');
    vi.stubEnv('VERCEL_ENV', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('allows requests up to the limit then blocks the identifier', async () => {
    const { createUserRateLimiter } = await import('@/lib/rate-limit');
    const limiter = createUserRateLimiter('user-1', 2, '1 m');

    expect((await limiter.limit('user-1')).success).toBe(true);
    expect((await limiter.limit('user-1')).success).toBe(true);
    expect((await limiter.limit('user-1')).success).toBe(false);
  });

  it('keeps separate counters for separate identifiers', async () => {
    const { createUserRateLimiter } = await import('@/lib/rate-limit');
    const limiter = createUserRateLimiter('user-2', 1, '1 m');

    expect((await limiter.limit('ip-a')).success).toBe(true);
    expect((await limiter.limit('ip-a')).success).toBe(false);
    expect((await limiter.limit('ip-b')).success).toBe(true);
  });

  it('shares state when a per-user limiter is requested repeatedly (memory fallback)', async () => {
    const { createUserRateLimiter } = await import('@/lib/rate-limit');

    expect((await createUserRateLimiter('user-3', 2, '15 m').limit('user-3')).success).toBe(true);
    expect((await createUserRateLimiter('user-3', 2, '15 m').limit('user-3')).success).toBe(true);
    expect((await createUserRateLimiter('user-3', 2, '15 m').limit('user-3')).success).toBe(false);
  });

  it('returns the cached limiter instance for the same user/configuration', async () => {
    const { createUserRateLimiter } = await import('@/lib/rate-limit');

    expect(createUserRateLimiter('user-4', 2, '15 m')).toBe(
      createUserRateLimiter('user-4', 2, '15 m')
    );
  });

  it('logs redis initialization failures safely and falls back to memory', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://example.upstash.io');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'token');
    vi.resetModules();
    vi.doMock('@upstash/redis', () => ({
      Redis: class {
        constructor() {
          throw new TypeError('redis init failed secret');
        }
      },
    }));
    vi.doMock('@upstash/ratelimit', () => ({ Ratelimit: class {} }));
    try {
      const { createUserRateLimiter } = await import('@/lib/rate-limit');
      expect((await createUserRateLimiter('user-5', 1, '1 m').limit('user-5')).success).toBe(true);
      expect(errorSpy).toHaveBeenCalledWith(
        '[rate-limit] Redis initialization failed; using in-memory rate limiting',
        { errorName: 'TypeError' }
      );
      expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('secret');
    } finally {
      vi.doUnmock('@upstash/redis');
      vi.doUnmock('@upstash/ratelimit');
      errorSpy.mockRestore();
    }
  });

  it('keeps production auth rate-limit defaults when E2E overrides are unset', async () => {
    vi.resetModules();
    const { authRateLimit, authIpRateLimit, loginUserRateLimitMax } =
      await import('@/lib/rate-limit');

    expect((await authRateLimit.limit('default-email')).limit).toBe(5);
    expect((await authIpRateLimit.limit('default-ip')).limit).toBe(10);
    expect(loginUserRateLimitMax).toBe(5);
  });

  it('applies positive E2E auth overrides outside Vercel production', async () => {
    vi.resetModules();
    vi.stubEnv('E2E_AUTH_RATE_LIMIT_MAX', '2');
    vi.stubEnv('E2E_AUTH_IP_RATE_LIMIT_MAX', '3');
    vi.stubEnv('E2E_LOGIN_USER_RATE_LIMIT_MAX', '4');
    const { authRateLimit, authIpRateLimit, loginUserRateLimitMax } =
      await import('@/lib/rate-limit');

    expect((await authRateLimit.limit('override-email')).limit).toBe(2);
    expect((await authIpRateLimit.limit('override-ip')).limit).toBe(3);
    expect(loginUserRateLimitMax).toBe(4);
  });

  it('ignores invalid E2E auth overrides', async () => {
    vi.resetModules();
    vi.stubEnv('E2E_AUTH_RATE_LIMIT_MAX', '0');
    vi.stubEnv('E2E_AUTH_IP_RATE_LIMIT_MAX', 'not-a-number');
    vi.stubEnv('E2E_LOGIN_USER_RATE_LIMIT_MAX', '1.5');
    const { authRateLimit, authIpRateLimit, loginUserRateLimitMax } =
      await import('@/lib/rate-limit');

    expect((await authRateLimit.limit('invalid-email')).limit).toBe(5);
    expect((await authIpRateLimit.limit('invalid-ip')).limit).toBe(10);
    expect(loginUserRateLimitMax).toBe(5);
  });

  it('ignores E2E auth overrides in Vercel production', async () => {
    vi.resetModules();
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('E2E_AUTH_RATE_LIMIT_MAX', '1000');
    vi.stubEnv('E2E_AUTH_IP_RATE_LIMIT_MAX', '1000');
    vi.stubEnv('E2E_LOGIN_USER_RATE_LIMIT_MAX', '1000');
    const { authRateLimit, authIpRateLimit, loginUserRateLimitMax } =
      await import('@/lib/rate-limit');

    expect((await authRateLimit.limit('prod-email')).limit).toBe(5);
    expect((await authIpRateLimit.limit('prod-ip')).limit).toBe(10);
    expect(loginUserRateLimitMax).toBe(5);
  });
});
