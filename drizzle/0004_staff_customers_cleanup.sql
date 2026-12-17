CREATE TABLE "customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"phone_number" text,
	"address" text,
	"notes" text,
	"deleted_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "customers_phone_number_unique_idx" ON "customers" USING btree ("phone_number") WHERE "customers"."phone_number" is not null and "customers"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "customers_name_idx" ON "customers" USING btree ("name");--> statement-breakpoint
-- Backfill legacy customer rows plus any staff referenced by historical orders,
-- preserving UUIDs so order references stay intact.
INSERT INTO "customers" ("id", "name", "phone_number", "address", "notes", "deleted_at", "created_at", "updated_at")
SELECT
	u."id",
	u."name",
	NULLIF(btrim(COALESCE(u."phone_number", '')), ''),
	addr."address",
	addr."notes",
	u."deleted_at",
	u."created_at",
	u."updated_at"
FROM "users" u
LEFT JOIN LATERAL (
	SELECT
		string_agg(a."address", E'\n' ORDER BY a."created_at" ASC, a."id" ASC) AS "address",
		string_agg(NULLIF(btrim(a."notes"), ''), '; ' ORDER BY a."created_at" ASC, a."id" ASC) AS "notes"
	FROM "addresses" a
	WHERE a."user_id" = u."id"
) addr ON TRUE
WHERE NOT EXISTS (
	SELECT 1
	FROM "user_roles" ur
	JOIN "roles" r ON r."id" = ur."role_id"
	WHERE ur."user_id" = u."id" AND r."name" IN ('admin', 'staff')
)
OR EXISTS (SELECT 1 FROM "orders" o WHERE o."user_id" = u."id");--> statement-breakpoint
DROP TABLE "addresses" CASCADE;--> statement-breakpoint
DO $$
DECLARE
	constraint_name text;
BEGIN
	SELECT conname INTO constraint_name
	FROM pg_constraint
	WHERE conrelid = 'public.orders'::regclass
		AND contype = 'f'
		AND conkey = ARRAY[
			(SELECT attnum FROM pg_attribute
			 WHERE attrelid = 'public.orders'::regclass AND attname = 'user_id')
		];
	IF constraint_name IS NOT NULL THEN
		EXECUTE format('ALTER TABLE public.orders DROP CONSTRAINT %I', constraint_name);
	END IF;
END $$;--> statement-breakpoint
ALTER TABLE "orders" RENAME COLUMN "user_id" TO "customer_id";--> statement-breakpoint
DROP INDEX IF EXISTS "user_id_idx";--> statement-breakpoint
CREATE INDEX "customer_id_idx" ON "orders" USING btree ("customer_id");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Non-staff people now live only in customers; staff remain in users.
UPDATE "inventory_movements"
SET "created_by" = NULL
WHERE "created_by" IN (
	SELECT u."id"
	FROM "users" u
	WHERE NOT EXISTS (
		SELECT 1
		FROM "user_roles" ur
		JOIN "roles" r ON r."id" = ur."role_id"
		WHERE ur."user_id" = u."id" AND r."name" IN ('admin', 'staff')
	)
);--> statement-breakpoint
DELETE FROM "users" u
WHERE NOT EXISTS (
	SELECT 1
	FROM "user_roles" ur
	JOIN "roles" r ON r."id" = ur."role_id"
	WHERE ur."user_id" = u."id" AND r."name" IN ('admin', 'staff')
);--> statement-breakpoint
DROP INDEX IF EXISTS "phone_number_unique_idx";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "phone_number";--> statement-breakpoint
ALTER TABLE "products" DROP COLUMN "image_url";
