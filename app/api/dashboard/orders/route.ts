import type { NextRequest } from 'next/server';

import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { ZodError } from 'zod';

import { apiError, apiSuccess, ERROR_CODES } from '@/lib/api-response';
import { requireOperationalRole } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { checkDemoMutationLimit } from '@/lib/demo-guard';
import { deductInventoryForOrder } from '@/lib/inventory-management';
import { normalizePhoneNumber } from '@/lib/phone';
import { DuplicateCustomerPhoneError } from '@/modules/customers/customers';
import {
  createIntakeOrder,
  CustomerNotFoundError,
  CustomerPhoneRequiredError,
} from '@/modules/orders/actions/intake';
import { DELIVERY_FEE_PATTERN } from '@/modules/orders/delivery-fee';
import { ORDER_SOURCE, ORDER_TYPE, PAYMENT_METHOD, PAYMENT_STATUS } from '@/modules/orders/types';

const newCustomerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phoneNumber: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z.string().trim().max(40).optional().nullable()
  ),
  address: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z.string().trim().max(500).optional().nullable()
  ),
  notes: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
    z.string().trim().max(500).optional().nullable()
  ),
});

export const intakeOrderSchema = z
  .object({
    customerId: z.uuid('Invalid customer ID').optional().nullable(),
    customer: newCustomerSchema.optional().nullable(),
    items: z
      .array(
        z.object({
          productId: z.number().int().positive(),
          quantity: z.number().int().min(1).max(99),
        })
      )
      .min(1)
      .max(50),
    orderType: z.enum([ORDER_TYPE.PICKUP, ORDER_TYPE.DELIVERY]).default(ORDER_TYPE.PICKUP),
    source: z
      .enum([ORDER_SOURCE.PHONE, ORDER_SOURCE.TEXT, ORDER_SOURCE.WALK_IN, ORDER_SOURCE.OTHER])
      .default(ORDER_SOURCE.PHONE),
    paymentMethod: z
      .enum([PAYMENT_METHOD.CASH, PAYMENT_METHOD.TRANSFER])
      .default(PAYMENT_METHOD.CASH),
    paymentStatus: z
      .enum([PAYMENT_STATUS.UNPAID, PAYMENT_STATUS.PAID])
      .default(PAYMENT_STATUS.UNPAID),
    deliveryAddress: z.string().trim().max(500).optional().nullable(),
    deliveryFee: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
      z
        .string()
        .trim()
        .regex(DELIVERY_FEE_PATTERN, 'Delivery fee must be a non-negative amount')
        .optional()
        .nullable()
    ),
    notes: z.string().trim().max(500).optional().nullable(),
  })
  .superRefine((value, ctx) => {
    const hasCustomer = Boolean(value.customerId) || Boolean(value.customer);
    if (!hasCustomer) {
      ctx.addIssue({
        code: 'custom',
        message: 'Select an existing customer or provide new customer details',
        path: ['customerId'],
      });
    }
    if (value.customerId && value.customer) {
      ctx.addIssue({
        code: 'custom',
        message: 'Choose either an existing customer or new customer details',
        path: ['customer'],
      });
    }
    const needsPhone =
      value.source === ORDER_SOURCE.PHONE ||
      value.source === ORDER_SOURCE.TEXT ||
      value.orderType === ORDER_TYPE.DELIVERY;
    if (value.customer && needsPhone && !normalizePhoneNumber(value.customer.phoneNumber)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Phone number is required for phone/text orders and deliveries',
        path: ['customer', 'phoneNumber'],
      });
    }
    if (value.orderType === ORDER_TYPE.DELIVERY && !value.deliveryAddress) {
      ctx.addIssue({
        code: 'custom',
        message: 'Delivery address is required for delivery orders',
        path: ['deliveryAddress'],
      });
    }
  });

/**
 * POST /api/dashboard/orders — staff-transcribed order intake (phone, text,
 * walk-in). Operational roles only; totals are computed server-side.
 */
export async function POST(request: NextRequest) {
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

    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return apiError(ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON body', { status: 400 });
    }

    const input = intakeOrderSchema.parse(payload);
    const order = await createIntakeOrder({ ...input, takenById: guard.user.id });
    // The orders board reads from the tagged `unstable_cache`; expire it
    // immediately so a newly taken order shows up when staff navigate back.
    revalidateTag('orders', { expire: 0 });

    try {
      const { shortfalls } = await deductInventoryForOrder(order.id);
      if (shortfalls.length > 0) {
        console.warn(`Order ${order.id} transcribed with insufficient inventory`);
      }
    } catch (error) {
      console.error('Failed to deduct inventory for order:', order.id, error);
    }

    return apiSuccess(order, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.issues[0].message, { status: 400 });
    }
    if (error instanceof DuplicateCustomerPhoneError) {
      return apiError(
        ERROR_CODES.VALIDATION_ERROR,
        'Phone number already belongs to an existing customer',
        {
          status: 400,
          details: { existingCustomerId: error.existing.id, customer: error.existing },
        }
      );
    }
    if (error instanceof CustomerPhoneRequiredError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.message, { status: 400 });
    }
    if (error instanceof CustomerNotFoundError) {
      return apiError(ERROR_CODES.VALIDATION_ERROR, error.message, { status: 400 });
    }
    console.error('Order intake failed with a validation or database error');
    return apiError(ERROR_CODES.INTERNAL_ERROR, 'Failed to create order', { status: 500 });
  }
}
