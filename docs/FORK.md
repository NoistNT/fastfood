# Fork & Showcase Guide

## Showcase deployment (public demo)

The showcase is a deployment of `main` — not a separate repo. It exists so
recruiters and curious visitors can click through a working product.

### How it stays pristine

- **Database**: an isolated Neon branch containing only demo seed data.
  Nothing real ever lives there. The showcase reseed applies the minimal seed
  plus `scripts/sql/showcase-seed.sql`: ~60 days of order history (Reports
  charts/forecast), an expanded 21-product/23-ingredient menu and inventory
  with low/out-of-stock alerts, extra customers with saved addresses (some
  with a second non-usual address) and How to find it notes, three delivery
  drivers, live assigned deliveries, completed delivery earnings, and
  actor-attributed status/payment histories. Locally reproduce it with
  `pnpm db:reset` (the default showcase dataset; `pnpm db:reset:showcase` is
  an alias). The minimal
  seed used by tests/CI/E2E/visual stays stable via `pnpm db:reset:minimal`.
- **Every 6 hours reseed**: `.github/workflows/demo-reseed.yml` resets + reseeds
  every 6 hours, and can be triggered manually from the Actions tab when the
  showcase is defaced mid-cycle (`workflow_dispatch`).
- **Mutations allowed, bounded**: visitors can try real workflows; demo mode
  enforces a per-IP mutation budget, disables outbound email (password reset and
  staff setup-link emails are skipped; setup links stay copyable), and the
  banner warns that changes are shared and reset every 6 hours.
- **Payments**: payment methods are recorded manually (cash/transfer) — the
  app never processes online payments or moves real money.

### Demo access

- `NEXT_PUBLIC_DEMO_MODE=true` on the showcase deployment shows a demo
  banner and staff/admin/delivery quick-fill buttons on `/login`. Absent on
  forks: nothing renders.
- Demo accounts (seeded, safe to publish):
  - Admin: `john.doe@example.com` / `AdminDemo2026`
  - Staff: `bob.brown@example.com` / `StaffDemo2026`
  - Delivery: `dana.driver@example.com` / `DeliveryDemo2026` (showcase seed
    also seeds Leo Rossi and Maya Chen with completed delivery history)
- All three roles are worth touring: staff runs the operational order
  board/intake, admin adds reports, the customer directory, merge tool, and
  order history/payouts, and delivery shows the scoped driver board with
  active assignments, **Mark delivered**, and completed-delivery earnings.

### Secrets

- `SHOWCASE_DB_URL` (GitHub Actions secret): Neon connection string of the
  showcase branch **only**. Never dev/CI branches, never client branches.

## Client forks (per-shop deployments)

Each client gets a real fork (not a template-repo copy) so trunk updates
merge back in: `git remote add upstream <trunk-url>`, then merge release
tags as they land.

### 1. Create the fork

- Fork on GitHub (private recommended — client data lives here).
- Clone, `pnpm install`.

### 2. Vercel project

- New project from the fork. Set production env vars (dashboard, not files):
  `DB_URL` (client Neon branch), `NEXT_PUBLIC_BASE_URL` (client domain),
  `SESSION_SECRET` (fresh `openssl rand -base64 32` per client),
  `NEXT_PUBLIC_CURRENCY` (ISO code, e.g. `ARS`), Resend/Redis keys if used.
- Do **not** set `NEXT_PUBLIC_DEMO_MODE` — demo chrome stays off.

### 3. Neon branch + schema

- New Neon branch for the client. Create the schema with `pnpm db:push` while
  `DB_URL` points at the client branch (export it in your shell or a local env
  file). Never run `scripts/sql/dev-reset.sql` outside dev/CI — it drops
  everything. No migration files exist until the first real deployment with
  data that cannot be nuked.

### 4. Seed decision

- **Empty** (normal): apply schema only, then bootstrap the admin below.
  Owners enter menu + ingredients through the console UI.
- **Demo data**: only for throwaway trials — never alongside real data.

### 5. Bootstrap the first admin

Roles encode powers, so no account can promote itself. As the technician,
run once in the Neon SQL Editor (replace values, generate the hash with
`bcrypt.hash(password, 10)` — never reuse demo passwords):

```sql
INSERT INTO roles (name, description) VALUES
  ('admin', 'Administrator'),
  ('staff', 'Staff operations'),
  ('delivery', 'Delivery driver')
ON CONFLICT DO NOTHING;

WITH new_owner AS (
  INSERT INTO users (name, email, password_hash)
  VALUES ('Owner Name', 'owner@shop.com', '<bcrypt-hash>')
  RETURNING id
)
INSERT INTO user_roles (user_id, role_id)
SELECT id, (SELECT id FROM roles WHERE name = 'admin') FROM new_owner;
```

(Roles must exist before the admin references them — fresh forks have
neither. The `ON CONFLICT` guard makes the step safely re-runnable.)

### 6. Rebrand checklist

- `messages/en.json` + `messages/es.json`: `Components.sidebar` brand labels,
  login copy, `Metadata` title/template/description/apple title/manifest copy,
  and any shop-specific strings
- `app/layout.tsx` + `app/manifest.ts`: localized metadata and manifest route
  (served at `/manifest.webmanifest` and excluded from the auth proxy)
- `lib/app-metadata.ts`: manifest theme colors and icon list
- Assets: `public/logo.svg`, `app/icon.svg`, `app/apple-icon.png`,
  `app/favicon.ico`
- `NEXT_PUBLIC_CURRENCY` already set in step 2.

### 7. Smoke test before handover

Login → take a phone/text/walk-in order (pickup + delivery, cash/transfer,
paid/unpaid) → advance status through the kitchen flow → toggle payment status
→ dashboard as admin (reports, customers, merge tool, staff management, order
history) and as staff (orders, intake, products, inventory; confirm `/forbidden`
on admin surfaces). If delivery accounts are used, confirm their board only
shows assigned orders and only allows Mark delivered on their own ready orders.
