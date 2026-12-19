import type { NextRequest } from 'next/server';

import { z } from 'zod';

import { requireOperationalRole } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { getInventoryItems } from '@/modules/dashboard/inventory-queries';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { adjustStock } from '@/lib/inventory-management';
import { MANUAL_INVENTORY_MOVEMENT_TYPES } from '@/lib/inventory-movements';
import { MAX_INVENTORY_ADJUSTMENT, parseJsonBody } from '@/lib/validation';
import { errorMeta, logError } from '@/lib/log-error';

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
    const guard = await requireOperationalRole();
    if (!guard.ok) {
      return apiError(
        guard.reason === 'forbidden' ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED,
        guard.reason === 'forbidden' ? 'Forbidden' : 'Authentication required',
        { status: guard.reason === 'forbidden' ? 403 : 401 }
      );
    }

    const inventoryItems = await getInventoryItems();
    return apiSuccess(inventoryItems);
  } catch (error) {
    logError('inventory', 'Inventory retrieval failed', errorMeta(error));
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to retrieve inventory', { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  let inventoryId: string | undefined;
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
    const input = adjustInventorySchema.parse(body);
    inventoryId = input.inventoryId;
    const reason = input.reason && input.reason.length > 0 ? input.reason : `Manual ${input.type}`;

    const result = await adjustStock({
      inventoryId: input.inventoryId,
      delta: input.quantity,
      type: input.type,
      reason,
      actorId: guard.user.id,
    });
    if (!result) {
      return apiError(ERROR_CODES.NOT_FOUND, 'Inventory item not found', { status: 404 });
    }

    return apiSuccess(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    logError('inventory', 'Inventory adjustment failed', errorMeta(error, { inventoryId }));
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to adjust inventory', { status: 500 });
  }
}
