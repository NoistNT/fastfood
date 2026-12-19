import { logout } from '@/lib/auth/session';
import { apiSuccess } from '@/lib/api-response';
import { routeError } from '@/lib/api-route';

export async function POST() {
  try {
    await logout();
    return apiSuccess({});
  } catch (error) {
    return routeError(error, {
      scope: 'auth',
      logMessage: 'Logout failed',
      fallbackMessage: 'Internal server error',
      mapZod: false,
    });
  }
}
