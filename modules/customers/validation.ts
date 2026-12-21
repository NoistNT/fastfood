import type { CustomerRecord } from '@/modules/customers/types';

import { z } from 'zod';

import { apiError, ERROR_CODES } from '@/lib/api-response';
import { CustomerAddressNotFoundError } from '@/modules/customers/addresses';
import { DuplicateCustomerPhoneError } from '@/modules/customers/customers';
import { INTAKE_LIMITS } from '@/modules/orders/intake-contract';

/** Optional free-text customer field: blank input clears the column (null). */
export const optionalCustomerText = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().max(INTAKE_LIMITS.longText).optional().nullable()
);

export const optionalCustomerPhone = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().max(INTAKE_LIMITS.customerPhone).optional().nullable()
);

export const customerAddressInputSchema = z.object({
  id: z.uuid('Invalid saved address ID').optional(),
  address: z
    .string()
    .trim()
    .min(1, 'Address is required')
    .max(INTAKE_LIMITS.longText, 'Address must be 500 characters or less'),
  directions: z.preprocess(
    (value) => (typeof value === 'string' ? value.trim() : value),
    z
      .string()
      .max(INTAKE_LIMITS.longText, 'Directions must be 500 characters or less')
      .optional()
      .nullable()
  ),
  isDefault: z.boolean().optional(),
});

export const newCustomerAddressSchema = customerAddressInputSchema.omit({ id: true });

function refineAddressList(list: { id?: string; isDefault?: boolean }[], ctx: z.RefinementCtx) {
  const ids = new Set<string>();
  let defaults = 0;
  for (const [index, address] of list.entries()) {
    if (address.id) {
      if (ids.has(address.id)) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'id'],
          message: 'Duplicate saved address ID',
        });
      }
      ids.add(address.id);
    }
    if (address.isDefault) defaults += 1;
  }
  if (defaults > 1) {
    ctx.addIssue({
      code: 'custom',
      path: [],
      message: 'At most one saved address can be usual',
    });
  }
}

export const customerAddressListSchema = z
  .array(customerAddressInputSchema)
  .superRefine(refineAddressList);

export const newCustomerAddressListSchema = z
  .array(newCustomerAddressSchema)
  .superRefine(refineAddressList);

/** Customer payload shared by customer creation, edit, and order intake. */
export const newCustomerSchema = z.object({
  name: z.string().trim().min(1).max(INTAKE_LIMITS.customerName),
  phoneNumber: optionalCustomerPhone,
  addresses: newCustomerAddressListSchema.optional(),
  pendingDirections: optionalCustomerText,
});

export const editCustomerSchema = z
  .object({
    name: z.string().trim().min(1).max(INTAKE_LIMITS.customerName).optional(),
    // Explicit blanks clear optional fields (null); absent keys skip them.
    phoneNumber: optionalCustomerPhone,
    addresses: customerAddressListSchema.optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined || value.phoneNumber !== undefined || value.addresses !== undefined,
    { message: 'At least one field is required' }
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

export function mapDuplicateCustomerPhoneError(error: unknown) {
  return error instanceof DuplicateCustomerPhoneError
    ? duplicateCustomerError(error.existing)
    : null;
}

export function mapCustomerAddressError(error: unknown) {
  if (error instanceof CustomerAddressNotFoundError) {
    return apiError(ERROR_CODES.VALIDATION_ERROR, error.message, { status: 400 });
  }
  return null;
}
