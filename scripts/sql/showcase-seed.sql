-- ============================================================
-- showcase-seed · FastFood public showcase history, menu & delivery
-- Requires schemas + data from scripts/sql/dev-reset.sql and
-- scripts/sql/dev-seed-minimal.sql. Applied only by the showcase
-- reseed (scripts/demo-reseed.ts) and local `pnpm db:reset` / `db:reset:showcase`;
-- CI/E2E/visual keeps the minimal seed (`pnpm db:reset:minimal`).
--
-- Adds ~60 days of deterministic order history (Reports/forecast),
-- an expanded menu + inventory with low/out-of-stock alerts, extra
-- customers with saved addresses and How to find it notes, three demo
-- delivery drivers with assigned active and completed orders,
-- actor-attributed status/payment histories, and fresh live orders.
-- ============================================================

BEGIN;

-- Extra customer contacts (showcase-only).
INSERT INTO public.customers (id, name, phone_number) VALUES
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','carlos gómez','5491155550001'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','maría fernández','5491155550002'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','diego lópez','5491155550003'),
  ('ffffffff-ffff-4fff-8fff-ffffffffffff','sofía martínez','5491155550004'),
  ('99999999-9999-4999-8999-999999999991','lucía romero','5491155550005'),
  ('99999999-9999-4999-8999-999999999992','martín álvarez','5491155550006')
ON CONFLICT (id) DO NOTHING;

-- Extra customers' usual saved addresses + How to find it notes (showcase-only).
INSERT INTO public.customer_addresses (id, customer_id, address, normalized_address, directions, is_default) VALUES
  ('a0000000-0000-4000-8000-000000000003','cccccccc-cccc-4ccc-8ccc-cccccccccccc','Av. Cabildo 2450, Buenos Aires','av cabildo 2450 buenos aires','Timbre 2, dejar en recepción',true),
  ('a0000000-0000-4000-8000-000000000004','dddddddd-dddd-4ddd-8ddd-dddddddddddd','Sarmiento 1280, Buenos Aires','sarmiento 1280 buenos aires','Tocar timbre 4B',true),
  ('a0000000-0000-4000-8000-000000000005','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','Belgrano 780, Avellaneda','belgrano 780 avellaneda','Portón azul',true),
  ('a0000000-0000-4000-8000-000000000006','ffffffff-ffff-4fff-8fff-ffffffffffff','Mitre 512, Lanús','mitre 512 lanus','Casa con rejas verdes, llamar al llegar',true),
  ('a0000000-0000-4000-8000-000000000007','99999999-9999-4999-8999-999999999991','Florida 930, Vicente López','florida 930 vicente lopez','Timbre 1A, dejar en portería',true),
  ('a0000000-0000-4000-8000-000000000008','99999999-9999-4999-8999-999999999992','Rivadavia 4120, Buenos Aires','rivadavia 4120 buenos aires','Torre B, llamar antes de subir',true)
ON CONFLICT (id) DO NOTHING;

-- A couple of customers keep a second non-usual saved address (showcase-only),
-- so usual-first saved-address selection has real data to show.
INSERT INTO public.customer_addresses (id, customer_id, address, normalized_address, directions, is_default) VALUES
  ('a0000000-0000-4000-8000-000000000009','cccccccc-cccc-4ccc-8ccc-cccccccccccc','Av. Santa Fe 1850, Buenos Aires','av santa fe 1850 buenos aires','Piso 4, oficina 2',false),
  ('a0000000-0000-4000-8000-000000000010','99999999-9999-4999-8999-999999999992','Jujuy 640, Buenos Aires','jujuy 640 buenos aires','Casa con portón negro',false)
ON CONFLICT (id) DO NOTHING;

