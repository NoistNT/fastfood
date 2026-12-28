-- ============================================================
-- dev-seed-minimal · FastFood minimal representative seed
-- Requires the schema (scripts/sql/dev-reset.sql).
-- Covers: admin/staff/delivery roles · staff accounts · customer contacts with
-- phone and saved addresses (How to find it notes) · pickup/delivery ×
-- phone/text/walk-in × cash/transfer × paid/unpaid · contact/delivery
-- snapshots · kitchen notes · status and payment histories.
--
-- Dev/CI only. Public showcase runs scripts/sql/showcase-seed.sql after this.
-- Applied by both `pnpm db:reset` (showcase) and `pnpm db:reset:minimal`
-- (scripts/seed-runner.ts applies this file atomically with the reset and
-- invariant guard).
-- ============================================================

BEGIN;

INSERT INTO public.roles (id, name, description) VALUES
  (1,'admin','Administrator'),
  (2,'staff','Staff operations'),
  (3,'delivery','Delivery driver');
SELECT setval(pg_get_serial_sequence('roles','id'), 3);

INSERT INTO public.ingredients (name, unit, price) VALUES
  ('Meat','kg','2.0'),('Cheese','kg','1.2'),('Bread','loaves','1.5');

INSERT INTO public.products (name, description, price) VALUES
  ('Classic Burger','Juicy beef burger with lettuce and tomato','8.99'),
  ('Cheese Burger','Beef burger with cheese','9.99'),
  ('Fries','Crispy french fries','3.99'),
  ('Pizza Margherita','Classic pizza','12.99'),
  ('Caesar Salad','Fresh salad with chicken and caesar dressing','6.99');

INSERT INTO public.product_ingredients VALUES
  (1,1),(1,2),(1,3),
  (2,1),(2,2),(2,3),
  (4,2),(4,3),
  (5,1),(5,2),(5,3);
SELECT setval(pg_get_serial_sequence('products','id'),    (SELECT MAX(id) FROM public.products));
SELECT setval(pg_get_serial_sequence('ingredients','id'), (SELECT MAX(id) FROM public.ingredients));

-- Demo passwords: john.doe@example.com / AdminDemo2026,
-- bob.brown@example.com / StaffDemo2026.
INSERT INTO public.users (name, email, password_hash) VALUES
  ('John Doe','john.doe@example.com','$2b$10$J7R7U8YK36bQ6NKsluu50ecBcDIxUZdX8OJ8QJHIPLOINvuYxBAcO'),
  ('Bob Brown','bob.brown@example.com','$2b$10$6sYp5O.ZX6SDWgQ.BunLCuQUgzuiS7nEOaLLg9I/mlNuqdXvHb.IG');

INSERT INTO public.user_roles VALUES
  ((SELECT id FROM public.users WHERE email='john.doe@example.com'), 1),
  ((SELECT id FROM public.users WHERE email='bob.brown@example.com'), 2);

INSERT INTO public.customers (id, name, phone_number) VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','jane smith','5491133333333'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','alice johnson','5491144444444');

