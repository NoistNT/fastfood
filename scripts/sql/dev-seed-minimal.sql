-- ============================================================
-- dev-seed-minimal · FastFood minimal representative seed
-- Requires the R1 schema (scripts/sql/dev-reset.sql).
-- Covers: admin/staff roles · demo user without an operational role ·
-- record-only person · address book · pickup/delivery × phone/text/walk-in ×
-- cash/transfer × paid/unpaid · contact snapshots · status history.
--
-- Dev/CI only. Apply via Neon SQL Editor or:
--   psql -v ON_ERROR_STOP=1 "$DB_URL" -f scripts/sql/dev-reset.sql
--   psql -v ON_ERROR_STOP=1 "$DB_URL" -f scripts/sql/dev-seed-minimal.sql
-- ============================================================

BEGIN;

INSERT INTO public.roles (id, name, description) VALUES
  (1,'admin','Administrator'),
  (2,'staff','Staff operations');
SELECT setval(pg_get_serial_sequence('roles','id'), 2);

INSERT INTO public.ingredients (name, unit, price) VALUES
  ('Meat','kg','2.0'),('Cheese','kg','1.2'),('Bread','loaves','1.5');

INSERT INTO public.products (name, description, price, image_url) VALUES
  ('Classic Burger','Juicy beef burger with lettuce and tomato','8.99',NULL),
  ('Cheese Burger','Beef burger with cheese','9.99',NULL),
  ('Fries','Crispy french fries','3.99',NULL),
  ('Pizza Margherita','Classic pizza','12.99',NULL),
  ('Caesar Salad','Fresh salad with chicken and caesar dressing','6.99',NULL);

INSERT INTO public.product_ingredients VALUES
  (1,1),(1,2),(2,2),(4,2),(5,1),(5,3);
SELECT setval(pg_get_serial_sequence('products','id'),    (SELECT MAX(id) FROM public.products));
SELECT setval(pg_get_serial_sequence('ingredients','id'), (SELECT MAX(id) FROM public.ingredients));

-- Demo passwords: john.doe@example.com / AdminDemo2026,
-- bob.brown@example.com / StaffDemo2026.
-- Jane and Alice are record-only customers with no credentials; they cannot sign in.
INSERT INTO public.users (name, email, password_hash, phone_number) VALUES
  ('John Doe','john.doe@example.com','$2b$10$J7R7U8YK36bQ6NKsluu50ecBcDIxUZdX8OJ8QJHIPLOINvuYxBAcO','5491111111111'),
  ('Bob Brown','bob.brown@example.com','$2b$10$6sYp5O.ZX6SDWgQ.BunLCuQUgzuiS7nEOaLLg9I/mlNuqdXvHb.IG','5491122222222'),
  ('Jane Smith','jane.smith@example.com',NULL,'5491133333333'),
  ('Alice Johnson','alice.johnson@example.com',NULL,'5491144444444');

INSERT INTO public.user_roles VALUES
  ((SELECT id FROM public.users WHERE email='john.doe@example.com'), 1),
  ((SELECT id FROM public.users WHERE email='bob.brown@example.com'), 2);

INSERT INTO public.addresses (user_id, address, notes) VALUES
  ((SELECT id FROM public.users WHERE email='jane.smith@example.com'),
   'Av. Siempre Viva 742, Buenos Aires',
   'Portón verde, tocar timbre 3');

INSERT INTO public.orders
  (id,user_id,taken_by_id,total,status,order_type,source,payment_method,payment_status,contact_name,contact_phone,delivery_address,notes,created_at)
VALUES
  ('11111111-1111-4111-8111-111111111111',
   (SELECT id FROM public.users WHERE email='jane.smith@example.com'),
   (SELECT id FROM public.users WHERE email='bob.brown@example.com'),
   '21.97','pending','pickup','phone','cash','unpaid','Jane Smith','5491133333333','','Llamó para retirar a las 20:30',
   now() - interval '3 hours'),
  ('22222222-2222-4222-8222-222222222222',
   (SELECT id FROM public.users WHERE email='alice.johnson@example.com'),
   (SELECT id FROM public.users WHERE email='john.doe@example.com'),
   '16.98','preparing','delivery','text','transfer','paid','Alice Johnson','5491144444444',
   'Calle Falsa 123, Buenos Aires','Depto 2°B, dejar en portería',
   now() - interval '2 hours'),
  ('33333333-3333-4333-8333-333333333333',
   (SELECT id FROM public.users WHERE email='jane.smith@example.com'),
   (SELECT id FROM public.users WHERE email='bob.brown@example.com'),
   '8.99','completed','pickup','walk_in','cash','paid','Jane Smith','5491133333333','','',
   now() - interval '5 hours');

INSERT INTO public.order_item (order_id, product_id, quantity) VALUES
  ('11111111-1111-4111-8111-111111111111',1,2),
  ('11111111-1111-4111-8111-111111111111',3,1),
  ('22222222-2222-4222-8222-222222222222',4,1),
  ('22222222-2222-4222-8222-222222222222',3,1),
  ('33333333-3333-4333-8333-333333333333',1,1);

INSERT INTO public.order_status_history (order_id, status, created_at) VALUES
  ('11111111-1111-4111-8111-111111111111','pending',   now() - interval '3 hours'),
  ('22222222-2222-4222-8222-222222222222','pending',   now() - interval '2 hours'),
  ('22222222-2222-4222-8222-222222222222','preparing', now() - interval '30 minutes'),
  ('33333333-3333-4333-8333-333333333333','pending',   now() - interval '5 hours'),
  ('33333333-3333-4333-8333-333333333333','preparing', now() - interval '4 hours 30 minutes'),
  ('33333333-3333-4333-8333-333333333333','ready',     now() - interval '4 hours'),
  ('33333333-3333-4333-8333-333333333333','completed', now() - interval '3 hours 30 minutes');

INSERT INTO public.inventory (ingredient_id, quantity, min_threshold, unit) VALUES
  (1,25,5,'kg'),(2,20,5,'kg'),(3,60,10,'loaves');

COMMIT;
