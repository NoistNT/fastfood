import { apiSuccess } from '@/lib/api-response';
import { authorizeRole, routeError } from '@/lib/api-route';
import { parseReportPeriod } from '@/modules/dashboard/reports-period';
import { getDashboardCharts } from '@/modules/dashboard/report-queries';

export async function GET(request: Request) {
  try {
    // Admin-only analytics (Reports page). Revenue and status breakdowns are
    // never exposed to staff-only sessions.
    const auth = await authorizeRole('admin');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    // Coerce unknown values to the default so the echoed period always
    // matches the data range the read module computes.
    const period = parseReportPeriod(searchParams.get('period'));
    const payload = await getDashboardCharts(period);
    return apiSuccess(payload);
  } catch (error) {
    return routeError(error, {
      scope: 'dashboard',
      logMessage: 'Chart data query failed',
      fallbackMessage: 'Failed to fetch chart data',
      status: 503,
      mapZod: false,
    });
  }
}