-- Demo delivery drivers (password: DeliveryDemo2026).
INSERT INTO public.users (id, name, email, password_hash) VALUES
  ('d0000000-0000-4000-8000-000000000001','Dana Driver','dana.driver@example.com','$2b$10$e6l7b5T/PdQSH9jN415WVO0jtFamWft29KN0ysyNYK1EP2XQi0MPq'),
  ('d0000000-0000-4000-8000-000000000002','Leo Rossi','leo.driver@example.com','$2b$10$e6l7b5T/PdQSH9jN415WVO0jtFamWft29KN0ysyNYK1EP2XQi0MPq'),
  ('d0000000-0000-4000-8000-000000000003','Maya Chen','maya.driver@example.com','$2b$10$e6l7b5T/PdQSH9jN415WVO0jtFamWft29KN0ysyNYK1EP2XQi0MPq');

INSERT INTO public.user_roles (user_id, role_id)
SELECT u.id, r.id
FROM public.users u
JOIN public.roles r ON r.name = 'delivery'
WHERE u.id IN (
  'd0000000-0000-4000-8000-000000000001',
  'd0000000-0000-4000-8000-000000000002',
  'd0000000-0000-4000-8000-000000000003'
);

-- Expanded ingredient catalog.
INSERT INTO public.ingredients (id, name, unit, price) VALUES
  (4,'Tomato','kg','0.90'),
  (5,'Lettuce','kg','0.70'),
  (6,'Onion','kg','0.50'),
  (7,'Pickles','kg','1.10'),
  (8,'Bacon','kg','2.80'),
  (9,'Chicken','kg','2.40'),
  (10,'Flour','kg','0.60'),
  (11,'Tomato sauce','L','1.20'),
  (12,'Mozzarella','kg','1.80'),
  (13,'Pepperoni','kg','2.60'),
  (14,'Potatoes','kg','0.55'),
  (15,'Milk','L','0.80'),
  (16,'Ice cream','L','2.10'),
  (17,'Coffee beans','kg','4.50'),
  (18,'Cola syrup','L','1.30'),
  (19,'Paper wrap','pack','0.40'),
  (20,'Cheddar','kg','2.00'),
  (21,'Parmesan','kg','2.80'),
  (22,'Blue cheese','kg','2.60'),
  (23,'Jalapeños','kg','1.40');
SELECT setval(pg_get_serial_sequence('ingredients','id'), (SELECT MAX(id) FROM public.ingredients));

-- Expanded menu.
INSERT INTO public.products (id, name, description, price, available) VALUES
  (6,'Bacon Burger','Smoky bacon, cheese and pickles on a toasted bun','11.49',true),
  (7,'Chicken Burger','Crispy chicken with lettuce, tomato and mayo','10.49',true),
  (8,'Veggie Burger','Grilled veggie patty with cheese, lettuce and tomato','9.49',true),
  (9,'Double Cheese Burger','Two beef patties with double cheese and pickles','13.49',true),
  (10,'Pepperoni Pizza','Stone-baked pizza with pepperoni and mozzarella','14.99',true),
  (11,'Four Cheese Pizza','Mozzarella, cheddar, parmesan and blue cheese blend','13.99',true),
  (12,'Chicken Wings','Crispy wings with house buffalo sauce','9.99',true),
  (13,'Onion Rings','Golden battered onion rings','4.99',true),
  (14,'Loaded Fries','Fries topped with cheese sauce and bacon bits','6.49',true),
  (15,'Milkshake','Thick vanilla milkshake made with real ice cream','5.49',true),
  (16,'Iced Coffee','Cold brew with milk over ice','3.99',true),
  (17,'Cola','Chilled cola served with ice','2.49',true),
  (18,'Garden Salad','Lettuce, tomato and onion with citrus dressing','5.49',true),
  (19,'Chicken Salad','Grilled chicken over greens with tomato','8.49',true),
  (20,'Family Combo','Two burgers, large fries, salad and two colas','29.99',true),
  (21,'Spicy Jalapeño Burger','Limited fiery burger with jalapeños (seasonal)','11.99',false);
