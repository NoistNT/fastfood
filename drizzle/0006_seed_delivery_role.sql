-- Ensure upgraded databases have the delivery role even when they were
-- seeded before the role existed (destructive resets seed it directly).
INSERT INTO "roles" ("name", "description") VALUES ('delivery', 'Delivery driver')
ON CONFLICT ("name") DO NOTHING;
