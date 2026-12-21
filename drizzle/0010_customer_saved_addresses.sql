CREATE TABLE "customer_addresses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid NOT NULL,
	"address" text NOT NULL,
	"directions" text DEFAULT '' NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "pending_directions" text;--> statement-breakpoint
ALTER TABLE "customer_addresses" ADD CONSTRAINT "customer_addresses_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "customer_addresses_customer_id_idx" ON "customer_addresses" USING btree ("customer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "customer_addresses_one_default_idx" ON "customer_addresses" USING btree ("customer_id") WHERE "customer_addresses"."is_default";--> statement-breakpoint
UPDATE "customers"
SET "pending_directions" = btrim("notes")
WHERE "notes" IS NOT NULL
	AND btrim("notes") <> ''
	AND ("address" IS NULL OR btrim("address") = '');--> statement-breakpoint
INSERT INTO "customer_addresses" ("customer_id", "address", "directions", "is_default", "created_at", "updated_at")
SELECT "id", btrim("address"), COALESCE(btrim("notes"), ''), true, "created_at", "updated_at"
FROM "customers"
WHERE "address" IS NOT NULL
	AND btrim("address") <> '';--> statement-breakpoint
ALTER TABLE "customers" DROP COLUMN "address";--> statement-breakpoint
ALTER TABLE "customers" DROP COLUMN "notes";
