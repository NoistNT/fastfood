import type { CustomerRecord } from '@/modules/customers/types';

import { z } from 'zod';

import { normalizePhoneNumber } from '@/lib/phone';
import { isValidDeliveryFee, isValidMoney, lineSubtotal } from '@/lib/money';
import { isRecord } from '@/lib/type-guards';
import { requiresPhone } from '@/modules/orders/validation';

export type CustomerMode = 'search' | 'create';

export function isValidIntakeQuantity(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 99;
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
  | 'customerRequired'
  | 'customerNameRequired'
  | 'phoneRequired'
  | 'itemPlaceholder'
  | 'quantityInvalid'
  | 'addressRequired'
  | 'deliveryFeeInvalid'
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
        .max(120, t('fieldTooLong', { max: 120 }))
        .optional(),
      personPhone: z
        .string()
        .trim()
        .max(40, t('fieldTooLong', { max: 40 }))
        .optional(),
      personAddress: z
        .string()
        .trim()
        .max(500, t('fieldTooLong', { max: 500 }))
        .optional(),
      personNotes: z
        .string()
        .trim()
        .max(500, t('fieldTooLong', { max: 500 }))
        .optional(),
      items: z
        .array(
          z.object({
            productId: z.number().int().min(0),
            quantity: z.number().refine(isValidIntakeQuantity, t('quantityInvalid')),
          })
        )
        .min(1, t('itemsRequired')),
      orderType: z.enum(['pickup', 'delivery']),
      source: z.enum(['phone', 'text', 'walk_in', 'other']),
      paymentMethod: z.enum(['cash', 'transfer']),
      paymentStatus: z.enum(['unpaid', 'paid']),
      deliveryAddress: z
        .string()
        .trim()
        .max(500, t('fieldTooLong', { max: 500 }))
        .optional(),
      deliveryFee: z.string().trim().optional(),
      notes: z
        .string()
        .trim()
        .max(500, t('fieldTooLong', { max: 500 }))
        .optional(),
    })
    .superRefine((value, ctx) => {
      const needsPhone = requiresPhone(value.source, value.orderType);

      if (!selectedCustomer) {
        if (customerMode !== 'create') {
          ctx.addIssue({
            code: 'custom',
            path: ['personName'],
            message: t('customerRequired'),
          });
        } else {
          if (!value.personName?.trim()) {
            ctx.addIssue({
              code: 'custom',
              path: ['personName'],
              message: t('customerNameRequired'),
            });
          }
          if (needsPhone && normalizePhoneNumber(value.personPhone).length === 0) {
            ctx.addIssue({
              code: 'custom',
              path: ['personPhone'],
              message: t('phoneRequired'),
            });
          }
        }
      } else if (needsPhone && !selectedCustomer.phoneNumber) {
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

      if (value.orderType === 'delivery' && !value.deliveryAddress?.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['deliveryAddress'],
          message: t('addressRequired'),
        });
      }

      if (
        value.orderType === 'delivery' &&
        value.deliveryFee?.trim() &&
        !isValidDeliveryFee(value.deliveryFee)
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['deliveryFee'],
          message: t('deliveryFeeInvalid'),
        });
      }
    });
}

export type OrderIntakeFormValues = z.infer<ReturnType<typeof createIntakeSchema>>;
