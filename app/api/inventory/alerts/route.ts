import type { NextRequest } from 'next/server';

import { eq, desc } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/drizzle';
import { inventoryAlerts, inventory, ingredients } from '@/db/schema';
import { requireOperationalRole } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { errorMessage, logError } from '@/lib/log-error';
import { parseJsonBody } from '@/lib/validation';

const resolveAlertSchema = z.object({ alertId: z.uuid('Invalid alert ID') });

export async function GET() {
  try {
    const guard = await requireOperationalRole();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }

    const alerts = await db
      .select({
        id: inventoryAlerts.id,
        inventoryId: inventoryAlerts.inventoryId,
        ingredientName: ingredients.name,
        type: inventoryAlerts.type,
        message: inventoryAlerts.message,
        createdAt: inventoryAlerts.createdAt,
        currentStock: inventory.quantity,
        minThreshold: inventory.minThreshold,
        unit: inventory.unit,
      })
      .from(inventoryAlerts)
      .innerJoin(inventory, eq(inventoryAlerts.inventoryId, inventory.id))
      .innerJoin(ingredients, eq(inventory.ingredientId, ingredients.id))
      .where(eq(inventoryAlerts.isResolved, false))
      .orderBy(desc(inventoryAlerts.createdAt));

    return apiSuccess(alerts);
  } catch (error) {
    logError('inventory', 'Alerts retrieval failed', { cause: errorMessage(error) });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to retrieve alerts', { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  let alertId: string | undefined;
  try {
    const demoLimited = await checkDemoMutationLimit(request);
    if (demoLimited) return demoLimited;
    const guard = await requireOperationalRole();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }
    const csrfToken = await getCSRFTokenFromRequest(request);
    if (!csrfToken || !(await verifyCSRFToken(csrfToken))) {
      return apiError(ERROR_CODES.CSRF_INVALID, 'Invalid CSRF token', { status: 403 });
    }

    const body = await parseJsonBody(request);
    if (body === null) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }
    const parsed = resolveAlertSchema.parse(body);
    alertId = parsed.alertId;

    const result = await db
      .update(inventoryAlerts)
      .set({
        isResolved: true,
        resolvedAt: new Date(),
      })
      .where(eq(inventoryAlerts.id, alertId));

    if (result.rowCount === 0) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Alert not found', { status: 404 });
    }

    return apiSuccess({ alertId, resolved: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    logError('inventory', 'Alert resolution failed', {
      alertId,
      cause: errorMessage(error),
    });
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to resolve alert', { status: 500 });
  }
}
