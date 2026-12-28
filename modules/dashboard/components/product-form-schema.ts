import type { ProductCatalogItem } from '@/modules/products/types';

import { z } from 'zod';

import { isValidPositiveMoney } from '@/lib/money';

type ProductFormMessageKey = 'nameRequired' | 'nameTooLong' | 'priceInvalid';

export function createProductFormSchema(t: (key: ProductFormMessageKey) => string) {
  return z.object({
    name: z.string().trim().min(1, t('nameRequired')).max(120, t('nameTooLong')),
    price: z
      .string()
      .min(1, t('priceInvalid'))
      .refine((val) => isValidPositiveMoney(val), { message: t('priceInvalid') }),
    description: z.string().optional(),
    available: z.boolean(),
    ingredientIds: z.array(z.number()),
  });
}

export type ProductFormValues = z.infer<ReturnType<typeof createProductFormSchema>>;

export function getProductFormDefaults(product?: ProductCatalogItem): ProductFormValues {
  return {
    name: product?.name ?? '',
    price: product?.price ?? '',
    description: product?.description ?? '',
    available: product?.available ?? true,
    ingredientIds: product?.ingredientIds ?? [],
  };
}
