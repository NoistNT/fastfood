import type { CustomerRecord } from '@/modules/customers/types';

import { and, count, eq, ilike, isNull, like, ne, or, sql, type SQL } from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { customers, orders } from '@/db/schema';
import { isUniqueViolation } from '@/lib/db-errors';
import { normalizePhoneNumber } from '@/lib/phone';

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

export interface NewCustomerValues {
  id: string;
  name: string;
  phoneNumber: string | null;
  address: string | null;
  notes: string | null;
}

export type CustomerMergeField = 'phoneNumber' | 'address' | 'notes';

export interface CustomerMergePreview {
  winner: { id: string; name: string };
  loser: { id: string; name: string };
  ordersMoving: number;
  fieldsFilling: CustomerMergeField[];
}

export interface CustomerMergeResult {
  winnerId: string;
  loserId: string;
  ordersMoved: number;
  fieldsFilled: CustomerMergeField[];
}

export const customerColumns = {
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

/** Same customer cannot be both merge winner and loser. */
export class CustomerMergeSelfError extends Error {
  constructor() {
    super('Cannot merge a customer into themselves');
    this.name = 'CustomerMergeSelfError';
  }
}

/** Literalizes SQL LIKE metacharacters so user input matches itself only. */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

async function findLiveCustomerByPhone(
  normalizedPhone: string,
  excludeId?: string
): Promise<CustomerRecord | null> {
  const conditions = [eq(customers.phoneNumber, normalizedPhone), isNull(customers.deletedAt)];
  if (excludeId) conditions.push(ne(customers.id, excludeId));

  const [row] = await db
    .select(customerColumns)
    .from(customers)
    .where(and(...conditions))
    .limit(1);

  return row ?? null;
}

/** Finds a live customer by normalized phone number, or null. */
export async function findCustomerByPhone(
  phoneNumber: string | null | undefined
): Promise<CustomerRecord | null> {
  const normalized = normalizeCustomerPhone(phoneNumber);
  if (!normalized) return null;
  return findLiveCustomerByPhone(normalized);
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

/** Normalized values for a new customer row, reusable by single and batched writes. */
export function buildNewCustomerValues(
  input: CustomerInput,
  id: string = crypto.randomUUID()
): NewCustomerValues {
  const name = input.name?.trim() ?? '';
  if (!name) throw new Error('A name is required to create a customer');
  return {
    id,
    name,
    phoneNumber: normalizeCustomerPhone(input.phoneNumber),
    address: cleanOptionalText(input.address),
    notes: cleanOptionalText(input.notes),
  };
}

/** Returns the live customer already owning this normalized phone, if any. */
export async function findDuplicatePhoneError(
  phoneNumber: string | null | undefined
): Promise<DuplicateCustomerPhoneError | null> {
  if (!phoneNumber) return null;
  const existing = await findCustomerByPhone(phoneNumber);
  return existing ? new DuplicateCustomerPhoneError(existing) : null;
}

/** Maps a concurrent unique-phone write failure to the existing customer. */
export async function duplicatePhoneErrorFromWrite(
  error: unknown,
  phoneNumber: string | null | undefined
): Promise<DuplicateCustomerPhoneError | null> {
  if (!isUniqueViolation(error) || !phoneNumber) return null;
  const raced = await findCustomerByPhone(phoneNumber);
  return raced ? new DuplicateCustomerPhoneError(raced) : null;
}

/**
 * Validates a new customer and checks phone availability without writing;
 * callers insert the returned values themselves, optionally in a batch.
 */
export async function prepareNewCustomer(
  input: CustomerInput,
  id?: string
): Promise<NewCustomerValues> {
  const values = buildNewCustomerValues(input, id);
  const duplicate = await findDuplicatePhoneError(values.phoneNumber);
  if (duplicate) throw duplicate;
  return values;
}

/**
 * Creates a customer contact. A duplicate normalized phone is rejected with
 * the existing live customer attached — never silently merged or overwritten.
 */
export async function createCustomer(input: CustomerInput): Promise<CustomerRecord> {
  const values = await prepareNewCustomer(input);

  try {
    const [created] = await db.insert(customers).values(values).returning(customerColumns);
    return created;
  } catch (error) {
    const duplicate = await duplicatePhoneErrorFromWrite(error, values.phoneNumber);
    if (duplicate) throw duplicate;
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
  const existing = await findCustomerById(id);
  if (!existing) return null;

  let normalizedPhone: string | null | undefined;
  if (input.phoneNumber !== undefined) {
    normalizedPhone = normalizeCustomerPhone(input.phoneNumber);
    if (normalizedPhone) {
      const taken = await findLiveCustomerByPhone(normalizedPhone, id);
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

function fillableFields(winner: CustomerRecord, loser: CustomerRecord): CustomerMergeField[] {
  return [
    ...(!winner.phoneNumber && loser.phoneNumber ? (['phoneNumber'] as const) : []),
    ...(!winner.address && loser.address ? (['address'] as const) : []),
    ...(!winner.notes && loser.notes ? (['notes'] as const) : []),
  ];
}

function assertDistinctMergeIds(winnerId: string, loserId: string) {
  if (winnerId === loserId) throw new CustomerMergeSelfError();
}

async function loadLiveMergePair(winnerId: string, loserId: string) {
  assertDistinctMergeIds(winnerId, loserId);

  const [winner, loser] = await Promise.all([
    findCustomerById(winnerId),
    findCustomerById(loserId),
  ]);
  if (!winner || !loser) return null;
  return { winner, loser };
}

/**
 * Previews a duplicate merge: live contacts, orders moving to the winner, and
 * empty contact fields filled from the loser. Returns null when either contact
 * is missing or already retired.
 */
export async function previewCustomerMerge(
  winnerId: string,
  loserId: string
): Promise<CustomerMergePreview | null> {
  const pair = await loadLiveMergePair(winnerId, loserId);
  if (!pair) return null;
  const { winner, loser } = pair;

  const [orderCount] = await db
    .select({ value: count() })
    .from(orders)
    .where(eq(orders.customerId, loserId));

  return {
    winner: { id: winner.id, name: winner.name },
    loser: { id: loser.id, name: loser.name },
    ordersMoving: Number(orderCount?.value ?? 0),
    fieldsFilling: fillableFields(winner, loser),
  };
}

/**
 * Merges a duplicate customer (loser) into the surviving contact (winner):
 * orders repointed, empty contact fields filled, loser soft-deleted. Returns
 * null when either contact is missing or a concurrent merge retired the loser.
 */
export async function mergeCustomers(input: {
  winnerId: string;
  loserId: string;
}): Promise<CustomerMergeResult | null> {
  const { winnerId, loserId } = input;
  const pair = await loadLiveMergePair(winnerId, loserId);
  if (!pair) return null;
  const { winner, loser } = pair;

  const fieldsFilling = fillableFields(winner, loser);
  const fillSet: {
    phoneNumber?: SQL;
    address?: SQL;
    notes?: SQL;
  } = {};
  const fillExpressions: Record<CustomerMergeField, SQL> = {
    phoneNumber: sql`COALESCE(NULLIF(phone_number, ''), (SELECT loser.phone_number FROM ${customers} AS loser WHERE loser.id = ${loserId}))`,
    address: sql`COALESCE(NULLIF(address, ''), (SELECT loser.address FROM ${customers} AS loser WHERE loser.id = ${loserId}))`,
    notes: sql`COALESCE(NULLIF(notes, ''), (SELECT loser.notes FROM ${customers} AS loser WHERE loser.id = ${loserId}))`,
  };
  for (const field of fieldsFilling) {
    fillSet[field] = fillExpressions[field];
  }

  // Serialize the whole merge against concurrent edits/merges touching
  // either contact (row locks held to transaction end), check liveness at
  // write time, retire the loser before filling the winner (so its partial
  // unique phone index entry is freed), and COALESCE winner fields so a
  // concurrent edit is never overwritten. All statements run in one
  // neon-http batch transaction. `deleted_at = now()` marks the retirement
  // performed by this same transaction (now() is constant within it).
  const winnerLive = sql`EXISTS (
    SELECT 1 FROM ${customers} AS winner
    WHERE winner.id = ${winnerId} AND winner.deleted_at IS NULL
  )`;
  const loserLive = sql`EXISTS (
    SELECT 1 FROM ${customers} AS loser
    WHERE loser.id = ${loserId} AND loser.deleted_at IS NULL
  )`;
  const lockStatement = db.execute(sql`
    SELECT ${customers.id} FROM ${customers}
    WHERE ${customers.id} IN (${winnerId}, ${loserId})
    ORDER BY ${customers.id}
    FOR UPDATE
  `);
  const moveOrders = db
    .update(orders)
    .set({ customerId: winnerId })
    .where(and(eq(orders.customerId, loserId), winnerLive, loserLive))
    .returning({ id: orders.id });
  const retireLoser = db
    .update(customers)
    .set({ deletedAt: sql`now()`, updatedAt: sql`now()` })
    .where(and(eq(customers.id, loserId), isNull(customers.deletedAt), winnerLive))
    .returning({ id: customers.id });
  const fillWinner =
    fieldsFilling.length > 0
      ? db
          .update(customers)
          .set({ ...fillSet, updatedAt: sql`now()` })
          .where(
            and(
              eq(customers.id, winnerId),
              isNull(customers.deletedAt),
              sql`EXISTS (
                SELECT 1 FROM ${customers} AS loser
                WHERE loser.id = ${loserId} AND loser.deleted_at = now()
              )`
            )
          )
      : null;
  const batchResults = fillWinner
    ? await db.batch([lockStatement, moveOrders, retireLoser, fillWinner])
    : await db.batch([lockStatement, moveOrders, retireLoser]);
  const movedOrders = batchResults[1] as { id: string }[];
  const retiredLoser = batchResults[2] as { id: string }[];
  if (!retiredLoser || retiredLoser.length === 0) return null;

  return {
    winnerId,
    loserId,
    ordersMoved: movedOrders?.length ?? 0,
    fieldsFilled: fieldsFilling,
  };
}

/** Soft-deletes a live customer, preserving order history. */
export async function archiveCustomer(id: string): Promise<boolean> {
  const now = new Date();
  const archived = await db
    .update(customers)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .returning({ id: customers.id });

  return archived.length > 0;
}
