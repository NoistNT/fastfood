/**
 * Deterministic visual-test seed: resets the dev database to the minimal seed,
 * then shifts every public timestamp column so the DB clock matches the fixed
 * visual clock (`VISUAL_FIXED_NOW`). Screenshots stay identical across days.
 *
 * DESTRUCTIVE: dev/CI branches only (`DB_URL` from `.env.development`).
 */
import { neon } from '@neondatabase/serverless';

import { applySeed, MINIMAL_SEED_FILES } from '@/scripts/seed-runner';
import { logTargetHost } from '@/scripts/sql-apply';

const dbUrl = process.env.DB_URL;
if (!dbUrl) {
  throw new Error('DB_URL is not set — refusing to run without an explicit target');
}

const fixedNowRaw = process.env.VISUAL_FIXED_NOW?.trim();
if (!fixedNowRaw) {
  throw new Error('VISUAL_FIXED_NOW is not set — refusing to seed a no-fixed-clock database');
}
const fixedNow = new Date(fixedNowRaw);
if (Number.isNaN(fixedNow.getTime())) {
  throw new Error(`VISUAL_FIXED_NOW is not a valid date: ${fixedNowRaw}`);
}

logTargetHost('visual-reset', dbUrl);
const sql = neon(dbUrl);

await applySeed(sql, MINIMAL_SEED_FILES);

const [clock] = await sql`SELECT now() AS db_now`;
const dbNow = new Date(String(clock.db_now)).getTime();
const deltaMs = Math.round(fixedNow.getTime() - dbNow);

const timestampColumns = await sql`
  SELECT table_name, column_name
  FROM information_schema.columns
  WHERE table_schema = 'public' AND data_type LIKE 'timestamp%'
  ORDER BY table_name, ordinal_position`;

const columns = timestampColumns as unknown as { table_name: string; column_name: string }[];
if (columns.length > 0) {
  await sql.transaction((txn) =>
    columns.map((column) =>
      txn.query(
        `UPDATE public."${column.table_name}" SET "${column.column_name}" = "${column.column_name}" + (${deltaMs} * interval '1 millisecond')`
      )
    )
  );
}

// Anchor seed orders to exact fixed-clock offsets so baselines never depend
// on the real wall-clock time at which the reset ran.
const timestamp = (minutesAgo: number) =>
  new Date(fixedNow.getTime() - minutesAgo * 60_000).toISOString().slice(0, 19).replace('T', ' ');

const orderTimes = [
  { id: '11111111-1111-4111-8111-111111111111', created: timestamp(180) },
  { id: '22222222-2222-4222-8222-222222222222', created: timestamp(120) },
  { id: '33333333-3333-4333-8333-333333333333', created: timestamp(300) },
];
for (const order of orderTimes) {
  const updated =
    await sql`UPDATE public.orders SET created_at = ${order.created}, updated_at = ${order.created} WHERE id = ${order.id} RETURNING id`;
  if (updated.length !== 1) {
    throw new Error(
      `visual-reset: expected 1 anchored order row for ${order.id}, updated ${updated.length}`
    );
  }
}

const historyTimes = [
  {
    orderId: '11111111-1111-4111-8111-111111111111',
    status: 'pending',
    created: orderTimes[0].created,
  },
  {
    orderId: '22222222-2222-4222-8222-222222222222',
    status: 'pending',
    created: orderTimes[1].created,
  },
  { orderId: '22222222-2222-4222-8222-222222222222', status: 'preparing', created: timestamp(119) },
  {
    orderId: '33333333-3333-4333-8333-333333333333',
    status: 'pending',
    created: orderTimes[2].created,
  },
  { orderId: '33333333-3333-4333-8333-333333333333', status: 'preparing', created: timestamp(299) },
  { orderId: '33333333-3333-4333-8333-333333333333', status: 'ready', created: timestamp(298) },
  { orderId: '33333333-3333-4333-8333-333333333333', status: 'completed', created: timestamp(297) },
];
for (const entry of historyTimes) {
  const updated =
    await sql`UPDATE public.order_status_history SET created_at = ${entry.created} WHERE order_id = ${entry.orderId} AND status = ${entry.status} RETURNING id`;
  if (updated.length !== 1) {
    throw new Error(
      `visual-reset: expected 1 anchored status history row for ${entry.orderId}/${entry.status}, updated ${updated.length}`
    );
  }
}
const [paymentCountRow] =
  await sql`SELECT count(*)::int AS count FROM public.order_payment_history`;
const expectedPaymentUpdates = Number(paymentCountRow.count);
const updatedPayments =
  await sql`UPDATE public.order_payment_history SET created_at = (SELECT created_at FROM public.orders WHERE public.orders.id = public.order_payment_history.order_id) RETURNING id`;
if (updatedPayments.length !== expectedPaymentUpdates) {
  throw new Error(
    `visual-reset: expected ${expectedPaymentUpdates} anchored payment history rows, updated ${updatedPayments.length}`
  );
}

const rows = await sql`SELECT
  (SELECT count(*)::int FROM public.orders) AS orders,
  (SELECT count(*)::int FROM public.inventory) AS inventory,
  (SELECT max(created_at) FROM public.orders) AS latest_order`;
console.log({ fixedNow: fixedNow.toISOString(), deltaMs, ...rows[0] });