SELECT setval(pg_get_serial_sequence('products','id'), (SELECT MAX(id) FROM public.products));

INSERT INTO public.product_ingredients (product_id, ingredient_id) VALUES
  (3,14),
  (4,10),(4,11),(4,12),
  (5,5),
  (6,1),(6,2),(6,3),(6,8),(6,7),
  (7,9),(7,5),(7,4),(7,3),
  (8,3),(8,2),(8,4),(8,5),(8,6),
  (9,1),(9,2),(9,3),(9,7),
  (10,10),(10,11),(10,12),(10,13),
  (11,10),(11,11),(11,12),(11,20),(11,21),(11,22),
  (12,9),
  (13,6),(13,10),
  (14,14),(14,2),(14,8),
  (15,15),(15,16),
  (16,17),(16,15),
  (17,18),
  (18,5),(18,4),(18,6),
  (19,9),(19,5),(19,4),
  (20,1),(20,2),(20,3),(20,4),(20,5),(20,6),(20,14),(20,18),
  (21,1),(21,2),(21,3),(21,4),(21,6),(21,23);

-- Inventory variety (with a few low/out rows for alerts).
INSERT INTO public.inventory (ingredient_id, quantity, min_threshold, unit) VALUES
  (4,18,5,'kg'),
  (5,4,4,'kg'),
  (6,22,5,'kg'),
  (7,2,3,'kg'),
  (8,9,3,'kg'),
  (9,14,4,'kg'),
  (10,40,10,'kg'),
  (11,24,6,'L'),
  (12,8,4,'kg'),
  (13,0,2,'kg'),
  (14,55,12,'kg'),
  (15,16,5,'L'),
  (16,6,3,'L'),
  (17,5,2,'kg'),
  (18,3,2,'L'),
  (19,120,30,'pack'),
  (20,8,3,'kg'),
  (21,5,2,'kg'),
  (22,2,3,'kg'),
  (23,0,2,'kg');

-- Make the minimal delivery order showcase-ready too.
UPDATE public.orders
SET delivery_fee = 3.00,
    total = subtotal + 3.00,
    delivered_by_id = 'd0000000-0000-4000-8000-000000000001',
    updated_at = now()
WHERE id = '22222222-2222-4222-8222-222222222222';

-- ~60 days of deterministic order history.
CREATE TEMP TABLE showcase_orders_seed ON COMMIT DROP AS
WITH base AS (
  SELECT
    md5('showcase-order-' || d || '-' || s)::uuid AS id,
    d,
    s,
    date_trunc('day', now())
      - (d || ' days')::interval
      + CASE WHEN s = 1 THEN interval '12 hours 30 minutes' ELSE interval '19 hours 15 minutes' END AS created_at,
    CASE ((d + s) % 8)
      WHEN 0 THEN 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid
      WHEN 1 THEN 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid
      WHEN 2 THEN 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'::uuid
      WHEN 3 THEN 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'::uuid
      WHEN 4 THEN 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid
      WHEN 5 THEN 'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid
      WHEN 6 THEN '99999999-9999-4999-8999-999999999991'::uuid
      ELSE '99999999-9999-4999-8999-999999999992'::uuid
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
    END AS taken_by_id,
    CASE WHEN (d + s) % 2 = 0
      THEN (SELECT id FROM public.users WHERE email = 'john.doe@example.com')
      ELSE (SELECT id FROM public.users WHERE email = 'bob.brown@example.com')
    END AS staff_actor_id
  FROM generate_series(1, 60) AS d
  CROSS JOIN generate_series(1, 2) AS s
  WHERE s = 1
     OR (d <= 30 AND d % 2 = 0)
     OR (d > 30 AND d % 4 = 0)
)
SELECT
  b.*,
  CASE
    WHEN b.status = 'completed'::order_status AND b.order_type = 'delivery'::order_type THEN
      CASE ((b.d % 5 + b.s) % 3)
        WHEN 0 THEN 'd0000000-0000-4000-8000-000000000001'::uuid
        WHEN 1 THEN 'd0000000-0000-4000-8000-000000000002'::uuid
        ELSE 'd0000000-0000-4000-8000-000000000003'::uuid
      END
    ELSE NULL
  END AS delivered_by_id,
  CASE
    WHEN b.status = 'completed'::order_status AND b.order_type = 'delivery'::order_type
      THEN (2.50 + (b.d % 4) * 0.50)::numeric(10,2)
    ELSE NULL
  END AS delivery_fee
