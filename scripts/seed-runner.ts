import type { NeonQueryFunction } from '@neondatabase/serverless';

import { applySqlFiles } from '@/scripts/sql-apply';

type SqlClient = NeonQueryFunction<false, false>;

export const MINIMAL_SEED_FILES = ['scripts/sql/dev-reset.sql', 'scripts/sql/dev-seed-minimal.sql'];

export const SHOWCASE_SEED_FILES = [...MINIMAL_SEED_FILES, 'scripts/sql/showcase-seed.sql'];

export interface SeedInvariantCounts {
  completedDeliveryMissingDriverOrFee: number;
  readyDeliveryMissingFee: number;
  pickupMissingZeroFee: number;
  assignedDriverNotActiveDelivery: number;
  paymentHistoryMismatch: number;
  statusHistoryMismatch: number;
  orderSubtotalMismatch: number;
  unpaidOrderWithPaymentMethod: number;
  paidOrderMissingPaymentMethod: number;
  customerMultipleDefaultAddresses: number;
  customerAddressesMissingDefault: number;
  deliverySnapshotInconsistent: number;
}

const INVARIANT_KEYS: (keyof SeedInvariantCounts)[] = [
  'completedDeliveryMissingDriverOrFee',
  'readyDeliveryMissingFee',
  'pickupMissingZeroFee',
  'assignedDriverNotActiveDelivery',
  'paymentHistoryMismatch',
  'statusHistoryMismatch',
  'orderSubtotalMismatch',
  'unpaidOrderWithPaymentMethod',
  'paidOrderMissingPaymentMethod',
  'customerMultipleDefaultAddresses',
  'customerAddressesMissingDefault',
  'deliverySnapshotInconsistent',
];

const INVARIANT_COUNTS_SELECT = `
  SELECT
    (
      SELECT count(*)::int FROM public.orders o
      WHERE o.order_type = 'delivery' AND o.status = 'completed'
        AND (o.delivered_by_id IS NULL OR o.delivery_fee IS NULL)
    ) AS "completedDeliveryMissingDriverOrFee",
    (
      SELECT count(*)::int FROM public.orders o
      WHERE o.order_type = 'delivery' AND o.status = 'ready'
        AND o.delivery_fee IS NULL
    ) AS "readyDeliveryMissingFee",
    (
      SELECT count(*)::int FROM public.orders o
      WHERE o.order_type = 'pickup'
        AND (o.delivery_fee IS NULL OR o.delivery_fee <> 0)
    ) AS "pickupMissingZeroFee",
    (
      SELECT count(*)::int FROM public.orders o
      WHERE o.delivered_by_id IS NOT NULL
        AND NOT EXISTS (
          SELECT 1
          FROM public.users u
          JOIN public.user_roles ur ON ur.user_id = u.id
          JOIN public.roles r ON r.id = ur.role_id
          WHERE u.id = o.delivered_by_id
            AND u.deleted_at IS NULL
            AND r.name = 'delivery'
        )
    ) AS "assignedDriverNotActiveDelivery",
    (
      SELECT count(*)::int FROM public.orders o
      LEFT JOIN LATERAL (
        SELECT payment_status FROM public.order_payment_history h
        WHERE h.order_id = o.id
        ORDER BY h.created_at DESC, h.id DESC
        LIMIT 1
      ) last_payment ON true
      WHERE last_payment.payment_status IS DISTINCT FROM o.payment_status
    ) AS "paymentHistoryMismatch",
    (
      SELECT count(*)::int FROM public.orders o
      LEFT JOIN LATERAL (
        SELECT status FROM public.order_status_history h
        WHERE h.order_id = o.id
        ORDER BY h.created_at DESC, h.id DESC
        LIMIT 1
      ) last_status ON true
      WHERE last_status.status IS DISTINCT FROM o.status
    ) AS "statusHistoryMismatch",
    (
      SELECT count(*)::int FROM public.orders o
      LEFT JOIN (
        SELECT order_id, sum(unit_price * quantity) AS computed
        FROM public.order_item
        GROUP BY order_id
      ) items ON items.order_id = o.id
      WHERE o.subtotal <> coalesce(items.computed, 0)
    ) AS "orderSubtotalMismatch",
    (
      SELECT count(*)::int FROM public.orders o
      WHERE o.payment_status = 'unpaid' AND o.payment_method IS NOT NULL
    ) AS "unpaidOrderWithPaymentMethod",
    (
      SELECT count(*)::int FROM public.orders o
      WHERE o.payment_status = 'paid' AND o.payment_method IS NULL
    ) AS "paidOrderMissingPaymentMethod",
    (
      SELECT count(*)::int FROM (
        SELECT customer_id
        FROM public.customer_addresses
        WHERE is_default
        GROUP BY customer_id
        HAVING count(*) > 1
      ) multiple_defaults
    ) AS "customerMultipleDefaultAddresses",
    (
      SELECT count(*)::int FROM public.customers cust
      WHERE EXISTS (
          SELECT 1 FROM public.customer_addresses addr WHERE addr.customer_id = cust.id
        )
        AND NOT EXISTS (
          SELECT 1 FROM public.customer_addresses addr
          WHERE addr.customer_id = cust.id AND addr.is_default
        )
    ) AS "customerAddressesMissingDefault",
    (
      SELECT count(*)::int FROM public.orders ord
      WHERE (
          ord.order_type = 'pickup'
          AND (
            ord.delivery_address <> ''
            OR ord.delivery_directions <> ''
            OR ord.delivery_notes <> ''
          )
        )
        OR (
          ord.order_type = 'delivery'
          AND btrim(ord.delivery_address) = ''
        )
    ) AS "deliverySnapshotInconsistent"
`;

