import { getSession } from '@/lib/auth/session';
import { apiSuccess } from '@/lib/api-response';
import { routeError } from '@/lib/api-route';

export async function GET() {
  try {
    const user = await getSession();
    return apiSuccess({ user });
  } catch (error) {
    return routeError(error, {
      scope: 'auth',
      logMessage: 'Session lookup failed',
      fallbackMessage: 'Failed to retrieve session',
      mapZod: false,
    });
  }
}