FROM base b;

CREATE TEMP TABLE showcase_order_items_seed ON COMMIT DROP AS
SELECT
  o.id AS order_id,
  p.id AS product_id,
  p.price,
  ((o.d + o.s) % 2) + 1 AS quantity
FROM showcase_orders_seed o
JOIN public.products p ON p.id = (((o.d * 3 + o.s) % 21) + 1)
UNION ALL
SELECT
  o.id,
  p.id,
  p.price,
  1
FROM showcase_orders_seed o
JOIN public.products p ON p.id = (((o.d * 5 + o.s + 4) % 21) + 1)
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
  delivery_directions,
  notes,
  created_at,
  updated_at
)
SELECT
  s.id,
  s.customer_id,
  s.taken_by_id,
  s.delivered_by_id,
  t.total,
  CASE WHEN s.order_type = 'delivery'::order_type THEN s.delivery_fee ELSE 0.00 END,
  CASE
    WHEN s.order_type = 'delivery'::order_type AND s.delivery_fee IS NOT NULL
      THEN t.total + s.delivery_fee
    ELSE t.total
  END,
  s.status,
  s.order_type,
  s.source,
  CASE
    WHEN s.status = 'cancelled'::order_status OR s.payment_status = 'unpaid'::payment_status
      THEN NULL
    ELSE s.payment_method
  END,
  CASE WHEN s.status = 'cancelled'::order_status THEN 'unpaid'::payment_status ELSE s.payment_status END,
  c.name,
  COALESCE(c.phone_number, ''),
  CASE WHEN s.order_type = 'delivery'::order_type THEN COALESCE(
    (SELECT ca.address FROM public.customer_addresses ca
     WHERE ca.customer_id = c.id
     ORDER BY ca.is_default DESC, ca.created_at ASC, ca.id ASC
     LIMIT 1), '') ELSE '' END,
  CASE WHEN s.order_type = 'delivery'::order_type THEN COALESCE(
    (SELECT ca.directions FROM public.customer_addresses ca
     WHERE ca.customer_id = c.id
     ORDER BY ca.is_default DESC, ca.created_at ASC, ca.id ASC
     LIMIT 1), '') ELSE '' END,
  '',
  s.created_at,
  s.created_at + interval '40 minutes'
FROM showcase_orders_seed s
JOIN public.customers c ON c.id = s.customer_id
JOIN showcase_order_totals t ON t.order_id = s.id;

INSERT INTO public.order_item (order_id, product_id, unit_price, quantity)
SELECT order_id, product_id, price, quantity
FROM showcase_order_items_seed;

INSERT INTO public.order_status_history (order_id, status, changed_by_id, created_at, updated_at)
SELECT id, 'pending'::order_status, taken_by_id, created_at, created_at
FROM showcase_orders_seed;

INSERT INTO public.order_status_history (order_id, status, changed_by_id, created_at, updated_at)
SELECT id, 'preparing'::order_status, staff_actor_id, created_at + interval '10 minutes', created_at + interval '10 minutes'
FROM showcase_orders_seed
WHERE status = 'completed'::order_status;

INSERT INTO public.order_status_history (order_id, status, changed_by_id, created_at, updated_at)
SELECT id, 'ready'::order_status, staff_actor_id, created_at + interval '25 minutes', created_at + interval '25 minutes'
FROM showcase_orders_seed
WHERE status = 'completed'::order_status;

