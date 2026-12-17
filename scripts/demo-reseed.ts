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

await applySqlFiles(sql, ['scripts/sql/dev-reset.sql', 'scripts/sql/dev-seed-minimal.sql']);

const tables = await sql`SELECT count(*) AS n FROM public.products`;
console.log(`products after reseed: ${(tables[0] as { n: number }).n}`);
