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

export function revisionBumpSetFragments(
  options: { clearPendingDirections?: boolean } = {}
): SQL[] {
  const fragments = [sql`updated_at = now()`, sql`addresses_revision = addresses_revision + 1`];
  if (options.clearPendingDirections) fragments.push(sql`pending_directions = NULL`);
  return fragments;
}

function abortUnlessVerifiedCount(expectedCount: number): SQL {
  return sql`SELECT 1 / (
    SELECT CASE WHEN count(*) = ${expectedCount} THEN 1 ELSE 0 END FROM verified
  ) AS ok`;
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
    WITH verified AS (
      UPDATE ${customers}
      SET ${sql.join([...setFragments], sql`, `)}
      WHERE ${customers.id} = ${customerId}
        AND ${customers.deletedAt} IS NULL
        AND ${customers.addressesRevision} = ${expectedRevision}
      RETURNING ${customers.id}
    )
    ${abortUnlessVerifiedCount(1)}
  `;
}

/**
 * Verifies both locked merge contacts are still live at the revisions the
 * merge plan was built from, bumping both revisions in the same guarded
 * update and aborting the batch on any drift.
 */
export function guardedPairRevisionUpdateSql(
  first: { id: string; revision: number },
  second: { id: string; revision: number }
): SQL {
  return sql`
    WITH verified AS (
      UPDATE ${customers}
      SET addresses_revision = addresses_revision + 1
      WHERE (
        (${customers.id} = ${first.id}
          AND ${customers.deletedAt} IS NULL
          AND ${customers.addressesRevision} = ${first.revision})
        OR (${customers.id} = ${second.id}
          AND ${customers.deletedAt} IS NULL
          AND ${customers.addressesRevision} = ${second.revision})
      )
      RETURNING ${customers.id}
    )
    ${abortUnlessVerifiedCount(2)}
  `;
}

/** Inserts saved addresses only while the locked customer is live at `revision`. */
export function guardedAddressInsertSql(
  customerId: string,
  addresses: readonly CustomerAddress[],
  revision: number
): SQL {
  const rows = addresses.map(
    (address) =>
      sql`(${address.id}::uuid, ${customerId}::uuid, ${address.address}::text, ${normalizeAddress(address.address)}::text, ${address.directions}::text, ${address.isDefault}::boolean)`
  );
  return sql`
    INSERT INTO ${customerAddresses}
      (id, customer_id, address, normalized_address, directions, is_default)
    SELECT v.id, v.customer_id, v.address, v.normalized_address, v.directions, v.is_default
    FROM (VALUES ${sql.join(rows, sql`, `)}) AS v(
      id, customer_id, address, normalized_address, directions, is_default
    )
    WHERE ${addressWriteGuard(customerId, revision)}
  `;
}
