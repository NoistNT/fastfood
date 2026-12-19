import { requireOperationalRole } from '@/lib/auth/guards';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { getDashboardSummary } from '@/modules/dashboard/summary-queries';
import { errorMessage, logError } from '@/lib/log-error';

export async function GET() {
  try {
    // Operational snapshot for the dashboard home; admin-only revenue and
    // analytics live behind /api/dashboard/charts (Reports).
    const guard = await requireOperationalRole();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }

    const summary = await getDashboardSummary();
    return apiSuccess(summary);
  } catch (error) {
    logError('dashboard', 'Dashboard summary query failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to fetch dashboard data', { status: 500 });
  }
}
