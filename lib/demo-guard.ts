import { apiError, ERROR_CODES } from '@/lib/api-response';
import { isDemoMode } from '@/lib/demo';
import { demoMutationRateLimit } from '@/lib/rate-limit';
import { getClientIp } from '@/lib/request-ip';

type RequestLike = { headers: { get(name: string): string | null } };

/**
 * Public demo mutations are allowed but bounded per caller IP so a visitor
 * cannot flood/reset the shared showcase data between scheduled reseeds.
 * Returns a 429 response when the demo budget is exhausted.
 */
export async function checkDemoMutationLimit(request: RequestLike) {
  if (!isDemoMode()) return null;
  const ip = getClientIp(request);
  const { success } = await demoMutationRateLimit.limit(ip);
  if (success) return null;
  return apiError(
    ERROR_CODES.RATE_LIMIT_EXCEEDED,
    'Demo change limit reached. Please try again later.',
    { status: 429 }
  );
}

/** Server-action variant: uses the current request's headers for the IP key. */
export async function assertDemoActionLimit(): Promise<void> {
  if (!isDemoMode()) return;
  const { headers } = await import('next/headers');
  const requestHeaders = await headers();
  const { success } = await demoMutationRateLimit.limit(getClientIp({ headers: requestHeaders }));
  if (!success) {
    throw new Error('Demo change limit reached. Please try again later.');
  }
}
