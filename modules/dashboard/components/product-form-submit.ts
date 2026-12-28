import type { ProductCatalogItem } from '@/modules/products/types';
import type { ProductFormValues } from '@/modules/dashboard/components/product-form-schema';

import { mutateJson } from '@/modules/core/lib/api-client';

interface SubmitProductFormOptions {
  values: ProductFormValues;
  product?: ProductCatalogItem;
  fallbackErrorMessage: string;
}

type SubmitProductFormResult = { ok: true } | { ok: false; description?: string };

/** Shared POST/PATCH payload for the desktop dialog and mobile sheet product forms. */
export async function submitProductForm({
  values,
  product,
  fallbackErrorMessage,
}: SubmitProductFormOptions): Promise<SubmitProductFormResult> {
  try {
    const url = product ? `/api/products/${product.id}` : '/api/products';
    const method = product ? 'PATCH' : 'POST';

    await mutateJson(url, {
      method,
      json: {
        name: values.name,
        description: values.description,
        price: values.price,
        available: values.available,
        ingredientIds: values.ingredientIds,
      },
      fallbackErrorMessage,
    });

    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      description: error instanceof Error ? error.message : undefined,
    };
  }
}
