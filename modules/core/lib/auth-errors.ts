import { ApiError } from '@/modules/core/lib/api-client';

export type AuthErrorKind =
  'invalidCredentials' | 'rateLimited' | 'network' | 'validation' | 'generic';

export type AuthErrorCopyScope = 'login' | 'forgotPassword' | 'resetPassword';
export type AuthToastScope = Exclude<AuthErrorCopyScope, 'login'>;

/** Maps transport/API failures to localized auth feedback categories. */
export function classifyAuthError(error: unknown): AuthErrorKind {
  if (!(error instanceof ApiError)) return 'generic';
  if (error.code === 'RATE_LIMIT_EXCEEDED' || error.status === 429) return 'rateLimited';
  if (error.code === 'NETWORK_ERROR') return 'network';
  if (error.code === 'UNAUTHORIZED') return 'invalidCredentials';
  if (error.code === 'VALIDATION_ERROR') return 'validation';
  return 'generic';
}

const AUTH_ERROR_MESSAGE_KEYS: Record<
  AuthErrorCopyScope,
  Record<AuthErrorKind, { titleKey?: string; descriptionKey: string }>
> = {
  login: {
    invalidCredentials: { descriptionKey: 'errors.invalidCredentials' },
    rateLimited: { descriptionKey: 'errors.rateLimited' },
    network: { descriptionKey: 'errors.network' },
    validation: { descriptionKey: 'errors.generic' },
    generic: { descriptionKey: 'errors.generic' },
  },
  forgotPassword: {
    invalidCredentials: {
      titleKey: 'toast.error.title',
      descriptionKey: 'toast.error.description',
    },
    rateLimited: { titleKey: 'toast.error.title', descriptionKey: 'toast.error.rateLimited' },
    network: { titleKey: 'toast.error.title', descriptionKey: 'toast.error.network' },
    validation: { titleKey: 'toast.error.title', descriptionKey: 'toast.error.description' },
    generic: { titleKey: 'toast.error.title', descriptionKey: 'toast.error.description' },
  },
  resetPassword: {
    invalidCredentials: {
      titleKey: 'toast.error.title',
      descriptionKey: 'toast.error.description',
    },
    rateLimited: { titleKey: 'toast.error.title', descriptionKey: 'toast.error.rateLimited' },
    network: { titleKey: 'toast.error.title', descriptionKey: 'toast.error.network' },
    validation: {
      titleKey: 'toast.invalidLink.title',
      descriptionKey: 'toast.invalidLink.description',
    },
    generic: { titleKey: 'toast.error.title', descriptionKey: 'toast.error.description' },
  },
};

function getAuthErrorCopy(
  scope: AuthErrorCopyScope,
  kind: AuthErrorKind
): { titleKey?: string; descriptionKey: string } {
  return AUTH_ERROR_MESSAGE_KEYS[scope][kind];
}

/** Login inline alert message key relative to `Features.auth.login`. */
export function getLoginErrorMessageKey(kind: AuthErrorKind): string {
  return getAuthErrorCopy('login', kind).descriptionKey;
}

/** Forgot/reset toast title/description keys relative to their auth namespace. */
export function getAuthToastKeySet(
  scope: AuthToastScope,
  kind: AuthErrorKind
): { titleKey: string; descriptionKey: string } {
  const copy = getAuthErrorCopy(scope, kind);
  return { titleKey: copy.titleKey ?? 'toast.error.title', descriptionKey: copy.descriptionKey };
}
