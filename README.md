# FastFood — Restaurant Management System

A Next.js 16 (App Router) auth-only operations dashboard for food shops: staff
take phone, text, and walk-in orders, move them through the kitchen workflow,
record cash/transfer payments manually, and manage customers, products, and
inventory. Public storefront and online payments are intentionally out of scope.

Built as a reusable template for small local food shops: one codebase, one
fork per business (isolated DB + env), demo deployment included. See
[`docs/FORK.md`](docs/FORK.md).

**Stack:** Next.js 16 · TypeScript (strict) · pnpm 12 · Node 26 · PostgreSQL +
Drizzle ORM (Neon serverless) · Tailwind CSS v4 · shadcn/ui · next-intl ·
TanStack React Query + Table · Vitest + jsdom · Playwright · Upstash Redis · Resend

---

## Quick start

```bash
pnpm install

# Environment — copy the example and fill in real values
cp .env.development.example .env.development

# Database — reset + seed the showcase dataset (minimal + showcase) with invariant checks
# (⚠️ destructive; uses DB_URL from .env.development and resets it to showcase data)
pnpm db:reset

pnpm dev
```

Open http://localhost:3000. `pnpm db:reset` applies the same minimal + showcase
dataset as the demo (expanded menu/inventory, order history, three delivery
drivers). It is destructive to the configured development branch. Use
`pnpm db:reset:minimal` for the minimal seed used by tests/CI/E2E/visual.

Seeded logins (demo only — reseeded regularly): admin
`john.doe@example.com` / `AdminDemo2026`, staff `bob.brown@example.com` /
`StaffDemo2026`. The default showcase seed (`pnpm db:reset`) adds a richer
menu/inventory/order history and three delivery drivers — demo driver
`dana.driver@example.com` / `DeliveryDemo2026` (the minimal seed keeps admin +
staff only). Seeded customers (Jane Smith, Alice Johnson, plus showcase
contacts) live in the customer directory and cannot sign in.

> **External configuration** (Neon branches, Vercel dashboard vars, GitHub
> Actions secrets, secret rotation, bootstrap-from-scratch) is documented in
> **[`docs/ENVIRONMENTS.md`](docs/ENVIRONMENTS.md)**.

---

## Commands

| Command                  | What it does                                              |
| ------------------------ | --------------------------------------------------------- |
| `pnpm dev`               | Next.js dev server                                        |
| `pnpm build`             | Production build                                          |
| `pnpm start`             | Start production build                                    |
| `pnpm lint`              | ESLint + `tsc --noEmit` (both must pass)                  |
| `pnpm type-check`        | `tsc --noEmit`                                            |
| `pnpm format`            | ESLint --fix + Prettier --write                           |
| `pnpm test`              | Vitest watcher (uses `.env.test` if present)              |
| `pnpm test:run`          | Vitest, single run                                        |
| `pnpm test:e2e`          | Playwright E2E chromium/firefox/webkit (no visual)        |
| `pnpm test:visual`       | Update Playwright visual snapshots                        |
| `pnpm test:visual:ci`    | Run visual tests without updating                         |
| `pnpm visual:diff`       | Summarize visual diff artifacts (default `test-results/`) |
| `pnpm db:push`           | Push Drizzle schema to DB                                 |
| `pnpm db:studio`         | Drizzle Kit Studio                                        |
| `pnpm db:generate`       | Generate Drizzle migrations                               |
| `pnpm db:reset`          | Reset + showcase seed local dev DB (minimal + showcase)   |
| `pnpm db:reset:showcase` | Alias for `pnpm db:reset` (minimal + showcase)            |
| `pnpm db:reset:minimal`  | Reset + minimal seed (tests/CI/E2E/visual)                |
| `pnpm db:reset:visual`   | Reset minimal seed shifted to the fixed visual-test clock |
| `pnpm i18n:check`        | Verify en/es locale keys are in sync                      |
| `pnpm test:performance`  | Lighthouse CI audit (prod server on :3100; blocks deploy) |

---

## Review & quality workflow

