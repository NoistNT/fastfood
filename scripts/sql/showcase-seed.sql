-- ============================================================
-- showcase-seed · FastFood public showcase history & alerts
-- Requires schemas + data from scripts/sql/dev-reset.sql and
-- scripts/sql/dev-seed-minimal.sql. Applied only by the showcase
-- reseed (scripts/demo-reseed.ts); CI/E2E keeps the minimal seed.
--
-- Adds ~60 days of deterministic order history (for Reports charts
-- and forecast), extra customer contacts, and low/out-of-stock rows.
-- ============================================================

BEGIN;

INSERT INTO public.customers (id, name, phone_number, address, notes) VALUES
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','Carlos Gómez','5491155550001','Av. Cabildo 2450, Buenos Aires','Entregar en portería'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','María Fernández','5491155550002','Sarmiento 1280, Buenos Aires','Tocar timbre 4B'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','Diego López','5491155550003','Belgrano 780, Avellaneda',''),
  ('ffffffff-ffff-4fff-8fff-ffffffffffff','Sofía Martínez','5491155550004','Mitre 512, Lanús','Cliente frecuente')
ON CONFLICT (id) DO NOTHING;

CREATE TEMP TABLE showcase_orders_seed ON COMMIT DROP AS
SELECT
  md5('showcase-order-' || d || '-' || s)::uuid AS id,
  d,
  s,
  date_trunc('day', now())
    - (d || ' days')::interval
    + CASE WHEN s = 1 THEN interval '12 hours 30 minutes' ELSE interval '19 hours 15 minutes' END AS created_at,
  CASE ((d + s) % 6)
    WHEN 0 THEN 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid
    WHEN 1 THEN 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid
    WHEN 2 THEN 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'::uuid
    WHEN 3 THEN 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'::uuid
    WHEN 4 THEN 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid
    ELSE 'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid
  END AS customer_id,
  CASE WHEN (d * 7 + s) % 31 = 0 THEN 'cancelled'::order_status ELSE 'completed'::order_status END AS status,
  CASE WHEN (d + s) % 3 = 0 THEN 'delivery'::order_type ELSE 'pickup'::order_type END AS order_type,
  CASE ((d + s) % 4)
    WHEN 0 THEN 'phone'::order_source
    WHEN 1 THEN 'text'::order_source
    WHEN 2 THEN 'walk_in'::order_source
    ELSE 'other'::order_source
  END AS source,
  CASE WHEN (d + s) % 2 = 0 THEN 'cash'::payment_method ELSE 'transfer'::payment_method END AS payment_method,
  CASE WHEN (d + s) % 5 = 0 THEN 'unpaid'::payment_status ELSE 'paid'::payment_status END AS payment_status,
  CASE WHEN (d + s) % 2 = 0
    THEN (SELECT id FROM public.users WHERE email = 'bob.brown@example.com')
    ELSE (SELECT id FROM public.users WHERE email = 'john.doe@example.com')
  END AS taken_by_id
FROM generate_series(1, 60) AS d
CROSS JOIN generate_series(1, 2) AS s
WHERE s = 1
   OR (d <= 30 AND d % 2 = 0)
   OR (d > 30 AND d % 4 = 0);

CREATE TEMP TABLE showcase_order_items_seed ON COMMIT DROP AS
SELECT
  o.id AS order_id,
  p.id AS product_id,
  p.price,
  ((o.d + o.s) % 2) + 1 AS quantity
FROM showcase_orders_seed o
JOIN public.products p ON p.id = ((o.d + o.s) % 5) + 1
UNION ALL
SELECT
  o.id,
  p.id,
  p.price,
  1
FROM showcase_orders_seed o
JOIN public.products p ON p.id = (((((o.d + o.s) % 5) + 1) % 5) + 1)
WHERE (o.d + o.s) % 3 = 0;

CREATE TEMP TABLE showcase_order_totals ON COMMIT DROP AS
SELECT order_id, round(sum(price * quantity), 2) AS total
FROM showcase_order_items_seed
GROUP BY order_id;

INSERT INTO public.orders (
  id,
  customer_id,
  taken_by_id,
  delivered_by_id,
  subtotal,
  delivery_fee,
  total,
  status,
  order_type,
  source,
  payment_method,
  payment_status,
  contact_name,
  contact_phone,
  delivery_address,
  notes,
  created_at,
  updated_at
)
SELECT
  s.id,
  s.customer_id,
  s.taken_by_id,
  NULL,
  t.total,
  CASE WHEN s.order_type = 'delivery'::order_type THEN 3.00::numeric(10,2) ELSE NULL END,
  CASE WHEN s.order_type = 'delivery'::order_type THEN t.total + 3.00 ELSE t.total END,
  s.status,
  s.order_type,
  s.source,
  s.payment_method,
  CASE WHEN s.status = 'cancelled'::order_status THEN 'unpaid'::payment_status ELSE s.payment_status END,
  c.name,
  COALESCE(c.phone_number, ''),
  CASE WHEN s.order_type = 'delivery'::order_type THEN COALESCE(c.address, '') ELSE '' END,
  CASE WHEN s.order_type = 'delivery'::order_type THEN COALESCE(c.notes, '') ELSE '' END,
  s.created_at,
  s.created_at + interval '40 minutes'
FROM showcase_orders_seed s
JOIN public.customers c ON c.id = s.customer_id
JOIN showcase_order_totals t ON t.order_id = s.id;

INSERT INTO public.order_item (order_id, product_id, quantity)
SELECT order_id, product_id, quantity
FROM showcase_order_items_seed;

INSERT INTO public.order_status_history (order_id, status, changed_by_id, created_at, updated_at)
SELECT id, 'pending'::order_status, taken_by_id, created_at, created_at
FROM showcase_orders_seed;

INSERT INTO public.order_status_history (order_id, status, changed_by_id, created_at, updated_at)
SELECT id, 'preparing'::order_status, taken_by_id, created_at + interval '10 minutes', created_at + interval '10 minutes'
FROM showcase_orders_seed
WHERE status = 'completed'::order_status;

INSERT INTO public.order_status_history (order_id, status, changed_by_id, created_at, updated_at)
SELECT id, 'ready'::order_status, taken_by_id, created_at + interval '25 minutes', created_at + interval '25 minutes'
FROM showcase_orders_seed
WHERE status = 'completed'::order_status;

INSERT INTO public.order_status_history (order_id, status, changed_by_id, created_at, updated_at)
SELECT id, status, taken_by_id, created_at + interval '35 minutes', created_at + interval '35 minutes'
FROM showcase_orders_seed;

INSERT INTO public.order_payment_history (order_id, payment_status, changed_by_id, created_at)
SELECT id, payment_status, taken_by_id, created_at + interval '40 minutes'
FROM showcase_orders_seed;

-- Showcase stock alerts: Cheese is low, Bread is out.
UPDATE public.inventory
SET quantity = 3, last_updated = now(), updated_at = now()
WHERE ingredient_id = 2;

UPDATE public.inventory
SET quantity = 0, last_updated = now(), updated_at = now()
WHERE ingredient_id = 3;

COMMIT;
