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
}

/**
 * Verifies the domain invariants the demo/app relies on after seeding.
 * Throws with the failing invariant names/counts so reset and demo-reseed
 * workflows stop before publishing a broken database.
 */
export async function assertSeedInvariants(sql: SqlClient): Promise<SeedInvariantCounts> {
  const [counts] = (await sql`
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
      ) AS "statusHistoryMismatch"
  `) as unknown as SeedInvariantCounts[];

  const failures = Object.entries(counts).filter(([, value]) => Number(value) > 0);
  if (failures.length > 0) {
    const detail = failures.map(([name, value]) => `${name}=${value}`).join(', ');
    throw new Error(`Seed invariant check failed: ${detail}`);
  }
  console.log('seed invariants: OK');
  return counts;
}

export async function applySeed(sql: SqlClient, files: string[]) {
  await applySqlFiles(sql, files);
  await assertSeedInvariants(sql);
}
