import type { NextRequest } from 'next/server';

import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { parseSchema, readJsonBody, routeError } from '@/lib/api-route';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { consumeResetToken, resetPasswordSchema } from '@/lib/auth/reset-tokens';

export async function POST(request: NextRequest) {
  try {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;

    const raw = await readJsonBody(request);
    if (!raw.ok) return raw.response;
    const parsed = parseSchema(resetPasswordSchema, raw.body);
    if (!parsed.ok) return parsed.response;
    const { token, password } = parsed.data;

    const result = await consumeResetToken(token, password);
    if (!result.ok) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Invalid or expired token', { status: 400 });
    }

    return apiSuccess({
      message: 'Password has been reset successfully.',
    });
  } catch (error) {
    return routeError(error, {
      scope: 'auth',
      logMessage: 'Password reset failed',
      fallbackMessage: 'Internal server error',
    });
  }
}
