import type { CustomerRecord } from '@/modules/customers/types';

import { z } from 'zod';

import { apiError, ERROR_CODES } from '@/lib/api-response';
import { DuplicateCustomerPhoneError } from '@/modules/customers/customers';

/** Optional free-text customer field: blank input clears the column (null). */
export const optionalCustomerText = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().max(500).optional().nullable()
);

export const optionalCustomerPhone = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().max(40).optional().nullable()
);

/** Inline new-customer payload shared by customer creation and order intake. */
export const newCustomerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phoneNumber: optionalCustomerPhone,
  address: optionalCustomerText,
  notes: optionalCustomerText,
});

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

export function mapDuplicateCustomerPhoneError(error: unknown) {
  return error instanceof DuplicateCustomerPhoneError
    ? duplicateCustomerError(error.existing)
    : null;
}
