import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('rate-limit in-memory fallback', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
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
});