INSERT INTO public.customer_addresses (id, customer_id, address, normalized_address, directions, is_default) VALUES
  ('a0000000-0000-4000-8000-000000000001','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Av. Siempre Viva 742, Buenos Aires','av siempre viva 742 buenos aires','Portón verde, tocar timbre 3',true),
  ('a0000000-0000-4000-8000-000000000002','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   'Calle Falsa 123, Buenos Aires','calle falsa 123 buenos aires','Depto 2°B, dejar en portería',true);

INSERT INTO public.orders
  (id,customer_id,taken_by_id,delivered_by_id,subtotal,delivery_fee,total,status,order_type,source,payment_method,payment_status,contact_name,contact_phone,delivery_address,delivery_directions,notes,created_at)
VALUES
  ('11111111-1111-4111-8111-111111111111',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   (SELECT id FROM public.users WHERE email='bob.brown@example.com'), NULL,
   '21.97','0.00','21.97','pending','pickup','phone',NULL,'unpaid','jane smith','5491133333333','','','Llamó para retirar a las 20:30',
   GREATEST(date_trunc('day', now()), now() - interval '3 hours') + interval '1 minute'),
  ('22222222-2222-4222-8222-222222222222',
   'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   (SELECT id FROM public.users WHERE email='john.doe@example.com'), NULL,
   '16.98',NULL,'16.98','preparing','delivery','text','transfer','paid','alice johnson','5491144444444',
   'Calle Falsa 123, Buenos Aires','Depto 2°B, dejar en portería','',
   GREATEST(date_trunc('day', now()), now() - interval '2 hours') + interval '2 minutes'),
  ('33333333-3333-4333-8333-333333333333',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   (SELECT id FROM public.users WHERE email='bob.brown@example.com'), NULL,
   '8.99','0.00','8.99','completed','pickup','walk_in','cash','paid','jane smith','5491133333333','','','',
   GREATEST(date_trunc('day', now()), now() - interval '5 hours') + interval '3 minutes');

INSERT INTO public.order_item (order_id, product_id, unit_price, quantity) VALUES
  ('11111111-1111-4111-8111-111111111111',1,'8.99',2),
  ('11111111-1111-4111-8111-111111111111',3,'3.99',1),
  ('22222222-2222-4222-8222-222222222222',4,'12.99',1),
  ('22222222-2222-4222-8222-222222222222',3,'3.99',1),
  ('33333333-3333-4333-8333-333333333333',1,'8.99',1);

INSERT INTO public.order_status_history (order_id, status, changed_by_id, created_at) VALUES
  ('11111111-1111-4111-8111-111111111111','pending',   (SELECT taken_by_id FROM public.orders WHERE id='11111111-1111-4111-8111-111111111111'), (SELECT created_at FROM public.orders WHERE id='11111111-1111-4111-8111-111111111111')),
  ('22222222-2222-4222-8222-222222222222','pending',   (SELECT taken_by_id FROM public.orders WHERE id='22222222-2222-4222-8222-222222222222'), (SELECT created_at FROM public.orders WHERE id='22222222-2222-4222-8222-222222222222')),
  ('22222222-2222-4222-8222-222222222222','preparing', (SELECT taken_by_id FROM public.orders WHERE id='22222222-2222-4222-8222-222222222222'), (SELECT created_at + interval '1 minute' FROM public.orders WHERE id='22222222-2222-4222-8222-222222222222')),
  ('33333333-3333-4333-8333-333333333333','pending',   (SELECT taken_by_id FROM public.orders WHERE id='33333333-3333-4333-8333-333333333333'), (SELECT created_at FROM public.orders WHERE id='33333333-3333-4333-8333-333333333333')),
  ('33333333-3333-4333-8333-333333333333','preparing', (SELECT taken_by_id FROM public.orders WHERE id='33333333-3333-4333-8333-333333333333'), (SELECT created_at + interval '1 minute' FROM public.orders WHERE id='33333333-3333-4333-8333-333333333333')),
  ('33333333-3333-4333-8333-333333333333','ready',     (SELECT taken_by_id FROM public.orders WHERE id='33333333-3333-4333-8333-333333333333'), (SELECT created_at + interval '2 minutes' FROM public.orders WHERE id='33333333-3333-4333-8333-333333333333')),
  ('33333333-3333-4333-8333-333333333333','completed', (SELECT taken_by_id FROM public.orders WHERE id='33333333-3333-4333-8333-333333333333'), (SELECT created_at + interval '3 minutes' FROM public.orders WHERE id='33333333-3333-4333-8333-333333333333'));

INSERT INTO public.order_payment_history (order_id, payment_status, changed_by_id, created_at)
SELECT id, payment_status, taken_by_id, created_at FROM public.orders;

INSERT INTO public.inventory (ingredient_id, quantity, min_threshold, unit) VALUES
  (1,25,5,'kg'),(2,20,5,'kg'),(3,60,10,'loaves');

COMMIT;
