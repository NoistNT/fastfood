import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/rate-limit', () => ({
  demoMutationRateLimit: {
    limit: vi.fn(),
  },
}));

import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { isDemoMode } from '@/lib/demo';
import { demoMutationRateLimit } from '@/lib/rate-limit';

const mockDemoLimit = vi.mocked(demoMutationRateLimit);

function requestFrom(ip: string) {
  return { headers: new Headers({ 'x-forwarded-for': ip }) };
}

describe('demo mode guardrails', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is off unless NEXT_PUBLIC_DEMO_MODE is true', () => {
    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', '');
    expect(isDemoMode()).toBe(false);
    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', 'true');
    expect(isDemoMode()).toBe(true);
  });

  it('does not touch the mutation limiter outside demo mode', async () => {
    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', '');
    const result = await checkDemoMutationLimit(requestFrom('203.0.113.10'));
    expect(result).toBeNull();
    expect(mockDemoLimit.limit).not.toHaveBeenCalled();
  });

  it('allows demo mutations within budget and blocks over it per IP', async () => {
    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', 'true');
    mockDemoLimit.limit.mockResolvedValueOnce({ success: true } as never);

    const allowed = await checkDemoMutationLimit(requestFrom('203.0.113.10'));
    expect(allowed).toBeNull();
    expect(mockDemoLimit.limit).toHaveBeenCalledWith('203.0.113.10');

    mockDemoLimit.limit.mockResolvedValueOnce({ success: false } as never);
    const blocked = await checkDemoMutationLimit(requestFrom('203.0.113.10'));
    expect(blocked?.status).toBe(429);
  });
});
