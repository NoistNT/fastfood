import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { authorizeMutation, authorizeRole, parseJsonRequest, routeError } from '@/lib/api-route';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { getInventoryItems } from '@/modules/dashboard/inventory-queries';
import { adjustStock } from '@/lib/inventory-management';
import { MANUAL_INVENTORY_MOVEMENT_TYPES } from '@/lib/inventory-movements';
import { MAX_INVENTORY_ADJUSTMENT } from '@/lib/validation';

const adjustInventorySchema = z.object({
  inventoryId: z.uuid('Invalid inventory ID'),
  quantity: z
    .number()
    .int()
    .min(-MAX_INVENTORY_ADJUSTMENT)
    .max(MAX_INVENTORY_ADJUSTMENT)
    .refine((value) => value !== 0, 'Quantity must not be zero'),
  type: z.enum(MANUAL_INVENTORY_MOVEMENT_TYPES, { error: 'Invalid movement type' }),
  reason: z.string().trim().max(200).optional(),
});

export async function GET() {
  try {
    const auth = await authorizeRole('operational');
    if (!auth.ok) return auth.response;

    const inventoryItems = await getInventoryItems();
    return apiSuccess(inventoryItems);
  } catch (error) {
    return routeError(error, {
      scope: 'inventory',
      logMessage: 'Inventory retrieval failed',
      fallbackMessage: 'Failed to retrieve inventory',
      mapZod: false,
    });
  }
}

export async function POST(request: NextRequest) {
  let inventoryId: string | undefined;
  try {
    const auth = await authorizeMutation(request, { role: 'operational' });
    if (!auth.ok) return auth.response;

    const parsed = await parseJsonRequest(request, adjustInventorySchema);
    if (!parsed.ok) return parsed.response;
    const input = parsed.data;
    inventoryId = input.inventoryId;
    const reason = input.reason && input.reason.length > 0 ? input.reason : `Manual ${input.type}`;

    const result = await adjustStock({
      inventoryId: input.inventoryId,
      delta: input.quantity,
      type: input.type,
      reason,
      actorId: auth.user.id,
    });
    if (!result) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Inventory item not found', { status: 404 });
    }

    return apiSuccess(result);
  } catch (error) {
    return routeError(error, {
      scope: 'inventory',
      logMessage: 'Inventory adjustment failed',
      meta: { inventoryId },
      fallbackMessage: 'Failed to adjust inventory',
    });
  }
}
