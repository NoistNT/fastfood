import { logout } from '@/lib/auth/session';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { errorMessage, logError } from '@/lib/log-error';

export async function POST() {
  try {
    await logout();
    return apiSuccess({});
  } catch (error) {
    logError('auth', 'Logout failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Internal server error', { status: 500 });
  }
}
