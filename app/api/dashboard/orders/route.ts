import type { NextRequest } from 'next/server';

import { getTranslations } from 'next-intl/server';
import { z } from 'zod';

import { apiSuccess, apiError, ERROR_CODES } from '@/lib/api-response';
import { authorizeMutation, parseJsonRequest, routeError } from '@/lib/api-route';
import { InvalidMoneyError, isValidDeliveryFee } from '@/lib/money';
import { isPaymentMethodMissingForStatus } from '@/modules/orders/helpers';
import { MAX_INT4 } from '@/lib/validation';
import { DuplicateCustomerPhoneError } from '@/modules/customers/customers';
import { newCustomerSchema } from '@/modules/customers/validation';
import {
  INTAKE_LIMITS,
  classifyIntakeCustomerSelection,
  getSavedAddressSelectionError,
  hasPhoneNumber,
  isDeliveryDestinationMissing,
  isSaveAddressSelectionInvalid,
  requiresPhone,
} from '@/modules/orders/intake-contract';
import { InvalidOrderProductError } from '@/modules/orders/pricing';
import { ORDER_SOURCE, ORDER_TYPE, PAYMENT_METHOD, PAYMENT_STATUS } from '@/modules/orders/types';
import {
  createIntakeOrder,
  CustomerNotFoundError,
  CustomerPhoneRequiredError,
  PaymentMethodRequiredError,
  SavedAddressNotFoundError,
} from '@/modules/orders/writes';

export const intakeOrderSchema = z
  .object({
    customerId: z.uuid('Invalid customer ID').optional().nullable(),
    customer: newCustomerSchema.optional().nullable(),
    items: z
      .array(
        z.object({
          productId: z.number().int().positive().max(MAX_INT4),
          quantity: z.number().int().min(INTAKE_LIMITS.minQuantity).max(INTAKE_LIMITS.maxQuantity),
        })
      )
      .min(1)
      .max(INTAKE_LIMITS.maxItems),
    orderType: z.enum([ORDER_TYPE.PICKUP, ORDER_TYPE.DELIVERY]).default(ORDER_TYPE.PICKUP),
    source: z
      .enum([ORDER_SOURCE.PHONE, ORDER_SOURCE.TEXT, ORDER_SOURCE.WALK_IN, ORDER_SOURCE.OTHER])
      .default(ORDER_SOURCE.PHONE),
    paymentMethod: z.enum([PAYMENT_METHOD.CASH, PAYMENT_METHOD.TRANSFER]).optional().nullable(),
    paymentStatus: z
      .enum([PAYMENT_STATUS.UNPAID, PAYMENT_STATUS.PAID])
      .default(PAYMENT_STATUS.UNPAID),
    savedAddressId: z.uuid('Invalid saved address ID').optional().nullable(),
    saveAddress: z.boolean().optional(),
    deliveryAddress: z.string().trim().max(INTAKE_LIMITS.longText).optional().nullable(),
    deliveryDirections: z.string().trim().max(INTAKE_LIMITS.longText).optional().nullable(),
    deliveryNotes: z.string().trim().max(INTAKE_LIMITS.longText).optional().nullable(),
    deliveryFee: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
      z
        .string()
        .trim()
        .refine(isValidDeliveryFee, 'Delivery fee must be a non-negative amount')
        .optional()
        .nullable()
    ),
    notes: z.string().trim().max(INTAKE_LIMITS.longText).optional().nullable(),
  })
  .superRefine((value, ctx) => {
    const customerSelection = classifyIntakeCustomerSelection({
      hasSelectedCustomer: Boolean(value.customerId),
      hasNewCustomer: Boolean(value.customer),
    });
    if (customerSelection === 'missing') {
      ctx.addIssue({
        code: 'custom',
        message: 'Select an existing customer or provide new customer details',
        path: ['customerId'],
      });
    }
    if (customerSelection === 'conflict') {
      ctx.addIssue({
        code: 'custom',
        message: 'Choose either an existing customer or new customer details',
        path: ['customer'],
      });
    }
    const needsPhone = requiresPhone(value.source, value.orderType);
    if (value.customer && needsPhone && !hasPhoneNumber(value.customer.phoneNumber)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Phone number is required for phone/text orders and deliveries',
        path: ['customer', 'phoneNumber'],
      });
    }
    const savedAddressError = getSavedAddressSelectionError(
      value.orderType,
      value.savedAddressId,
      value.customerId
    );
    if (savedAddressError === 'nonDelivery') {
      ctx.addIssue({
        code: 'custom',
        message: 'Saved address is only available for delivery orders',
        path: ['savedAddressId'],
      });
    }
    if (savedAddressError === 'missingCustomer') {
      ctx.addIssue({
        code: 'custom',
        message: 'Select an existing customer to use a saved address',
        path: ['savedAddressId'],
      });
    }
    if (isSaveAddressSelectionInvalid(value.orderType, value.saveAddress)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Save address is only available for delivery orders',
        path: ['saveAddress'],
      });
    }
    if (
      isDeliveryDestinationMissing(value.orderType, value.savedAddressId, value.deliveryAddress)
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Delivery address is required for delivery orders',
        path: ['deliveryAddress'],
      });
    }
    if (isPaymentMethodMissingForStatus(value.paymentStatus, value.paymentMethod)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Payment method is required when marking an order paid',
        path: ['paymentMethod'],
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

    const order = await createIntakeOrder({
      ...parsed.data,
      paymentMethod: parsed.data.paymentMethod ?? null,
      takenById: auth.user.id,
    });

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
        if (
          err instanceof CustomerPhoneRequiredError ||
          err instanceof CustomerNotFoundError ||
          err instanceof PaymentMethodRequiredError ||
          err instanceof SavedAddressNotFoundError ||
          err instanceof InvalidOrderProductError
        ) {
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
