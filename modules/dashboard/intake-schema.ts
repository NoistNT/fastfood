import type { CustomerRecord } from '@/modules/customers/types';

import { z } from 'zod';

import { isValidDeliveryFee, isValidMoney, lineSubtotal } from '@/lib/money';
import { isPaymentMethodMissingForStatus } from '@/modules/orders/helpers';
import { isRecord } from '@/lib/type-guards';
import {
  INTAKE_LIMITS,
  classifyCustomerModeSelection,
  hasPhoneNumber,
  hasStoredCustomerPhone,
  isDeliveryDestinationMissing,
  isDeliveryOrder,
  isValidIntakeQuantity,
  requiresPhone,
  type CustomerMode,
} from '@/modules/orders/intake-contract';

/** Long-text counters appear only once the value nears its limit. */
export function shouldShowCounter(value: string | undefined, max: number): boolean {
  return (value?.length ?? 0) >= max - Math.max(20, Math.floor(max * 0.2));
}

export function getIntakeLineSubtotal(
  product: { price: string } | undefined,
  quantity: number
): string | null {
  if (!product || !isValidMoney(product.price) || !isValidIntakeQuantity(quantity)) {
    return null;
  }
  return lineSubtotal(product.price, quantity);
}

export function getFieldErrorMessage(value: unknown): string | undefined {
  if (!isRecord(value)) return undefined;
  if (typeof value.message === 'string') return value.message;
  if (isRecord(value.root) && typeof value.root.message === 'string') {
    return value.root.message;
  }
  return undefined;
}

export function getItemRowErrors(itemsError: unknown, index: number) {
  const row = Array.isArray(itemsError)
    ? itemsError[index]
    : isRecord(itemsError)
      ? itemsError[String(index)]
      : undefined;
  if (!isRecord(row)) return {};
  return {
    productError: getFieldErrorMessage(row.productId),
    quantityError: getFieldErrorMessage(row.quantity),
  };
}

export function countErrorLeaves(value: unknown): number {
  if (Array.isArray(value)) {
    return value.reduce((sum, entry) => sum + countErrorLeaves(entry), 0);
  }
  if (!isRecord(value)) return 0;
  if (typeof value.message === 'string' && value.message.length > 0) return 1;
  let count = 0;
  for (const [key, child] of Object.entries(value)) {
    if (key === 'ref' || key === 'types') continue;
    count += countErrorLeaves(child);
  }
  return count;
}

type IntakeSchemaMessageKey =
  | 'itemsRequired'
  | 'itemsTooMany'
  | 'customerRequired'
  | 'customerNameRequired'
  | 'phoneRequired'
  | 'itemPlaceholder'
  | 'quantityInvalid'
  | 'addressRequired'
  | 'deliveryFeeInvalid'
  | 'paymentMethodRequired'
  | 'fieldTooLong';

type IntakeTranslator = (
  key: IntakeSchemaMessageKey,
  values?: Record<string, string | number>
) => string;

interface CreateIntakeSchemaOptions {
  customerMode: CustomerMode;
  selectedCustomer: CustomerRecord | null;
}