// Same counts evaluated inside the reset transaction; RAISE aborts the whole
// transaction so a broken seed is never committed.
const INVARIANT_GUARD_SQL = `
DO $$
DECLARE
  c record;
BEGIN
  SELECT * INTO c FROM (${INVARIANT_COUNTS_SELECT}) AS counts;
  IF (
    c."completedDeliveryMissingDriverOrFee" + c."readyDeliveryMissingFee" +
    c."pickupMissingZeroFee" + c."assignedDriverNotActiveDelivery" +
    c."paymentHistoryMismatch" + c."statusHistoryMismatch" +
    c."orderSubtotalMismatch" + c."unpaidOrderWithPaymentMethod" +
    c."paidOrderMissingPaymentMethod" + c."customerMultipleDefaultAddresses" +
    c."customerAddressesMissingDefault" + c."deliverySnapshotInconsistent"
  ) > 0 THEN
    RAISE EXCEPTION 'Seed invariant check failed: completedDeliveryMissingDriverOrFee=%, readyDeliveryMissingFee=%, pickupMissingZeroFee=%, assignedDriverNotActiveDelivery=%, paymentHistoryMismatch=%, statusHistoryMismatch=%, orderSubtotalMismatch=%, unpaidOrderWithPaymentMethod=%, paidOrderMissingPaymentMethod=%, customerMultipleDefaultAddresses=%, customerAddressesMissingDefault=%, deliverySnapshotInconsistent=%',
      c."completedDeliveryMissingDriverOrFee", c."readyDeliveryMissingFee",
      c."pickupMissingZeroFee", c."assignedDriverNotActiveDelivery",
      c."paymentHistoryMismatch", c."statusHistoryMismatch",
      c."orderSubtotalMismatch", c."unpaidOrderWithPaymentMethod",
      c."paidOrderMissingPaymentMethod", c."customerMultipleDefaultAddresses",
      c."customerAddressesMissingDefault", c."deliverySnapshotInconsistent";
  END IF;
END $$;
`;

function parseInvariantCounts(row: unknown): SeedInvariantCounts {
  if (!row || typeof row !== 'object') {
    throw new Error('Seed invariant query returned no row');
  }
  const record = row as Record<string, unknown>;
  const counts = {} as SeedInvariantCounts;
  for (const key of INVARIANT_KEYS) {
    const value = record[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      throw new Error(`Seed invariant query returned invalid ${key}: ${String(value)}`);
    }
    counts[key] = value;
  }
  return counts;
}

/**
 * Verifies the domain invariants the demo/app relies on after seeding.
 * Returns typed counts, throwing if the response shape is invalid or any
 * invariant is violated.
 */
export async function assertSeedInvariants(sql: SqlClient): Promise<SeedInvariantCounts> {
  const rows = await sql.query(INVARIANT_COUNTS_SELECT);
  const counts = parseInvariantCounts(Array.isArray(rows) ? rows[0] : null);

  const failures = INVARIANT_KEYS.filter((key) => counts[key] > 0);
  if (failures.length > 0) {
    const detail = failures.map((key) => `${key}=${counts[key]}`).join(', ');
    throw new Error(`Seed invariant check failed: ${detail}`);
  }
  console.log('seed invariants: OK');
  return counts;
}

export async function applySeed(sql: SqlClient, files: string[]) {
  await applySqlFiles(sql, files, [INVARIANT_GUARD_SQL]);
  await assertSeedInvariants(sql);
}
