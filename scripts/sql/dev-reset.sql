-- ============================================================
-- dev-reset · FastFood R1 schema baseline
-- Nuke → recreate. Mirrors db/schema.ts exactly (single source
-- of truth for types lives there; CI applies this file on every
-- PR run against the ci-e2e branch as a drift canary).
--
-- DESTRUCTIVE: dev/CI branches only — never run against prod.
-- Prefer `pnpm db:reset` (showcase) or `pnpm db:reset:minimal` (minimal):
-- both run this file + seed + the transactional invariant guard via
-- scripts/seed-runner.ts.
-- ============================================================

BEGIN;

-- ============ NUKE ============
DROP TABLE IF EXISTS public.inventory_alerts      CASCADE;
DROP TABLE IF EXISTS public.inventory_movements   CASCADE;
DROP TABLE IF EXISTS public.inventory             CASCADE;
DROP TABLE IF EXISTS public.password_reset_tokens CASCADE;
DROP TABLE IF EXISTS public.order_payment_history  CASCADE;
DROP TABLE IF EXISTS public.order_status_history  CASCADE;
DROP TABLE IF EXISTS public.order_item            CASCADE;
DROP TABLE IF EXISTS public.orders                CASCADE;
DROP TABLE IF EXISTS public.customer_addresses    CASCADE;
DROP TABLE IF EXISTS public.customers             CASCADE;
DROP TABLE IF EXISTS public.product_ingredients   CASCADE;
DROP TABLE IF EXISTS public.ingredients           CASCADE;
DROP TABLE IF EXISTS public.products              CASCADE;
DROP TABLE IF EXISTS public.user_roles            CASCADE;
DROP TABLE IF EXISTS public.roles                 CASCADE;
DROP TABLE IF EXISTS public.users                 CASCADE;

DROP TYPE IF EXISTS public.order_status      CASCADE;
DROP TYPE IF EXISTS public.order_type        CASCADE;
DROP TYPE IF EXISTS public.order_source      CASCADE;
DROP TYPE IF EXISTS public.payment_method    CASCADE;
DROP TYPE IF EXISTS public.payment_status    CASCADE;

-- ============ SCHEMA ============
CREATE TYPE order_status    AS ENUM ('pending','preparing','ready','completed','cancelled');
CREATE TYPE order_type      AS ENUM ('pickup','delivery');
CREATE TYPE order_source    AS ENUM ('phone','text','walk_in','other');
CREATE TYPE payment_method  AS ENUM ('cash','transfer');
CREATE TYPE payment_status  AS ENUM ('unpaid','paid');

