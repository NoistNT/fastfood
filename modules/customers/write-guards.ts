import type { CustomerAddress } from '@/modules/customers/types';

import { sql, type SQL } from 'drizzle-orm';

import { customerAddresses, customers } from '@/db/schema';
import { normalizeAddress } from '@/modules/customers/addresses';

/** Bounded retries when a concurrent customer/address write moves the revision. */
export const CUSTOMER_WRITE_MAX_ATTEMPTS = 5;

/** Write-time predicate: live customer still at the expected revision. */
export function addressWriteGuard(customerId: string, revision: number): SQL {
  return sql`EXISTS (
    SELECT 1 FROM ${customers}
    WHERE ${customers.id} = ${customerId}
      AND ${customers.deletedAt} IS NULL
      AND ${customers.addressesRevision} = ${revision}
  )`;
}

/**
 * Aborts the batch (division by zero, rolling back Neon's non-interactive
 * transaction) when the customer row is no longer live at the expected
 * revision, so stale saved-address plans never apply.
 */
export function guardedRevisionUpdateSql(
  customerId: string,
  expectedRevision: number,
  setFragments: readonly SQL[]
): SQL {
  return sql`
    WITH updated AS (
      UPDATE ${customers}
      SET ${sql.join([...setFragments], sql`, `)}
      WHERE ${customers.id} = ${customerId}
        AND ${customers.deletedAt} IS NULL
        AND ${customers.addressesRevision} = ${expectedRevision}
      RETURNING ${customers.id}
    )
    SELECT 1 / (SELECT count(*)::int FROM updated) AS ok
  `;
}

/** Inserts saved addresses only while the locked customer is live at `revision`. */
export function guardedAddressInsertSql(
  customerId: string,
  addresses: readonly CustomerAddress[],
  revision: number,
  options: { onConflictDoNothing?: boolean } = {}
): SQL {
  const rows = addresses.map(
    (address) =>
      sql`(${address.id}::uuid, ${customerId}::uuid, ${address.address}::text, ${normalizeAddress(address.address)}::text, ${address.directions}::text, ${address.isDefault}::boolean)`
  );
  const onConflict = options.onConflictDoNothing
    ? sql` ON CONFLICT (customer_id, normalized_address) DO NOTHING`
    : sql``;
  return sql`
    INSERT INTO ${customerAddresses}
      (id, customer_id, address, normalized_address, directions, is_default)
    SELECT v.id, v.customer_id, v.address, v.normalized_address, v.directions, v.is_default
    FROM (VALUES ${sql.join(rows, sql`, `)}) AS v(
      id, customer_id, address, normalized_address, directions, is_default
    )
    WHERE ${addressWriteGuard(customerId, revision)}
    ${onConflict}
  `;
}
