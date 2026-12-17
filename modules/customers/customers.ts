import { and, eq, ilike, isNull, like, ne, or } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { customers } from '@/db/schema';
import { isUniqueViolation } from '@/lib/db-errors';
import { normalizePhoneNumber } from '@/lib/phone';

export interface CustomerRecord {
  id: string;
  name: string;
  phoneNumber: string | null;
  address: string | null;
  notes: string | null;
}

export interface CustomerInput {
  name?: string | null;
  phoneNumber?: string | null;
  address?: string | null;
  notes?: string | null;
}

export interface CustomerUpdateInput {
  name?: string;
  phoneNumber?: string | null;
  address?: string | null;
  notes?: string | null;
}

const customerColumns = {
  id: customers.id,
  name: customers.name,
  phoneNumber: customers.phoneNumber,
  address: customers.address,
  notes: customers.notes,
} as const;

export function normalizeCustomerPhone(phone: string | null | undefined): string | null {
  const digits = normalizePhoneNumber(phone);
  return digits.length > 0 ? digits : null;
}

function cleanOptionalText(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

/** A live customer already owns this normalized phone number. */
export class DuplicateCustomerPhoneError extends Error {
  readonly existing: CustomerRecord;

  constructor(existing: CustomerRecord) {
    super('Phone number already belongs to an existing customer');
    this.name = 'DuplicateCustomerPhoneError';
    this.existing = existing;
  }
}

/** Literalizes SQL LIKE metacharacters so user input matches itself only. */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/** Finds a live customer by normalized phone number, or null. */
export async function findCustomerByPhone(
  phoneNumber: string | null | undefined
): Promise<CustomerRecord | null> {
  const normalized = normalizeCustomerPhone(phoneNumber);
  if (!normalized) return null;

  const [row] = await db
    .select(customerColumns)
    .from(customers)
    .where(and(eq(customers.phoneNumber, normalized), isNull(customers.deletedAt)))
    .limit(1);

  return row ?? null;
}

/** Finds a live customer by id, or null. */
export async function findCustomerById(id: string): Promise<CustomerRecord | null> {
  const [row] = await db
    .select(customerColumns)
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1);

  return row ?? null;
}

/**
 * Lookup for the intake customer picker: partial name match (case-insensitive)
 * plus partial normalized phone digits. Notes are returned for display but are
 * deliberately not searchable.
 */
export async function searchCustomers(query: string, limit = 8): Promise<CustomerRecord[]> {
  const digits = normalizeCustomerPhone(query);
  const pattern = `%${escapeLikePattern(query)}%`;
  const conditions = [ilike(customers.name, pattern)];
  if (digits) conditions.push(like(customers.phoneNumber, `%${digits}%`));

  const rows = await db
    .select(customerColumns)
    .from(customers)
    .where(and(isNull(customers.deletedAt), or(...conditions)))
    .orderBy(customers.name)
    .limit(limit);

  return rows;
}

/**
 * Creates a customer contact. A duplicate normalized phone is rejected with
 * the existing live customer attached — never silently merged or overwritten.
 */
export async function createCustomer(input: CustomerInput): Promise<CustomerRecord> {
  const name = input.name?.trim() ?? '';
  if (!name) throw new Error('A name is required to create a customer');

  const phoneNumber = normalizeCustomerPhone(input.phoneNumber);
  if (phoneNumber) {
    const existing = await findCustomerByPhone(phoneNumber);
    if (existing) throw new DuplicateCustomerPhoneError(existing);
  }

  try {
    const [created] = await db
      .insert(customers)
      .values({
        name,
        phoneNumber,
        address: cleanOptionalText(input.address),
        notes: cleanOptionalText(input.notes),
      })
      .returning(customerColumns);
    return created;
  } catch (error) {
    if (isUniqueViolation(error) && phoneNumber) {
      const raced = await findCustomerByPhone(phoneNumber);
      if (raced) throw new DuplicateCustomerPhoneError(raced);
    }
    throw error;
  }
}

/**
 * Updates a live customer. Explicit blanks clear optional fields; absent keys
 * stay untouched. Duplicate phones are rejected with the conflicting customer.
 */
export async function updateCustomer(
  id: string,
  input: CustomerUpdateInput
): Promise<CustomerRecord | null> {
  const [existing] = await db
    .select(customerColumns)
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1);
  if (!existing) return null;

  let normalizedPhone: string | null | undefined;
  if (input.phoneNumber !== undefined) {
    normalizedPhone = normalizeCustomerPhone(input.phoneNumber);
    if (normalizedPhone) {
      const [taken] = await db
        .select(customerColumns)
        .from(customers)
        .where(
          and(
            eq(customers.phoneNumber, normalizedPhone),
            ne(customers.id, id),
            isNull(customers.deletedAt)
          )
        )
        .limit(1);
      if (taken) throw new DuplicateCustomerPhoneError(taken);
    }
  }

  const patch = {
    ...(input.name !== undefined ? { name: input.name.trim() } : {}),
    ...(normalizedPhone !== undefined ? { phoneNumber: normalizedPhone } : {}),
    ...(input.address !== undefined ? { address: cleanOptionalText(input.address) } : {}),
    ...(input.notes !== undefined ? { notes: cleanOptionalText(input.notes) } : {}),
    updatedAt: new Date(),
  };

  try {
    const [updated] = await db
      .update(customers)
      .set(patch)
      .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
      .returning(customerColumns);
    return updated ?? null;
  } catch (error) {
    if (isUniqueViolation(error) && normalizedPhone) {
      const raced = await findCustomerByPhone(normalizedPhone);
      if (raced && raced.id !== id) throw new DuplicateCustomerPhoneError(raced);
    }
    throw error;
  }
}
