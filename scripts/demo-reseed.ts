/**
 * Demo reseed: resets the SHOWCASE database to pristine demo content.
 * Runs from .github/workflows/demo-reseed.yml (daily + manual dispatch).
 *
 * SAFETY: SHOWCASE_DB_URL must point ONLY at the showcase Neon branch.
 * Never dev/CI branches (E2E depends on them), never client branches.
 */
import { neon } from '@neondatabase/serverless';

import { applySqlFiles, logTargetHost } from '@/scripts/sql-apply';

const dbUrl = process.env.SHOWCASE_DB_URL;
if (!dbUrl) {
  throw new Error('SHOWCASE_DB_URL is not set — refusing to run without an explicit target');
}

logTargetHost('reseed', dbUrl);
const sql = neon(dbUrl);

await applySqlFiles(sql, [
  'scripts/sql/dev-reset.sql',
  'scripts/sql/dev-seed-minimal.sql',
  'scripts/sql/showcase-seed.sql',
]);

const tables = await sql`SELECT
  (SELECT count(*)::int FROM public.products) AS products,
  (SELECT count(*)::int FROM public.ingredients) AS ingredients,
  (SELECT count(*)::int FROM public.users) AS users,
  (SELECT count(*)::int FROM public.orders) AS orders,
  (SELECT count(*)::int FROM public.customers) AS customers`;
const counts = tables[0] as {
  products: number;
  ingredients: number;
  users: number;
  orders: number;
  customers: number;
};
console.log(
  `showcase after reseed: ${counts.products} products, ${counts.ingredients} ingredients, ${counts.users} users, ${counts.orders} orders, ${counts.customers} customers`
);
