import { apiSuccess } from '@/lib/api-response';
import { authorizeRole, routeError } from '@/lib/api-route';
import { getDashboardSummary } from '@/modules/dashboard/summary-queries';

export async function GET() {
  try {
    // Operational snapshot for the dashboard home; admin-only revenue and
    // analytics live behind /api/dashboard/charts (Reports).
    const auth = await authorizeRole('operational');
    if (!auth.ok) return auth.response;

    const summary = await getDashboardSummary();
    return apiSuccess(summary);
  } catch (error) {
    return routeError(error, {
      scope: 'dashboard',
      logMessage: 'Dashboard summary query failed',
      fallbackMessage: 'Failed to fetch dashboard data',
      mapZod: false,
    });
  }
}
