import { ApiError } from '@/modules/core/lib/api-client';

export type AuthErrorKind =
  'invalidCredentials' | 'rateLimited' | 'network' | 'validation' | 'generic';

/** Maps transport/API failures to localized auth feedback categories. */
export function classifyAuthError(error: unknown): AuthErrorKind {
  if (!(error instanceof ApiError)) return 'generic';
  if (error.code === 'RATE_LIMIT_EXCEEDED' || error.status === 429) return 'rateLimited';
  if (error.code === 'NETWORK_ERROR') return 'network';
  if (error.code === 'UNAUTHORIZED') return 'invalidCredentials';
  if (error.code === 'VALIDATION_ERROR') return 'validation';
  return 'generic';
}
