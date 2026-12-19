import type { NextRequest } from 'next/server';

import { revalidateTag } from 'next/cache';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';

import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { authorizeMutation, parseJsonRequest, routeError } from '@/lib/api-route';
import { deductInventoryForOrder } from '@/lib/inventory-management';
import { errorMeta, logError } from '@/lib/log-error';
import { InvalidMoneyError } from '@/lib/money';
import { normalizePhoneNumber } from '@/lib/phone';
import { MAX_INT4 } from '@/lib/validation';
import { DuplicateCustomerPhoneError } from '@/modules/customers/customers';
import { newCustomerSchema } from '@/modules/customers/validation';
import {
  createIntakeOrder,
  CustomerNotFoundError,
  CustomerPhoneRequiredError,
} from '@/modules/orders/actions/intake';
import { DELIVERY_FEE_PATTERN } from '@/modules/orders/delivery-fee';
import { InvalidOrderProductError } from '@/modules/orders/pricing';
import { ORDER_SOURCE, ORDER_TYPE, PAYMENT_METHOD, PAYMENT_STATUS } from '@/modules/orders/types';
import { requiresPhone } from '@/modules/orders/validation';

export const intakeOrderSchema = z
  .object({
    customerId: z.uuid('Invalid customer ID').optional().nullable(),
    customer: newCustomerSchema.optional().nullable(),
    items: z
      .array(
        z.object({
          productId: z.number().int().positive().max(MAX_INT4),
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
    const needsPhone = requiresPhone(value.source, value.orderType);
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
  const t = await getTranslations('Features.orders.errors');
  try {
    const auth = await authorizeMutation(request, { role: 'operational' });
    if (!auth.ok) return auth.response;

    const parsed = await parseJsonRequest(request, intakeOrderSchema);
    if (!parsed.ok) return parsed.response;

    const order = await createIntakeOrder({ ...parsed.data, takenById: auth.user.id });
    // The orders board reads from the tagged `unstable_cache`; expire it
    // immediately so a newly taken order shows up when staff navigate back.
    revalidateTag('orders', { expire: 0 });

    try {
      const { shortfalls } = await deductInventoryForOrder(order.id);
      if (shortfalls.length > 0) {
        logError('orders', 'Order transcribed with insufficient inventory', {
          orderId: order.id,
          shortfallCount: shortfalls.length,
        });
      }
    } catch (error) {
      logError(
        'orders',
        'Inventory deduction failed for transcribed order',
        errorMeta(error, { orderId: order.id })
      );
    }

    return apiSuccess(order, { status: 201 });
  } catch (error) {
    return routeError(error, {
      scope: 'orders',
      logMessage: 'Order intake failed',
      fallbackMessage: 'Failed to create order',
      map: (err) => {
        if (err instanceof DuplicateCustomerPhoneError) {
          return apiError(
            ERROR_CODES.VALIDATION_ERROR,
            'Phone number already belongs to an existing customer',
            {
              status: 400,
              details: { existingCustomerId: err.existing.id, customer: err.existing },
            }
          );
        }
        if (err instanceof CustomerPhoneRequiredError || err instanceof CustomerNotFoundError) {
          return apiError(ERROR_CODES.VALIDATION_ERROR, err.message, { status: 400 });
        }
        if (err instanceof InvalidOrderProductError) {
          return apiError(ERROR_CODES.VALIDATION_ERROR, err.message, { status: 400 });
        }
        if (err instanceof InvalidMoneyError) {
          return apiError(ERROR_CODES.VALIDATION_ERROR, t('invalidOrderAmount'), { status: 400 });
        }
        return null;
      },
    });
  }
}
