import { z } from 'zod';

import { normalizePhoneNumber } from '@/lib/phone';
import { isValidDeliveryFee } from '@/modules/orders/delivery-fee';

export type CustomerMode = 'search' | 'create';

export interface CustomerRecord {
  id: string;
  name: string;
  phoneNumber: string | null;
  address: string | null;
  notes: string | null;
}

type IntakeSchemaMessageKey =
  | 'itemsRequired'
  | 'customerRequired'
  | 'phoneRequired'
  | 'itemPlaceholder'
  | 'addressRequired'
  | 'deliveryFeeInvalid';

type IntakeTranslator = (key: IntakeSchemaMessageKey) => string;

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
      personName: z.string().trim().max(120).optional(),
      personPhone: z.string().trim().max(40).optional(),
      personAddress: z.string().trim().max(500).optional(),
      personNotes: z.string().trim().max(500).optional(),
      items: z
        .array(
          z.object({
            productId: z.number().int().min(0),
            quantity: z.number().int().min(1).max(99),
          })
        )
        .min(1, t('itemsRequired')),
      orderType: z.enum(['pickup', 'delivery']),
      source: z.enum(['phone', 'text', 'walk_in', 'other']),
      paymentMethod: z.enum(['cash', 'transfer']),
      paymentStatus: z.enum(['unpaid', 'paid']),
      deliveryAddress: z.string().trim().max(500).optional(),
      deliveryFee: z.string().trim().optional(),
      notes: z.string().trim().max(500).optional(),
    })
    .superRefine((value, ctx) => {
      const needsPhone =
        value.source === 'phone' || value.source === 'text' || value.orderType === 'delivery';

      if (!selectedCustomer) {
        if (customerMode !== 'create') {
          ctx.addIssue({
            code: 'custom',
            path: ['personName'],
            message: t('customerRequired'),
          });
        } else if (!value.personName?.trim()) {
          ctx.addIssue({
            code: 'custom',
            path: ['personName'],
            message: t('customerRequired'),
          });
        }
        if (needsPhone && normalizePhoneNumber(value.personPhone).length === 0) {
          ctx.addIssue({
            code: 'custom',
            path: ['personPhone'],
            message: t('phoneRequired'),
          });
        }
      } else if (needsPhone && !selectedCustomer.phoneNumber) {
        ctx.addIssue({
          code: 'custom',
          path: ['personPhone'],
          message: t('phoneRequired'),
        });
      }

      if (value.items.some((item) => item.productId <= 0)) {
        ctx.addIssue({
          code: 'custom',
          path: ['items'],
          message: t('itemPlaceholder'),
        });
      }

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