export function createIntakeSchema(
  t: IntakeTranslator,
  { customerMode, selectedCustomer }: CreateIntakeSchemaOptions
) {
  return z
    .object({
      personName: z
        .string()
        .trim()
        .max(INTAKE_LIMITS.customerName, t('fieldTooLong', { max: INTAKE_LIMITS.customerName }))
        .optional(),
      personPhone: z
        .string()
        .trim()
        .max(INTAKE_LIMITS.customerPhone, t('fieldTooLong', { max: INTAKE_LIMITS.customerPhone }))
        .optional(),
      personAddress: z
        .string()
        .trim()
        .max(INTAKE_LIMITS.longText, t('fieldTooLong', { max: INTAKE_LIMITS.longText }))
        .optional(),
      personDirections: z
        .string()
        .trim()
        .max(INTAKE_LIMITS.longText, t('fieldTooLong', { max: INTAKE_LIMITS.longText }))
        .optional(),
      items: z
        .array(
          z.object({
            productId: z.number().int().min(0),
            quantity: z.number().refine(isValidIntakeQuantity, t('quantityInvalid')),
          })
        )
        .min(1, t('itemsRequired'))
        .max(INTAKE_LIMITS.maxItems, t('itemsTooMany', { max: INTAKE_LIMITS.maxItems })),
      orderType: z.enum(['pickup', 'delivery']),
      source: z.enum(['phone', 'text', 'walk_in', 'other']),
      paymentMethod: z.enum(['cash', 'transfer']).nullable().optional(),
      paymentStatus: z.enum(['unpaid', 'paid']),
      savedAddressId: z
        .string()
        .trim()
        .max(INTAKE_LIMITS.longText, t('fieldTooLong', { max: INTAKE_LIMITS.longText }))
        .optional(),
      saveAddress: z.boolean().optional(),
      deliveryAddress: z
        .string()
        .trim()
        .max(INTAKE_LIMITS.longText, t('fieldTooLong', { max: INTAKE_LIMITS.longText }))
        .optional(),
      deliveryDirections: z
        .string()
        .trim()
        .max(INTAKE_LIMITS.longText, t('fieldTooLong', { max: INTAKE_LIMITS.longText }))
        .optional(),
      deliveryFee: z.string().trim().optional(),
      deliveryNotes: z
        .string()
        .trim()
        .max(INTAKE_LIMITS.longText, t('fieldTooLong', { max: INTAKE_LIMITS.longText }))
        .optional(),
      notes: z
        .string()
        .trim()
        .max(INTAKE_LIMITS.longText, t('fieldTooLong', { max: INTAKE_LIMITS.longText }))
        .optional(),
    })
    .superRefine((value, ctx) => {
      const needsPhone = requiresPhone(value.source, value.orderType);
      const customerSelection = classifyCustomerModeSelection(
        customerMode,
        Boolean(selectedCustomer)
      );

      if (customerSelection === 'missing') {
        ctx.addIssue({
          code: 'custom',
          path: ['personName'],
          message: t('customerRequired'),
        });
      } else if (customerSelection === 'new') {
        if (!value.personName?.trim()) {
          ctx.addIssue({
            code: 'custom',
            path: ['personName'],
            message: t('customerNameRequired'),
          });
        }
        if (needsPhone && !hasPhoneNumber(value.personPhone)) {
          ctx.addIssue({
            code: 'custom',
            path: ['personPhone'],
            message: t('phoneRequired'),
          });
        }
      } else if (
        customerSelection === 'existing' &&
        needsPhone &&
        !hasStoredCustomerPhone(selectedCustomer?.phoneNumber)
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['personPhone'],
          message: t('phoneRequired'),
        });
      }

      value.items.forEach((item, index) => {
        if (item.productId <= 0) {
          ctx.addIssue({
            code: 'custom',
            path: ['items', index, 'productId'],
            message: t('itemPlaceholder'),
          });
        }
      });

      if (isDeliveryOrder(value.orderType)) {
        const savedAddressId = value.savedAddressId?.trim() ?? '';
        const selectedSavedAddress = savedAddressId
          ? selectedCustomer?.addresses.some((address) => address.id === savedAddressId)
          : false;
        if (savedAddressId && !selectedSavedAddress) {
          ctx.addIssue({
            code: 'custom',
            path: ['savedAddressId'],
            message: t('addressRequired'),
          });
        } else if (
          !selectedSavedAddress &&
          isDeliveryDestinationMissing(value.orderType, null, value.deliveryAddress)
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['deliveryAddress'],
            message: t('addressRequired'),
          });
        }
      }

      if (
        isDeliveryOrder(value.orderType) &&
        value.deliveryFee?.trim() &&
        !isValidDeliveryFee(value.deliveryFee)
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['deliveryFee'],
          message: t('deliveryFeeInvalid'),
        });
      }

      if (isPaymentMethodMissingForStatus(value.paymentStatus, value.paymentMethod)) {
        ctx.addIssue({
          code: 'custom',
          path: ['paymentMethod'],
          message: t('paymentMethodRequired'),
        });
      }
    });
}

export type OrderIntakeFormValues = z.infer<ReturnType<typeof createIntakeSchema>>;