CREATE TABLE public.users (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" text NOT NULL,
  "email" text UNIQUE,
  "password_hash" text,
  "last_login_at" timestamp,
  "deleted_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX email_idx ON public.users (email);

CREATE TABLE public.roles (
  "id" serial PRIMARY KEY,
  "name" text NOT NULL UNIQUE,
  "description" text
);

CREATE TABLE public.user_roles (
  "user_id" uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  "role_id" integer NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  CONSTRAINT user_roles_user_id_role_id_unique UNIQUE("user_id", "role_id")
);

CREATE TABLE public.customers (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" text NOT NULL,
  "phone_number" text,
  -- Legacy customer notes kept until the first saved address consumes them as directions.
  "pending_directions" text,
  "deleted_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX customers_phone_number_unique_idx
  ON public.customers (phone_number)
  WHERE phone_number IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX customers_name_idx ON public.customers (name);

CREATE TABLE public.customer_addresses (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "customer_id" uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  "address" text NOT NULL,
  "directions" text NOT NULL DEFAULT '',
  "is_default" boolean NOT NULL DEFAULT false,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX customer_addresses_customer_id_idx ON public.customer_addresses (customer_id);
CREATE UNIQUE INDEX customer_addresses_one_default_idx
  ON public.customer_addresses (customer_id)
  WHERE is_default;

CREATE TABLE public.ingredients (
  "id" serial PRIMARY KEY,
  "name" text NOT NULL,
  "unit" text NOT NULL,
  "price" numeric(10,2) NOT NULL,
  "is_available" boolean NOT NULL DEFAULT true,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ingredients_name_unique_idx ON public.ingredients (lower("name"));

CREATE TABLE public.products (
  "id" serial PRIMARY KEY,
  "name" text NOT NULL,
  "description" text,
  "price" numeric(10,2) NOT NULL,
  "available" boolean NOT NULL DEFAULT true,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE public.product_ingredients (
  "product_id" integer NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  "ingredient_id" integer NOT NULL REFERENCES public.ingredients(id) ON DELETE CASCADE
);
CREATE INDEX product_ingredients_product_id_ingredient_id_index
  ON public.product_ingredients (product_id, ingredient_id);

CREATE TABLE public.orders (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "customer_id" uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  "taken_by_id" uuid REFERENCES public.users(id) ON DELETE SET NULL,
  "delivered_by_id" uuid REFERENCES public.users(id) ON DELETE RESTRICT,
  "subtotal" numeric(10,2) NOT NULL,
  "delivery_fee" numeric(10,2),
  "total" numeric(10,2) NOT NULL,
  "status" order_status NOT NULL DEFAULT 'pending',
  "order_type" order_type NOT NULL DEFAULT 'pickup',
  "source" order_source NOT NULL DEFAULT 'phone',
  "payment_method" payment_method,
  "payment_status" payment_status NOT NULL DEFAULT 'unpaid',
  -- Immutable contact snapshot: the person's details may change later,
  -- but an order must preserve who it belonged to when placed.
  "contact_name" text NOT NULL DEFAULT '',
  "contact_phone" text NOT NULL DEFAULT '',
  "delivery_address" text NOT NULL DEFAULT '',
  "delivery_directions" text NOT NULL DEFAULT '',
  "delivery_notes" text NOT NULL DEFAULT '',
  "notes" text NOT NULL DEFAULT '',
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX customer_id_idx ON public.orders (customer_id);
CREATE INDEX taken_by_id_idx ON public.orders (taken_by_id);
CREATE INDEX delivered_by_id_idx ON public.orders (delivered_by_id);
CREATE INDEX created_at_idx  ON public.orders (created_at);

CREATE TABLE public.order_item (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  "product_id" integer NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  -- Price snapshot at intake — later edits to products.price never rewrite history.
  "unit_price" numeric(10,2) NOT NULL,
  "quantity" integer NOT NULL
);

CREATE TABLE public.order_status_history (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  "status" order_status NOT NULL,
  "changed_by_id" uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE public.order_payment_history (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  "payment_status" payment_status NOT NULL,
  "changed_by_id" uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  "created_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX order_payment_history_order_id_idx ON public.order_payment_history (order_id);

CREATE TABLE public.password_reset_tokens (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  "token" text NOT NULL UNIQUE,
  "expires_at" timestamp NOT NULL
);

CREATE TABLE public.inventory (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "ingredient_id" integer NOT NULL REFERENCES public.ingredients(id) ON DELETE CASCADE,
  "quantity" integer NOT NULL DEFAULT 0,
  "min_threshold" integer NOT NULL DEFAULT 10,
  "unit" text NOT NULL DEFAULT 'pieces',
  "last_updated" timestamp NOT NULL DEFAULT now(),
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX inventory_ingredient_id_idx ON public.inventory (ingredient_id);
CREATE INDEX inventory_quantity_idx      ON public.inventory (quantity);

CREATE TABLE public.inventory_movements (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "inventory_id" uuid NOT NULL REFERENCES public.inventory(id) ON DELETE CASCADE,
  "type" text NOT NULL CHECK ("type" IN ('in','out','adjustment','order')),
  "quantity" integer NOT NULL,
  "reason" text,
  "reference_id" text,
  "created_by" uuid REFERENCES public.users(id),
  "created_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX inventory_movements_inventory_id_idx ON public.inventory_movements (inventory_id);
CREATE INDEX inventory_movements_type_idx         ON public.inventory_movements (type);
CREATE INDEX inventory_movements_created_at_idx   ON public.inventory_movements (created_at);

CREATE TABLE public.inventory_alerts (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "inventory_id" uuid NOT NULL REFERENCES public.inventory(id) ON DELETE CASCADE,
  "type" text NOT NULL,
  "message" text NOT NULL,
  "is_resolved" boolean NOT NULL DEFAULT false,
  "resolved_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX inventory_alerts_inventory_id_idx ON public.inventory_alerts (inventory_id);
CREATE INDEX inventory_alerts_type_idx         ON public.inventory_alerts (type);
CREATE INDEX inventory_alerts_resolved_idx     ON public.inventory_alerts (is_resolved);

COMMIT;
