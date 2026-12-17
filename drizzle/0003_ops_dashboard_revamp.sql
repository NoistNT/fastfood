CREATE TYPE "public"."order_source" AS ENUM('phone', 'text', 'walk_in', 'other');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('unpaid', 'paid');--> statement-breakpoint
ALTER TABLE "claim_tokens" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "claim_tokens" CASCADE;--> statement-breakpoint
ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "orders_tracking_code_unique";--> statement-breakpoint
ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "orders_tracking_code_key";--> statement-breakpoint
ALTER TABLE "order_status_history" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "status" SET DEFAULT 'pending'::text;--> statement-breakpoint
UPDATE "order_status_history" SET "status" = CASE lower("status") WHEN 'processing' THEN 'preparing' WHEN 'shipped' THEN 'ready' WHEN 'delivered' THEN 'completed' ELSE 'pending' END;--> statement-breakpoint
UPDATE "orders" SET "status" = CASE lower("status") WHEN 'processing' THEN 'preparing' WHEN 'shipped' THEN 'ready' WHEN 'delivered' THEN 'completed' ELSE 'pending' END;--> statement-breakpoint
DROP TYPE "public"."order_status";--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('pending', 'preparing', 'ready', 'completed', 'cancelled');--> statement-breakpoint
ALTER TABLE "order_status_history" ALTER COLUMN "status" SET DATA TYPE "public"."order_status" USING "status"::"public"."order_status";--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "status" SET DEFAULT 'pending'::"public"."order_status";--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "status" SET DATA TYPE "public"."order_status" USING "status"::"public"."order_status";--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "payment_method" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "payment_method" SET DEFAULT 'cash'::text;--> statement-breakpoint
UPDATE "orders" SET "payment_method" = CASE lower("payment_method") WHEN 'online' THEN 'transfer' WHEN 'card' THEN 'transfer' ELSE 'cash' END;--> statement-breakpoint
DROP TYPE "public"."payment_method";--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('cash', 'transfer');--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "payment_method" SET DEFAULT 'cash'::"public"."payment_method";--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "payment_method" SET DATA TYPE "public"."payment_method" USING "payment_method"::"public"."payment_method";--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "taken_by_id" uuid;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "source" "order_source" DEFAULT 'phone' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payment_status" "payment_status" DEFAULT 'unpaid' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" RENAME COLUMN "delivery_notes" TO "notes";--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_taken_by_id_users_id_fk" FOREIGN KEY ("taken_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "taken_by_id_idx" ON "orders" USING btree ("taken_by_id");--> statement-breakpoint
ALTER TABLE "orders" DROP COLUMN "tracking_code";