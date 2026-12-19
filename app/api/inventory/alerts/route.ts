import type { NextRequest } from 'next/server';

import { eq, desc } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/drizzle';
import { inventoryAlerts, inventory, ingredients } from '@/db/schema';
import { authorizeMutation, authorizeRole, parseJsonRequest, routeError } from '@/lib/api-route';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';

const resolveAlertSchema = z.object({ alertId: z.uuid('Invalid alert ID') });

export async function GET() {
  try {
    const auth = await authorizeRole('operational');
    if (!auth.ok) return auth.response;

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
    return routeError(error, {
      scope: 'inventory',
      logMessage: 'Alerts retrieval failed',
      fallbackMessage: 'Failed to retrieve alerts',
      mapZod: false,
    });
  }
}

export async function POST(request: NextRequest) {
  let alertId: string | undefined;
  try {
    const auth = await authorizeMutation(request, { role: 'operational' });
    if (!auth.ok) return auth.response;

    const parsed = await parseJsonRequest(request, resolveAlertSchema);
    if (!parsed.ok) return parsed.response;
    alertId = parsed.data.alertId;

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
    return routeError(error, {
      scope: 'inventory',
      logMessage: 'Alert resolution failed',
      meta: { alertId },
      fallbackMessage: 'Failed to resolve alert',
    });
  }
}