Every diff passes `pnpm lint` → `pnpm test:run` → `pnpm build`; CI also
verifies locale key sync with `pnpm i18n:check`. The PR review gate is one full
`code-review` (Standards + Spec) at PR-ready, then delta-only re-review after
fixes; exact steps live in [`AGENTS.md`](AGENTS.md) and
[`docs/CODE-REVIEW.md`](docs/CODE-REVIEW.md#review-workflow). Agents ship
complete tasks autonomously: open the PR through the `pr` skill, then merge
feature PRs into `dev` once required checks are green (release PRs to `main`
follow the true-merge flow). Before opening a release PR (`dev`→`main`),
dispatch `visual-regression.yml` on `dev`, confirm it is green, and record the
run in the release PR Evidence. Engineering conventions move forward without
legacy shims: delete compatibility facades, aliases, fallback paths, and
re-export barrels, and migrate every caller, test, seed, and doc in the same
change.

---

## Environment variables

Required in production:

- `DB_URL` — PostgreSQL/Neon connection string
- `NEXT_PUBLIC_BASE_URL` — app base URL (with scheme)
- `SESSION_SECRET` — JWT session signing key (`openssl rand -base64 32`)

Optional:

- `RESEND_API_KEY` — transactional/notification email
- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` — Redis rate limiting
- `NEXT_PUBLIC_CURRENCY` — ISO code for money display (default `USD`); amounts format with the viewer locale (`en`/`es`)
- `NEXT_PUBLIC_BUSINESS_TIMEZONE` — IANA business timezone for day buckets + date display (default `UTC`)
- `NEXT_PUBLIC_DEMO_MODE=true` — showcase demo: banner + login quick-fill, per-IP mutation cap, no outbound email, 6-hourly reseed with showcase history/seed (showcase only)

Where each lives (local `.env`, Vercel dashboard, GitHub Actions secrets) is in
**[`docs/ENVIRONMENTS.md`](docs/ENVIRONMENTS.md)**.

---

## Project structure

```text
.
├── app/                          # Pages + API routes
│   ├── api/                      #   auth, dashboard orders, products, customers…
│   ├── dashboard/                #   Operations board + admin console
│   ├── login/                    #   Staff auth (+ forgot/reset password)
│   └── components-test/          #   Living style fixture (visual regression)
│
├── modules/                      # Domain logic by feature
│   ├── core/                     #   Shared UI (shadcn/ui), hooks, components, client API transport
│   ├── auth/ orders/ products/   #   Feature modules (actions + components)
│   ├── customers/ staff/         #   Customer contacts + staff accounts
│   ├── dashboard/                #   Console UI + server queries (orders, inventory)
│   ├── <feature>/queries.ts      #   Server read helpers passed to client islands
│   ├── products/catalog.ts       #   Deep catalog module (product reads + writes)
│   └── <feature>/actions/        #   Server actions colocated per feature
│
├── db/                           # Drizzle schema (single file) + client (Neon)
├── drizzle/                      #   Tracked migrations (baseline + diffs)
├── lib/                          # Utilities: session (jose JWT), CSRF, rate limit, log-error
├── types/                        # Shared TS types (auth, db)
├── messages/                     # next-intl translations (en.json, es.json)
├── i18n/                         # Locale detection / request config
├── scripts/                      # Ops scripts + sql/ canonical DB reset & seed
├── test/ e2e/                    # Vitest by type · Playwright (+ e2e/visual/)
├── public/                       # Static assets (logo)
├── docs/                         # FORK, ENVIRONMENTS, CODE-REVIEW, UI-REVIEW
├── GLOSSARY.md                   # Canonical domain vocabulary
│
├── proxy.ts                      # Middleware: auth + role-based route protection
├── drizzle.config.ts             # Drizzle Kit config
├── next.config.ts                # Next.js config
└── vercel.json                   # Vercel function config (30s API max)
```

---

## Design system

The visual system lives in **[`DESIGN.md`](DESIGN.md)** (normative tokens in
frontmatter, applied in `app/globals.css` with a machine-readable sidecar at
`.impeccable/design.json`): the "Counter Ticket Rail" — warm paper and charcoal
surfaces, an ember orange-red functional primary, border-first elevation, Inter
for UI copy, JetBrains Mono for prices/order IDs/timestamps, and tinted status
chips. Product truth lives in [`PRODUCT.md`](PRODUCT.md);
`app/components-test` renders every primitive and doubles as the Playwright
visual-regression fixture. Primitives deep-import from `modules/core/ui`; native
selects use the shared `Select` primitive so focus, disabled, and touch-target
styling stays uniform. Keyboard focus uses a 2px general / 3px control outline,
semantic tokens keep WCAG AA contrast on tinted chips and soft controls, the skip
link targets the content `main` landmark, dialogs/sheets restore focus to their
opener, and toasts are localized live regions with accessible close controls.

---

## Auth & security

- JWT session cookie (`jose`, HS256, 1-day expiry) via `lib/auth/session.ts` —
  httpOnly/strict/path-scoped and `secure` in production; `getSession()`
  re-verifies the active account and current roles from the database so
  deactivated or demoted accounts lose access immediately, memoizing that
  resolution once per request so layouts, pages, guards, and CSRF checks share
  one liveness query
- Sign-in forms use `method="post"`, autocomplete hints, password reveal, a
  persistent inline localized error alert mapped from API/rate-limit/network
  failures, and a locked signing-in state; forgot/reset pages use localized
  error toasts and link back to sign-in.
- Auth-only operations app: only `/login`, `/forgot-password`, and
  `/reset-password` are public; every other route requires a signed-in session.
  Roles encode powers: `ADMIN`/`STAFF` operational roles, plus `DELIVERY`
  drivers. `proxy.ts` + `requireAdmin`/`requireOperationalRole()`/
  `requireDeliveryRole()` guards enforce it: `/dashboard` admits operators
  and delivery accounts (drivers see only their own assigned delivery board),
  other dashboard surfaces need operational roles, and `reports`, `customers`,
  and `staff` need ADMIN.
- Staff register orders from phone/text/walk-in with server-computed totals;
  each order item stores its intake-time unit price snapshot so later product
  price edits never rewrite historical subtotals or totals. Order intake keeps a
  same-tab draft with an unload guard, surfaces customer-search and catalog
  failures with retry, validates per-row quantities (1–99) and the 50-item cap
  with accessible inline errors, offers the existing customer on duplicate
  phones, and shows a clear path when a selected customer lacks a required
  phone.
  Kitchen status flow is `pending → preparing → ready → completed` (plus
  `cancelled`); payment method is `cash` or `transfer` with a manual
  `unpaid`/`paid` toggle. The orders board opens on today's business day with
  prev/next/Today and a calendar picker for any day up to today, and a persisted
  grid/list view switch; admins can open Order history from the Orders header or
  the calendar popover. Grid, list, and sub-`lg` views share the same Pending /
  Preparing / Ready status lanes with counts, oldest-waiting timers, and a
  Finished section split into completed/cancelled counts; cards use four zones
  (identity, items callout, total, next step) with quiet source/type meta
  labels, mono time/age/ID, payment and phone, and lane cards omit the duplicate
  status stamp (finished cards keep it). Items sit in a soft callout box
  (pickup orders omit the delivery-fee row and cancelled deliveries never show
  a pending fee), and the footer pairs total + breakdown with the tinted
  advance next action and a ghost overflow menu (`Add delivery fee` / `Assign
  driver` opens the details dialog when a fee or driver blocks the next step).
  `?order=<id>` deep-links a card's details. Filters (including attention) use
  a draft + Apply model with removable active chips and a mobile Filters sheet;
  board search survives day navigation. Order details opens full-screen on
  small screens, focuses the non-mutating title (or the fee/driver control when
  opened from a blocked card action), uses explicit dirty saves for fee and
  driver with inline fee validation and removal confirmation, shows merged
  contact/fulfillment details, one receipt surface, and a dotted activity rail,
  and keeps cancel in an overflow menu on every breakpoint. No online payment
  processing is integrated.
  Delivery orders track a separate delivery fee (required before `ready`/
  `completed`, editable until terminal) and an assigned active delivery
  driver (required before `completed`; drivers mark their own ready orders
  delivered after a confirmation step). Status and payment changes keep
  actor-attributed history; cancellations, terminal card completion, staff
  role/status changes, and delivery completion require explicit confirmation.
  The delivery board sorts ready deliveries first, labels completion time from
  status history, separates customer payment from driver earnings, groups
  completed deliveries by day, and shows auto-refresh status with manual
  refresh.
- Customer directory (`/dashboard/customers`) and Staff (`/dashboard/staff`)
  are ADMIN-only; customers are contacts/order history and staff accounts live
  in `users`. Customers, Staff, Products (`/dashboard/products`), and Inventory
  (`/dashboard/inventory`) share one directory grammar: page header + toolbar
  card (search, CSV export, column visibility, primary CTA), table card at
  `xl+` with compact card rows below `xl` (so 768–1024px never clip actions),
  sortable headers with `aria-sort`, pagination at 10 rows/page with live
  page/count info, sr-only action headers, a three-dot row-action menu with
  icons and destructive actions last, and dashed empty/no-match states. CSV
  exports derive localized user-facing headers/values (never raw IDs or
  timestamps) from the directory column definitions; customers search
  name/phone/address/notes, staff search name/email/role, products search
  name/description/ingredients, and inventory searches ingredient/unit.
  Customer detail shows contact fields plus a recent
  orders count, touch-sized order links, and an order-history link. Staff
  management covers add, role changes, deactivate/reactivate, and setup/reset
  links via the existing reset flow with a copyable fallback; self-demotion,
  self-deactivation, last-admin removal, and hard deletes are blocked.
  Products is read-only for staff sessions (add/edit/archive hidden, catalog
  API still operational-read and admin-write); inventory admins add/edit/delete
  ingredients while staff can adjust stock.
- The dashboard home shows today's operational counters (cancelled orders
  excluded from today's total and counted separately as status-link chips),
  section info popovers, the oldest active queue slice with a single Open board
  footer link (and a shown/total truncation line when truncated), newest orders
  with customer context, and needs-attention links; orders deep-link to
  `/dashboard/orders?order=<id>`.
  It refreshes every 20s while the tab is visible and exposes an Updated time
  plus a manual Refresh control. Admin-only Reports (`/dashboard/reports`, API
  guarded by `requireAdmin`) holds revenue/status charts sharing a URL-backed
  period selector (history-friendly navigation; invalid or default period URLs
  canonicalize to `/dashboard/reports`), a period summary header (total
  revenue, orders, change vs the prior period, selected date range, and
  data-coverage notice), a single-day sparse-series callout, and a forecast
  fixed to the last two real 30-day periods labeled independent of the selected
  period with explicit window dates. Status charts sort workflow order with
  semantic status colors and largest-remainder shares, and report errors surface
  one shared retry immediately. Admin order history
  (`/dashboard/orders/history`, linked from Orders) offers server-side
  search/date/status/channel/payment/driver filters (draft + Apply with active
  chips, date-range validation, and a Filters sheet on small screens),
  URL-persisted non-PII filters/page, visible search submit, card rows below
  `xl`, pagination, scoped per-driver completed-delivery fee totals, and
  read-only details with a combined chronological status/payment activity
  timeline (actor + timestamp).
- Product catalog reads (`GET /api/products`, `GET /api/products/[id]`) require
  an operational role; product mutations remain ADMIN-only. Catalog reads and
  writes live in `modules/products/catalog.ts`: pages and `GET /api/products`
  share one `listProducts` projection (including `createdAt`/`updatedAt` and
  ingredient links), read outages propagate to the error boundary/500 envelope
  instead of an empty catalog, and write domain results map to the existing
  route statuses/envelopes. Order intake, pricing, preview, and earnings
  arithmetic share `lib/money.ts` (bounded to `numeric(10,2)` and computed in
  integer cents without float fallbacks). Order intake deducts all linked
  ingredients in one atomic stock-ledger statement (aggregated per ingredient;
  an ingredient short on stock is left untouched and logged as a shortfall
  while the order is still accepted), and manual stock adjustments accept
  non-zero whole numbers within ±1,000,000, written atomically with the stock
  ledger.
- Customer lookup (`POST /api/customers/search`) sends free-text search terms
  in a JSON body so PII never appears in URLs or access logs
- CSRF token for state-changing API calls (`x-csrf-token` header), fetched
  single-flight by the shared client transport and cleared on auth/session
  change and across tabs
- Input sanitization (`lib/sanitize.ts`), rate limiting (Upstash Redis with
  in-memory fallback)
- No logger/Sentry by design — `logError()` allowlist (`lib/log-error.ts`);
  allowlisted correlation IDs and error class/code only, never raw messages or PII

---

## CI/CD

### Quality pipeline (on push/PR to `main`/`dev`)

`ci.yml` `quality-check` and `vercel-production.yml` `quality-gates` both call
the shared composite action `.github/actions/quality-gates` after checkout:
`pnpm lint` → `pnpm i18n:check` → `pnpm test:run` → `pnpm build` → start
server → Playwright chromium E2E; production passes `performance: 'true'` to
add the blocking Lighthouse audit. A separate `security.yml` workflow runs
`pnpm audit --audit-level moderate` on push/PR + weekly. An `e2e-journey` job
runs the database-backed user journey and admin flows against the `ci-e2e`
Neon branch (skipped until `CI_E2E_DB_URL` + `CI_E2E_SESSION_SECRET` secrets
are configured). Shared-DB jobs (`e2e-journey`, `visual-regression.yml`)
serialize through `ci-shared-db` with `cancel-in-progress: false`: a running
job is never cancelled, at most one pending run waits, and newer queued runs
replace older pending ones. E2E server steps run
`scripts/start-e2e-server.ts`, which applies the shared test-only overrides
from `e2e/environment.ts` (blank Upstash + raised `E2E_AUTH_RATE_LIMIT_MAX`,
`E2E_AUTH_IP_RATE_LIMIT_MAX`, and `E2E_LOGIN_USER_RATE_LIMIT_MAX`) so
Playwright retries and login-heavy specs do not hit the login lockout;
production defaults stay unchanged and Vercel production ignores the
overrides. E2E specs derive translated UI labels from
`messages/en.json` via `e2e/helpers/i18n.ts` (`msg`/`msgRegex`) and shared
login through `e2e/helpers/auth.ts`, guarded by
`test/lib/e2e-i18n-guard.test.ts` against hard-coded exact catalog copies.

### Workflows

| Workflow                | Purpose                                                       |
| ----------------------- | ------------------------------------------------------------- |
| `ci.yml`                | Lint, i18n sync, unit tests, build, E2E                       |
| `vercel-preview.yml`    | Deploy previews on PR / push-to-`dev`                         |
| `vercel-production.yml` | Quality gates + Lighthouse perf audit + deploy to production  |
| `monitoring.yml`        | Health check every 30 min + email alert                       |
| `security.yml`          | `pnpm audit` on push/PR to `dev`/`main` + weekly              |
| `visual-regression.yml` | Manual visual regression against seeded `ci-e2e` DB           |
| `demo-reseed.yml`       | 6-hourly showcase DB reseed + manual dispatch                 |
| `labeler.yml`           | Automatic PR area + type labels (Dependabot → `dependencies`) |

### Deployment (Vercel)

- Build `pnpm build`, install `pnpm install --frozen-lockfile`
- API routes capped at 30s max duration
- Preview on PR; production on push to `main` (after quality gates, including the
  blocking Lighthouse performance audit against a production `next start`)
- Deploy env vars come from the Vercel dashboard, not the workflows

See **[`docs/ENVIRONMENTS.md`](docs/ENVIRONMENTS.md)** for the full deployment
and environment configuration reference.

---

## Monitoring & logging

- Health check endpoint `/api/health` (checks DB connectivity; returns `503`
  with a generic `database.connected: false` body on failure)
- GitHub Actions `monitoring.yml` pings production health every 30 minutes and
  emails on failure
- **No Sentry/structured logging** — privacy-bounded `logError()` throughout
  `app/api/**` and `lib/**` (ESLint-enforced `no-console`);
  see [`docs/CODE-REVIEW.md`](docs/CODE-REVIEW.md) § Security

---

## Support

- [Next.js docs](https://nextjs.org/docs)
- [Drizzle ORM](https://orm.drizzle.team)
- [Neon docs](https://neon.tech/docs)
