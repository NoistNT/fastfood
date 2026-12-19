import { logout } from '@/lib/auth/session';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { errorMeta, logError } from '@/lib/log-error';

export async function POST() {
  try {
    await logout();
    return apiSuccess({});
  } catch (error) {
    logError('auth', 'Logout failed', errorMeta(error));
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Internal server error', { status: 500 });
  }
}
