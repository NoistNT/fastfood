-- Backfill existing rows from the current catalog price before enforcing
-- NOT NULL (best-effort approximation for orders placed before snapshots;
-- historical orders.subtotal rows are left untouched).
ALTER TABLE "order_item" ADD COLUMN "unit_price" numeric(10, 2);--> statement-breakpoint
UPDATE "order_item"
SET "unit_price" = "products"."price"
FROM "products"
WHERE "products"."id" = "order_item"."product_id";--> statement-breakpoint
ALTER TABLE "order_item" ALTER COLUMN "unit_price" SET NOT NULL;
