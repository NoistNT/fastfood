import type { CustomerRecord } from '@/modules/customers/customers';

import { z } from 'zod';

import { apiError, ERROR_CODES } from '@/lib/api-response';

/** Optional free-text customer field: blank input clears the column (null). */
export const optionalCustomerText = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().max(500).optional().nullable()
);

export const optionalCustomerPhone = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().max(40).optional().nullable()
);

export function duplicateCustomerError(existing: CustomerRecord) {
  return apiError(
    ERROR_CODES.VALIDATION_ERROR,
    'Phone number already belongs to an existing customer',
    {
      status: 400,
      details: { existingCustomerId: existing.id, customer: existing },
    }
  );
}

export async function parseJsonBody(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