INSERT INTO public.order_status_history (order_id, status, changed_by_id, created_at, updated_at)
SELECT
  id,
  status,
  CASE
    WHEN status = 'completed'::order_status AND order_type = 'delivery'::order_type THEN delivered_by_id
    WHEN status = 'cancelled'::order_status THEN (SELECT id FROM public.users WHERE email = 'john.doe@example.com')
    ELSE taken_by_id
  END,
  CASE WHEN status = 'cancelled'::order_status THEN created_at + interval '20 minutes' ELSE created_at + interval '35 minutes' END,
  CASE WHEN status = 'cancelled'::order_status THEN created_at + interval '20 minutes' ELSE created_at + interval '35 minutes' END
FROM showcase_orders_seed
WHERE status IN ('completed'::order_status, 'cancelled'::order_status);

INSERT INTO public.order_payment_history (order_id, payment_status, changed_by_id, created_at)
SELECT id, 'unpaid'::payment_status, taken_by_id, created_at
FROM showcase_orders_seed;

INSERT INTO public.order_payment_history (order_id, payment_status, changed_by_id, created_at)
SELECT id, 'paid'::payment_status, staff_actor_id, created_at + interval '15 minutes'
FROM showcase_orders_seed
WHERE status <> 'cancelled'::order_status AND payment_status = 'paid'::payment_status;

