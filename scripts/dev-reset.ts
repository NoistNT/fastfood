/**
 * Local dev reset (default): drops the schema and applies the minimal +
 * showcase seeds — the same dataset as the production showcase reseed
 * (drivers, expanded menu/inventory, order history with actor/payment timelines).
 *
 * DESTRUCTIVE: resets the `development` branch to showcase data. Use
 * `pnpm db:reset:minimal` for the minimal seed (tests/CI/E2E/visual).
 */
import { neon } from '@neondatabase/serverless';

import { applySeed, SHOWCASE_SEED_FILES } from '@/scripts/seed-runner';
import { logTargetHost } from '@/scripts/sql-apply';

const dbUrl = process.env.DB_URL;
if (!dbUrl) {
  throw new Error('DB_URL is not set — refusing to run without an explicit target');
}

logTargetHost('dev-reset', dbUrl);
const sql = neon(dbUrl);

await applySeed(sql, SHOWCASE_SEED_FILES);

const rows = await sql`SELECT
  (SELECT count(*)::int FROM public.customers) AS customers,
  (SELECT count(*)::int FROM public.users) AS users,
  (SELECT count(*)::int FROM public.ingredients) AS ingredients,
  (SELECT count(*)::int FROM public.products) AS products,
  (SELECT count(*)::int FROM public.orders) AS orders`;
console.log(rows);
