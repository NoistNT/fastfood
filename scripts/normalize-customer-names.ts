/**
 * One-off data normalization: rewrites stored customer/contact names to the
 * current lowercase rule (`normalizeCustomerName`). Idempotent: only rows
 * whose stored value differs from the normalized value are updated. Display
 * layers apply Title Case at render time.
 */
import { neon } from '@neondatabase/serverless';

import { normalizeCustomerName } from '@/modules/customers/name';
import { logTargetHost } from '@/scripts/sql-apply';

const dbUrl = process.env.DB_URL;
if (!dbUrl) {
  throw new Error('DB_URL is not set — refusing to run without an explicit target');
}

logTargetHost('normalize-customer-names', dbUrl);
const sql = neon(dbUrl);

const customers = (await sql`SELECT id, name FROM public.customers ORDER BY id`) as {
  id: string;
  name: string;
}[];
let customersUpdated = 0;
for (const row of customers) {
  const normalized = normalizeCustomerName(row.name);
  if (normalized === row.name) continue;
  await sql`UPDATE public.customers SET name = ${normalized} WHERE id = ${row.id}`;
  customersUpdated += 1;
}

const orders = (await sql`
  SELECT id, contact_name FROM public.orders
  WHERE contact_name <> ''
  ORDER BY id
`) as {
  id: string;
  contact_name: string;
}[];
let ordersUpdated = 0;
for (const row of orders) {
  const normalized = normalizeCustomerName(row.contact_name);
  if (normalized === row.contact_name) continue;
  await sql`UPDATE public.orders SET contact_name = ${normalized} WHERE id = ${row.id}`;
  ordersUpdated += 1;
}

console.log(
  `names normalized: ${customersUpdated} of ${customers.length} customers, ${ordersUpdated} of ${orders.length} orders updated`
);