-- Fresh recent orders across kitchen/delivery states. `notes` is the kitchen
-- note only; driver-facing access details are snapshotted from saved-address
-- directions above (How to find it). Unpaid orders keep payment_method NULL.
CREATE TEMP TABLE showcase_live_orders ON COMMIT DROP AS
SELECT * FROM (VALUES
  (1, 18, 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'::uuid, 'pending'::order_status, 'delivery'::order_type, 'phone'::order_source, NULL::payment_method, 'unpaid'::payment_status, 'bob.brown@example.com', 'd0000000-0000-4000-8000-000000000001'::uuid, 3.50::numeric(10,2), 'Salsa extra aparte'),
  (2, 42, 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'::uuid, 'preparing'::order_status, 'delivery'::order_type, 'text'::order_source, 'transfer'::payment_method, 'paid'::payment_status, 'john.doe@example.com', 'd0000000-0000-4000-8000-000000000001'::uuid, 3.00::numeric(10,2), ''),
  (3, 75, 'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid, 'ready'::order_status, 'delivery'::order_type, 'phone'::order_source, NULL::payment_method, 'unpaid'::payment_status, 'bob.brown@example.com', 'd0000000-0000-4000-8000-000000000001'::uuid, 3.50::numeric(10,2), 'Sin pickles'),
  (4, 55, 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid, 'preparing'::order_status, 'delivery'::order_type, 'text'::order_source, NULL::payment_method, 'unpaid'::payment_status, 'john.doe@example.com', 'd0000000-0000-4000-8000-000000000002'::uuid, 2.50::numeric(10,2), ''),
  (5, 35, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, 'ready'::order_status, 'pickup'::order_type, 'walk_in'::order_source, 'cash'::payment_method, 'paid'::payment_status, 'bob.brown@example.com', NULL::uuid, 0.00::numeric(10,2), 'Para llevar'),
  (6, 12, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid, 'pending'::order_status, 'pickup'::order_type, 'phone'::order_source, NULL::payment_method, 'unpaid'::payment_status, 'john.doe@example.com', NULL::uuid, 0.00::numeric(10,2), ''),
  (7, 240, '99999999-9999-4999-8999-999999999991'::uuid, 'completed'::order_status, 'delivery'::order_type, 'phone'::order_source, 'transfer'::payment_method, 'paid'::payment_status, 'bob.brown@example.com', 'd0000000-0000-4000-8000-000000000003'::uuid, 3.00::numeric(10,2), ''),
  (8, 130, '99999999-9999-4999-8999-999999999992'::uuid, 'cancelled'::order_status, 'delivery'::order_type, 'text'::order_source, NULL::payment_method, 'unpaid'::payment_status, 'john.doe@example.com', NULL::uuid, NULL::numeric(10,2), ''),
  (9, 25, 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'::uuid, 'preparing'::order_status, 'pickup'::order_type, 'walk_in'::order_source, 'cash'::payment_method, 'paid'::payment_status, 'bob.brown@example.com', NULL::uuid, 0.00::numeric(10,2), 'Sin orégano'),
  (10, 6, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid, 'pending'::order_status, 'delivery'::order_type, 'phone'::order_source, NULL::payment_method, 'unpaid'::payment_status, 'john.doe@example.com', 'd0000000-0000-4000-8000-000000000002'::uuid, 2.50::numeric(10,2), 'Sin cebolla')
) AS v(n, minutes_ago, customer_id, status, order_type, source, payment_method, payment_status, taken_by_email, driver_id, delivery_fee, notes);

CREATE TEMP TABLE showcase_live_order_items ON COMMIT DROP AS
WITH raw(n, product_id, quantity) AS (VALUES
  (1, 6, 1), (1, 14, 1), (1, 17, 1),
  (2, 10, 1), (2, 17, 2),
  (3, 7, 2), (3, 3, 1),
  (4, 9, 1), (4, 13, 1),
  (5, 2, 1), (5, 3, 1),
  (6, 20, 1),
  (7, 11, 1), (7, 18, 1),
  (8, 12, 1),
  (9, 4, 1), (9, 17, 1),
  (10, 8, 1), (10, 16, 1)
)
SELECT
  md5('showcase-live-order-' || raw.n)::uuid AS order_id,
  p.id AS product_id,
  p.price,
  raw.quantity
FROM raw
JOIN public.products p ON p.id = raw.product_id;

CREATE TEMP TABLE showcase_live_order_totals ON COMMIT DROP AS
SELECT order_id, round(sum(price * quantity), 2) AS total
FROM showcase_live_order_items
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
  delivery_directions,
  notes,
  created_at,
  updated_at
)
SELECT
  md5('showcase-live-order-' || live.n)::uuid,
  live.customer_id,
  u.id,
  live.driver_id,
  t.total,
  live.delivery_fee,
  CASE WHEN live.delivery_fee IS NOT NULL THEN t.total + live.delivery_fee ELSE t.total END,
  live.status,
  live.order_type,
  live.source,
  live.payment_method,
  live.payment_status,
  c.name,
  COALESCE(c.phone_number, ''),
  CASE WHEN live.order_type = 'delivery'::order_type THEN COALESCE(
    (SELECT ca.address FROM public.customer_addresses ca
     WHERE ca.customer_id = c.id
     ORDER BY ca.is_default DESC, ca.created_at ASC, ca.id ASC
     LIMIT 1), '') ELSE '' END,
  CASE WHEN live.order_type = 'delivery'::order_type THEN COALESCE(
    (SELECT ca.directions FROM public.customer_addresses ca
     WHERE ca.customer_id = c.id
     ORDER BY ca.is_default DESC, ca.created_at ASC, ca.id ASC
     LIMIT 1), '') ELSE '' END,
  live.notes,
  now() - (live.minutes_ago || ' minutes')::interval,
  now() - (live.minutes_ago || ' minutes')::interval
FROM showcase_live_orders live
JOIN public.customers c ON c.id = live.customer_id
JOIN public.users u ON u.email = live.taken_by_email
JOIN showcase_live_order_totals t ON t.order_id = md5('showcase-live-order-' || live.n)::uuid;

INSERT INTO public.order_item (order_id, product_id, unit_price, quantity)
SELECT order_id, product_id, price, quantity
FROM showcase_live_order_items;

INSERT INTO public.order_status_history (order_id, status, changed_by_id, created_at, updated_at)
SELECT
  md5('showcase-live-order-' || live.n)::uuid,
  'pending'::order_status,
  u.id,
  now() - (live.minutes_ago || ' minutes')::interval,
  now() - (live.minutes_ago || ' minutes')::interval
FROM showcase_live_orders live
JOIN public.users u ON u.email = live.taken_by_email;

INSERT INTO public.order_status_history (order_id, status, changed_by_id, created_at, updated_at)
SELECT
  md5('showcase-live-order-' || live.n)::uuid,
  'preparing'::order_status,
  u.id,
  now() - ((live.minutes_ago - 5) || ' minutes')::interval,
  now() - ((live.minutes_ago - 5) || ' minutes')::interval
FROM showcase_live_orders live
JOIN public.users u ON u.email = live.taken_by_email
WHERE live.status IN ('preparing'::order_status, 'ready'::order_status, 'completed'::order_status);

INSERT INTO public.order_status_history (order_id, status, changed_by_id, created_at, updated_at)
SELECT
  md5('showcase-live-order-' || live.n)::uuid,
  'ready'::order_status,
  u.id,
  now() - ((live.minutes_ago - 15) || ' minutes')::interval,
  now() - ((live.minutes_ago - 15) || ' minutes')::interval
FROM showcase_live_orders live
JOIN public.users u ON u.email = live.taken_by_email
WHERE live.status IN ('ready'::order_status, 'completed'::order_status);

INSERT INTO public.order_status_history (order_id, status, changed_by_id, created_at, updated_at)
SELECT
  md5('showcase-live-order-' || live.n)::uuid,
  'completed'::order_status,
  live.driver_id,
  now() - ((live.minutes_ago - 30) || ' minutes')::interval,
  now() - ((live.minutes_ago - 30) || ' minutes')::interval
FROM showcase_live_orders live
WHERE live.status = 'completed'::order_status;

INSERT INTO public.order_status_history (order_id, status, changed_by_id, created_at, updated_at)
SELECT
  md5('showcase-live-order-' || live.n)::uuid,
  'cancelled'::order_status,
  (SELECT id FROM public.users WHERE email = 'john.doe@example.com'),
  now() - ((live.minutes_ago - 10) || ' minutes')::interval,
  now() - ((live.minutes_ago - 10) || ' minutes')::interval
FROM showcase_live_orders live
WHERE live.status = 'cancelled'::order_status;

INSERT INTO public.order_payment_history (order_id, payment_status, changed_by_id, created_at)
SELECT
  md5('showcase-live-order-' || live.n)::uuid,
  'unpaid'::payment_status,
  u.id,
  now() - (live.minutes_ago || ' minutes')::interval
FROM showcase_live_orders live
JOIN public.users u ON u.email = live.taken_by_email;

INSERT INTO public.order_payment_history (order_id, payment_status, changed_by_id, created_at)
SELECT
  md5('showcase-live-order-' || live.n)::uuid,
  'paid'::payment_status,
  CASE WHEN live.n % 2 = 0
    THEN (SELECT id FROM public.users WHERE email = 'bob.brown@example.com')
    ELSE (SELECT id FROM public.users WHERE email = 'john.doe@example.com')
  END,
  now() - ((live.minutes_ago - 12) || ' minutes')::interval
FROM showcase_live_orders live
WHERE live.payment_status = 'paid'::payment_status;

-- Showcase stock alerts: Cheese is low, Bread is out; additionally
-- Lettuce/Pickles are low, Pepperoni is out, Blue cheese is low and
-- Jalapeños are out.
UPDATE public.inventory
SET quantity = 3, last_updated = now(), updated_at = now()
WHERE ingredient_id = 2;

UPDATE public.inventory
SET quantity = 0, last_updated = now(), updated_at = now()
WHERE ingredient_id = 3;

COMMIT;
