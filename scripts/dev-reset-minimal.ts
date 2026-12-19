/**
 * Minimal dev/CI reset: drops and recreates the schema from the canonical SQL
 * pair and applies the minimal seed only. Used by tests, CI E2E, and visual
 * baselines; local interactive development defaults to `pnpm db:reset`
 * (minimal + showcase).
 *
 * DESTRUCTIVE: dev/CI branches only — never run against production.
 */
import { neon } from '@neondatabase/serverless';

import { applySeed, MINIMAL_SEED_FILES } from '@/scripts/seed-runner';
import { logTargetHost } from '@/scripts/sql-apply';

const dbUrl = process.env.DB_URL;
if (!dbUrl) {
  throw new Error('DB_URL is not set — refusing to run without an explicit target');
}

logTargetHost('dev-reset-minimal', dbUrl);
const sql = neon(dbUrl);

await applySeed(sql, MINIMAL_SEED_FILES);

const rows = await sql`SELECT
  (SELECT count(*)::int FROM public.customers) AS customers,
  (SELECT count(*)::int FROM public.users) AS users,
  (SELECT count(*)::int FROM public.orders) AS orders`;
console.log(rows);
