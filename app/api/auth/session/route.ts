import { getSession } from '@/lib/auth/session';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { errorMessage, logError } from '@/lib/log-error';

export async function GET() {
  try {
    const user = await getSession();
    return apiSuccess({ user });
  } catch (error) {
    logError('auth', 'Session lookup failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to retrieve session', { status: 500 });
  }
}
