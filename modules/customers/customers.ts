import type {
  CustomerAddress,
  CustomerAddressInput,
  CustomerMergeField,
  CustomerMergePreview,
  CustomerMergeResult,
  CustomerRecord,
} from '@/modules/customers/types';

import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  like,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';

import { db } from '@/db/drizzle';
import { customerAddresses, customers, orders } from '@/db/schema';
import { isUniqueViolation } from '@/lib/db-errors';
import { normalizePhoneNumber } from '@/lib/phone';
import { normalizeAddress, reconcileCustomerAddresses } from '@/modules/customers/addresses';

export interface CustomerInput {
  name?: string | null;
  phoneNumber?: string | null;
  addresses?: CustomerAddressInput[];
  pendingDirections?: string | null;
}

export interface CustomerUpdateInput {
  name?: string;
  phoneNumber?: string | null;
  addresses?: CustomerAddressInput[];
}

export interface CustomerRowValues {
  id: string;
  name: string;
  phoneNumber: string | null;
}

export interface NewCustomerPrepared {
  customer: CustomerRecord;
  customerValues: CustomerRowValues & { pendingDirections: string | null };
  addressValues: {
    id: string;
    customerId: string;
    address: string;
    directions: string;
    isDefault: boolean;
  }[];
}

export const customerColumns = {
  id: customers.id,
  name: customers.name,
  phoneNumber: customers.phoneNumber,
} as const;

export const customerAddressColumns = {
  id: customerAddresses.id,
  address: customerAddresses.address,
  directions: customerAddresses.directions,
  isDefault: customerAddresses.isDefault,
} as const;

const addressOrder = [
  desc(customerAddresses.isDefault),
  asc(customerAddresses.createdAt),
  asc(customerAddresses.id),
];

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

/** Loads saved addresses grouped by customer id, usual address first. */
export async function loadCustomerAddressMap(
  customerIds: readonly string[]
): Promise<Map<string, CustomerAddress[]>> {
  const uniqueIds = [...new Set(customerIds)];
  const map = new Map<string, CustomerAddress[]>();
  if (uniqueIds.length === 0) return map;

  const rows = await db
    .select({
      customerId: customerAddresses.customerId,
      ...customerAddressColumns,
    })
    .from(customerAddresses)
    .where(inArray(customerAddresses.customerId, uniqueIds))
    .orderBy(...addressOrder);

  for (const row of rows) {
    const { customerId, ...address } = row;
    const list = map.get(customerId);
    if (list) list.push(address);
    else map.set(customerId, [address]);
  }
  return map;
}

/** Attaches saved addresses to base customer rows. */
export async function attachCustomerAddresses<T extends { id: string }>(
  rows: readonly T[]
): Promise<Array<T & { addresses: CustomerAddress[] }>> {
  const addressMap = await loadCustomerAddressMap(rows.map((row) => row.id));
  return rows.map((row) => ({ ...row, addresses: addressMap.get(row.id) ?? [] }));
}

interface LiveCustomerInternal {
  customer: CustomerRecord;
  pendingDirections: string | null;
}

async function findLiveCustomerInternal(
  where: SQL | undefined
): Promise<LiveCustomerInternal | null> {
  const [row] = await db
    .select({
      ...customerColumns,
      pendingDirections: customers.pendingDirections,
    })
    .from(customers)
    .where(where)
    .limit(1);
  if (!row) return null;

  const addressMap = await loadCustomerAddressMap([row.id]);
  return {
    customer: {
      id: row.id,
      name: row.name,
      phoneNumber: row.phoneNumber,
      addresses: addressMap.get(row.id) ?? [],
    },
    pendingDirections: row.pendingDirections,
  };
}

async function findLiveCustomerByPhone(
  normalizedPhone: string,
  excludeId?: string
): Promise<CustomerRecord | null> {
  const conditions = [eq(customers.phoneNumber, normalizedPhone), isNull(customers.deletedAt)];
  if (excludeId) conditions.push(ne(customers.id, excludeId));

  const found = await findLiveCustomerInternal(and(...conditions));
  return found?.customer ?? null;
}

/** Finds a live customer by normalized phone number, or null. */
export async function findCustomerByPhone(
  phoneNumber: string | null | undefined
): Promise<CustomerRecord | null> {
  const normalized = normalizeCustomerPhone(phoneNumber);
  if (!normalized) return null;
  return findLiveCustomerByPhone(normalized);
}

/** Pending legacy directions awaiting a customer's first saved address. */
export async function findCustomerPendingDirections(id: string): Promise<string | null> {
  const found = await findLiveCustomerInternal(
    and(eq(customers.id, id), isNull(customers.deletedAt))
  );
  return found?.pendingDirections ?? null;
}

/** Finds a live customer by id, or null. */
export async function findCustomerById(id: string): Promise<CustomerRecord | null> {
  const found = await findLiveCustomerInternal(
    and(eq(customers.id, id), isNull(customers.deletedAt))
  );
  return found?.customer ?? null;
}

/**
 * Lookup for the intake customer picker: partial name match (case-insensitive)
 * plus partial normalized phone digits. Saved addresses are returned for
 * display and selection.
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

  return attachCustomerAddresses(rows);
}

/**
 * Validates a new customer and checks phone availability without writing;
 * callers insert the returned customer + saved address rows themselves,
 * optionally in a batch.
 */
export async function prepareNewCustomer(
  input: CustomerInput,
  id: string = crypto.randomUUID()
): Promise<NewCustomerPrepared> {
  const name = input.name?.trim() ?? '';
  if (!name) throw new Error('A name is required to create a customer');

  const phoneNumber = normalizeCustomerPhone(input.phoneNumber);
  if (phoneNumber) {
    const existing = await findCustomerByPhone(phoneNumber);
    if (existing) throw new DuplicateCustomerPhoneError(existing);
  }

  const pendingDirections = cleanOptionalText(input.pendingDirections);
  const plan = reconcileCustomerAddresses([], input.addresses ?? [], {
    pendingDirections,
  });
  const consumedDirections = plan.consumePendingDirections ? null : pendingDirections;
  const customer: CustomerRecord = {
    id,
    name,
    phoneNumber,
    addresses: plan.final,
  };
  return {
    customer,
    customerValues: {
      id,
      name,
      phoneNumber,
      pendingDirections: consumedDirections,
    },
    addressValues: plan.creates.map((address) => ({
      id: address.id,
      customerId: id,
      address: address.address,
      directions: address.directions,
      isDefault: address.isDefault,
    })),
  };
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
 * Creates a customer contact with its saved addresses in one atomic batch.
 * A duplicate normalized phone is rejected with the existing live customer
 * attached — never silently merged or overwritten.
 */
export async function createCustomer(input: CustomerInput): Promise<CustomerRecord> {
  const prepared = await prepareNewCustomer(input, crypto.randomUUID());

  try {
    const statements = [
      db.insert(customers).values(prepared.customerValues).returning(customerColumns),
      ...(prepared.addressValues.length > 0
        ? [db.insert(customerAddresses).values(prepared.addressValues)]
        : []),
    ] as const;
    const results = await db.batch(statements);
    const createdRow =
      (results[0] as CustomerRowValues[] | undefined)?.[0] ?? prepared.customerValues;
    return {
      id: createdRow.id,
      name: createdRow.name,
      phoneNumber: createdRow.phoneNumber,
      addresses: prepared.customer.addresses,
    };
  } catch (error) {
    const duplicate = await duplicatePhoneErrorFromWrite(error, prepared.customer.phoneNumber);
    if (duplicate) throw duplicate;
    throw error;
  }
}

/**
 * Updates a live customer. Explicit blanks clear optional fields; absent keys
 * stay untouched. Saved addresses are reconciled against the full desired list
 * (add/edit/remove/set usual), deduping exact normalized addresses. Duplicate
 * phones are rejected with the conflicting customer.
 */
export async function updateCustomer(
  id: string,
  input: CustomerUpdateInput
): Promise<CustomerRecord | null> {
  const existing = await findLiveCustomerInternal(
    and(eq(customers.id, id), isNull(customers.deletedAt))
  );
  if (!existing) return null;

  let normalizedPhone: string | null | undefined;
  if (input.phoneNumber !== undefined) {
    normalizedPhone = normalizeCustomerPhone(input.phoneNumber);
    if (normalizedPhone) {
      const taken = await findLiveCustomerByPhone(normalizedPhone, id);
      if (taken) throw new DuplicateCustomerPhoneError(taken);
    }
  }

  const scalarPatch: {
    name?: string;
    phoneNumber?: string | null;
    pendingDirections?: string | null;
    updatedAt?: Date;
  } = {
    ...(input.name !== undefined ? { name: input.name.trim() } : {}),
    ...(normalizedPhone !== undefined ? { phoneNumber: normalizedPhone } : {}),
  };
  const hasScalars = input.name !== undefined || input.phoneNumber !== undefined;

  if (input.addresses === undefined) {
    if (!hasScalars) return existing.customer;
    scalarPatch.updatedAt = new Date();
    try {
      const [updated] = await db
        .update(customers)
        .set(scalarPatch)
        .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
        .returning(customerColumns);
      return updated
        ? {
            id: updated.id,
            name: updated.name,
            phoneNumber: updated.phoneNumber,
            addresses: existing.customer.addresses,
          }
        : null;
    } catch (error) {
      if (isUniqueViolation(error) && normalizedPhone) {
        const raced = await findCustomerByPhone(normalizedPhone);
        if (raced && raced.id !== id) throw new DuplicateCustomerPhoneError(raced);
      }
      throw error;
    }
  }

  const plan = reconcileCustomerAddresses(existing.customer.addresses, input.addresses, {
    pendingDirections: existing.pendingDirections,
  });
  if (plan.consumePendingDirections) {
    scalarPatch.pendingDirections = null;
  }

  const previousDefaultId =
    existing.customer.addresses.find((address) => address.isDefault)?.id ?? null;
  const nextDefaultId = plan.final.find((address) => address.isDefault)?.id ?? null;
  const addressesChanged =
    plan.creates.length > 0 ||
    plan.updates.length > 0 ||
    plan.deletes.length > 0 ||
    plan.consumePendingDirections ||
    previousDefaultId !== nextDefaultId;

  if (!hasScalars && !addressesChanged) {
    return existing.customer;
  }

  scalarPatch.updatedAt = new Date();
  const winnerLive = sql`EXISTS (
    SELECT 1 FROM ${customers}
    WHERE ${customers.id} = ${id} AND ${customers.deletedAt} IS NULL
  )`;

  const statements: unknown[] = [
    db.execute(sql`
      SELECT ${customers.id} FROM ${customers}
      WHERE ${customers.id} = ${id} AND ${customers.deletedAt} IS NULL
      FOR UPDATE
    `),
    db
      .update(customers)
      .set(scalarPatch)
      .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
      .returning(customerColumns),
  ];

  if (plan.deletes.length > 0) {
    statements.push(
      db
        .delete(customerAddresses)
        .where(
          and(
            eq(customerAddresses.customerId, id),
            inArray(customerAddresses.id, plan.deletes),
            winnerLive
          )
        )
    );
  }
  if (plan.creates.length > 0) {
    statements.push(
      db.insert(customerAddresses).values(
        plan.creates.map((address) => ({
          id: address.id,
          customerId: id,
          address: address.address,
          directions: address.directions,
          isDefault: false,
        }))
      )
    );
  }
  for (const address of plan.updates) {
    statements.push(
      db
        .update(customerAddresses)
        .set({
          address: address.address,
          directions: address.directions,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(customerAddresses.id, address.id),
            eq(customerAddresses.customerId, id),
            winnerLive
          )
        )
    );
  }
  if (previousDefaultId !== nextDefaultId) {
    if (previousDefaultId) {
      statements.push(
        db
          .update(customerAddresses)
          .set({ isDefault: false, updatedAt: new Date() })
          .where(
            and(
              eq(customerAddresses.customerId, id),
              eq(customerAddresses.isDefault, true),
              nextDefaultId ? ne(customerAddresses.id, nextDefaultId) : undefined,
              winnerLive
            )
          )
      );
    }
    if (nextDefaultId) {
      statements.push(
        db
          .update(customerAddresses)
          .set({ isDefault: true, updatedAt: new Date() })
          .where(
            and(
              eq(customerAddresses.id, nextDefaultId),
              eq(customerAddresses.customerId, id),
              winnerLive
            )
          )
      );
    }
  }

  try {
    const results = await db.batch(statements as never);
    const [updated] = (results[1] as CustomerRowValues[] | undefined) ?? [];
    if (!updated) return null;
    return {
      id: updated.id,
      name: updated.name,
      phoneNumber: updated.phoneNumber,
      addresses: plan.final,
    };
  } catch (error) {
    if (isUniqueViolation(error) && normalizedPhone) {
      const raced = await findCustomerByPhone(normalizedPhone);
      if (raced && raced.id !== id) throw new DuplicateCustomerPhoneError(raced);
    }
    throw error;
  }
}

function combineLoserAddresses(
  winnerAddresses: readonly CustomerAddress[],
  loserAddresses: readonly CustomerAddress[]
): { move: CustomerAddress[]; duplicateIds: string[] } {
  const seen = new Set(winnerAddresses.map((address) => normalizeAddress(address.address)));
  const move: CustomerAddress[] = [];
  const duplicateIds: string[] = [];
  for (const address of loserAddresses) {
    const normalized = normalizeAddress(address.address);
    if (seen.has(normalized)) {
      duplicateIds.push(address.id);
    } else {
      seen.add(normalized);
      move.push(address);
    }
  }
  return { move, duplicateIds };
}

function fillableFields(winner: CustomerRecord, loser: CustomerRecord): CustomerMergeField[] {
  const combined = combineLoserAddresses(winner.addresses, loser.addresses);
  return [
    ...(!winner.phoneNumber && loser.phoneNumber ? (['phoneNumber'] as const) : []),
    ...(combined.move.length > 0 ? (['addresses'] as const) : []),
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
 * contact fields plus saved addresses combined into the winner.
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
 * orders repointed, phone filled when empty, saved addresses combined with
 * exact normalized duplicates collapsed and one usual address kept, loser
 * soft-deleted. Returns null when either contact is missing or a concurrent
 * merge retired the loser.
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
  const fillSet: { phoneNumber?: SQL } = {};
  if (fieldsFilling.includes('phoneNumber')) {
    fillSet.phoneNumber = sql`COALESCE(NULLIF(phone_number, ''), (SELECT loser.phone_number FROM ${customers} AS loser WHERE loser.id = ${loserId}))`;
  }

  const { move: movedAddresses, duplicateIds } = combineLoserAddresses(
    winner.addresses,
    loser.addresses
  );
  const winnerDefaultId = winner.addresses.find((address) => address.isDefault)?.id ?? null;
  const chosenDefaultId =
    winnerDefaultId ?? winner.addresses[0]?.id ?? movedAddresses[0]?.id ?? null;

  // Serialize the whole merge against concurrent edits/merges touching
  // either contact (row locks held to transaction end), check liveness at
  // write time, retire the loser before filling/moving rows (so its partial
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
  const loserRetiredByThisTxn = sql`EXISTS (
    SELECT 1 FROM ${customers} AS loser
    WHERE loser.id = ${loserId} AND loser.deleted_at = now()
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
    Object.keys(fillSet).length > 0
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

  const batchStatements: unknown[] = [lockStatement, moveOrders, retireLoser];
  if (fillWinner) batchStatements.push(fillWinner);
  if (duplicateIds.length > 0) {
    batchStatements.push(
      db
        .delete(customerAddresses)
        .where(
          and(
            eq(customerAddresses.customerId, loserId),
            inArray(customerAddresses.id, duplicateIds),
            loserRetiredByThisTxn,
            winnerLive
          )
        )
    );
  }
  if (movedAddresses.length > 0) {
    batchStatements.push(
      db
        .update(customerAddresses)
        .set({ customerId: winnerId, isDefault: false, updatedAt: sql`now()` })
        .where(
          and(
            eq(customerAddresses.customerId, loserId),
            inArray(
              customerAddresses.id,
              movedAddresses.map((address) => address.id)
            ),
            loserRetiredByThisTxn,
            winnerLive
          )
        )
    );
  }
  if (chosenDefaultId && chosenDefaultId !== winnerDefaultId) {
    batchStatements.push(
      db
        .update(customerAddresses)
        .set({ isDefault: true, updatedAt: sql`now()` })
        .where(
          and(
            eq(customerAddresses.id, chosenDefaultId),
            eq(customerAddresses.customerId, winnerId),
            loserRetiredByThisTxn,
            winnerLive
          )
        )
    );
  }

  const batchResults = await db.batch(batchStatements as never);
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
