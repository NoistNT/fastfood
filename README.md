# FastFood — Restaurant Management System

An auth-only operations dashboard for small food shops: staff take phone, text,
and walk-in orders, move them through the kitchen workflow, record cash/transfer
payments manually, and manage customers, products, and inventory. Public
storefronts and online payments are intentionally out of scope.

Built as a reusable template: one codebase, one fork per business (isolated DB +
env), with a public showcase deployment included. See [`docs/FORK.md`](docs/FORK.md).

**Status:** Active development on `dev`; `main` is production. Feature PRs merge
to `dev` and release to `main` after visual regression.

**Stack:** Next.js 16 (App Router) · TypeScript (strict) · pnpm 12 · Node 26 ·
PostgreSQL + Drizzle ORM (Neon serverless) · Tailwind CSS v4 · shadcn/ui ·
next-intl · TanStack React Query + Table · Vitest + jsdom · Playwright · Upstash
Redis · Resend.

## Contents

- [Quick start](#quick-start)
- [Commands](#commands)
- [Roles and workflows](#roles-and-workflows)
- [Project structure](#project-structure)
- [Configuration](#configuration)
- [Design system](#design-system)
- [Security and data integrity](#security-and-data-integrity)
- [Quality and CI/CD](#quality-and-cicd)
- [Deployment and operations](#deployment-and-operations)
- [Documentation](#documentation)

---

## Quick start

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Create your local environment file from the example and fill in real values:

   ```bash
   cp .env.development.example .env.development
   ```

3. Reset and seed the development database:

   ```bash
   pnpm db:reset
   ```

   ⚠️ Destructive: uses `DB_URL` from `.env.development` and resets it to the
   showcase dataset (minimal + showcase seed, with invariant checks). Use
   `pnpm db:reset:minimal` for the smaller tests/CI/E2E/visual seed.

4. Start the dev server:

   ```bash
   pnpm dev
   ```

5. Open <http://localhost:3000>.

### Seeded logins

Demo credentials only; showcase data is reseeded regularly.

| Role   | Email                     | Password           | Available in       |
| ------ | ------------------------- | ------------------ | ------------------ |
| Admin  | `john.doe@example.com`    | `AdminDemo2026`    | All seeds          |
| Staff  | `bob.brown@example.com`   | `StaffDemo2026`    | All seeds          |
| Driver | `dana.driver@example.com` | `DeliveryDemo2026` | Showcase seed only |

Seeded customers (such as Jane Smith and Alice Johnson, plus showcase contacts)
live in the customer directory and cannot sign in.

> **External configuration** — Neon branches, Vercel dashboard variables, GitHub
> Actions secrets, secret rotation, and bootstrap-from-scratch — is documented
> in [`docs/ENVIRONMENTS.md`](docs/ENVIRONMENTS.md).

---

## Commands

### Development

| Command           | What it does                             |
| ----------------- | ---------------------------------------- |
| `pnpm dev`        | Next.js dev server                       |
| `pnpm build`      | Production build                         |
| `pnpm start`      | Start the production build               |
| `pnpm lint`       | ESLint + `tsc --noEmit` (both must pass) |
| `pnpm type-check` | `tsc --noEmit`                           |
| `pnpm format`     | ESLint `--fix` + Prettier `--write`      |

### Testing and quality

| Command                       | What it does                                              |
| ----------------------------- | --------------------------------------------------------- |
| `pnpm test`                   | Vitest watcher (uses `.env.test` if present)              |
| `pnpm test:run`               | Vitest, single run                                        |
| `pnpm test:ui`                | Vitest UI                                                 |
| `pnpm test:coverage`          | Vitest with coverage                                      |
| `pnpm test:e2e`               | Playwright E2E on chromium, firefox, and webkit           |
| `pnpm test:e2e:ui`            | Playwright E2E UI mode                                    |
| `pnpm test:visual`            | Update Playwright visual snapshots                        |
| `pnpm test:visual:ci`         | Run visual tests without updating snapshots               |
| `pnpm visual:diff`            | Summarize visual diff artifacts (default `test-results/`) |
| `pnpm i18n:check`             | Verify `en`/`es` locale keys are in sync                  |
| `pnpm test:performance`       | Lighthouse CI audit against production `:3100`            |
| `pnpm test:performance:local` | Lighthouse against local `:3000`                          |

### Database

| Command                  | What it does                                              |
| ------------------------ | --------------------------------------------------------- |
| `pnpm db:push`           | Push the Drizzle schema to the database                   |
| `pnpm db:studio`         | Drizzle Kit Studio                                        |
| `pnpm db:reset`          | Reset + showcase seed local dev DB (minimal + showcase)   |
| `pnpm db:reset:minimal`  | Reset + minimal seed (tests/CI/E2E/visual)                |
| `pnpm db:reset:visual`   | Reset minimal seed shifted to the fixed visual-test clock |

No migration files are tracked; change `db/schema.ts` and
`scripts/sql/dev-reset.sql` together and use `pnpm db:push`. Migrations return
with the first real deployment that has data that cannot be nuked.

---

## Roles and workflows

| Role     | Access                                                                                 |
| -------- | -------------------------------------------------------------------------------------- |
| Admin    | All operational/admin surfaces, including customers, staff, reports, and order history |
| Staff    | Operations dashboard, orders, products (read-only), and inventory stock adjustments    |
| Delivery | Assigned delivery board only (`/dashboard`)                                            |

### Orders and intake

- Staff register phone, text, and walk-in orders; totals are computed server-side.
- Each order item stores its intake-time unit price snapshot, so later product
  price edits never rewrite historical subtotals or totals.
- Intake keeps a same-tab draft with an unload guard, retries customer-search and
  catalog failures, validates quantities (1–99) and the 50-item cap with
  accessible inline errors, and surfaces duplicate-phone customer handling.
- Kitchen status flow is `pending → preparing → ready → completed`, with one-step
  Move back (`preparing → pending`, `ready → preparing`), plus `cancelled`;
  payment is manual `unpaid`/`paid`. Unpaid orders carry no payment method;
  marking an order paid records `cash` or `transfer`.

### Orders board and details

- Opens on today's business day with prev/next/Today and a calendar picker up to
  today, plus a persisted grid/list view switch.
- Grid, list, and sub-`lg` views share Pending / Preparing / Ready lanes with
  counts, oldest-waiting timers, and a Finished section split into
  completed/cancelled counts.
- Cards are ticket stubs: header with the customer name (opens details),
  type/time meta, a permanent status chip, and top-right elapsed age
  (`Overdue · …` in destructive red after 120 minutes); a content-sized ledger
  (no equalisation anywhere)
  with tight rows (three + left-aligned `+N more items`) and a clamped
  two-line rail kitchen note (3px warm-gray left rule + pencil) with an expander below the clamped text; and a perforated stub footer
  (equal 14px insets, bites centred on the borderline) showing `Total` (or
  `Total excl. delivery` with the figure in link ink / `Total incl. {fee}
delivery`), a concise paid/unpaid line, a solid arrow transition or an
  outlined pencil blocker action, and a ghost overflow menu (View details /
  Move back / Cancel). Order ID, phone, source, full items, Food/Delivery
  breakdown, and assignee live in details.
- Desktop list rows (`xl+`) are dense single rows: identity, inline items
  over the note, a full-height vertical dashed tear, money, then age over
  the actions; below `xl` the row stacks into the same card as mobile.
- `Add delivery fee` and `Assign driver` open details when a fee or driver
  blocks the next step; pickup orders omit delivery wording, pending fees use
  the `Total excl. delivery` caption, and cancelled orders never show a pending
  fee.
- Filters (including attention) use draft + Apply with removable active chips and
  a mobile Filters sheet; board search survives day navigation. `?order=<id>`
  deep-links details.
- Order intake presents one centered ticket sheet with pinned total/submit
  footer, searchable product quick-add, deliverable-address details and
  How to find it separate from kitchen notes, a conditional payment method
  (only once paid), per-user
  drafts with undo discard, linked error summaries, and duplicate-phone recovery.
  Delivery lists the selected customer's saved addresses usual-first (marked
  `Usual`) plus `Another address`; saved destinations show their snapshotted
  How to find it read-only, and one-off destinations accept address + How to
  find it without inheriting the usual address's How to find it. `Another address`
  and first-time delivery customers offer a
  default-checked `Save this address to [Name]'s addresses` checkbox: saving
  writes the address atomically with the order (first saved address becomes
  usual, additional addresses leave the usual one unchanged, exact normalized
  duplicates reuse the saved row), while unchecking keeps a one-off snapshot;
  similar addresses prompt `Use saved address` / `Save as separate`. Orders
  snapshot the address and How to find it together.
  Order details opens as a wide `bg-card` dialog (full-screen on small
  screens) with a stale-age badge, copyable ID, a four-step node rail
  (compact mobile summary) above a hairline, an open ledger with a ShoppingBag
  `Items` heading, tinted item rows with unit prices, a split `Kitchen's note`
  title/body in a full-height warm-gray bar, Food/Delivery/Total math, a dot
  payment line and — when unpaid — a bottom `Record payment` row with
  `Cash`/`Transfer` outline buttons sized like `Save delivery details`, beside a
  handoff rail (`Delivery to` with a semibold address + copy icon and
  `How to find it`; divided `Contact & handoff` with formatted customer phone +
  copy, `Taken by`, and delivery driver or `Unassigned`; and one dirty-aware
  delivery save with `Revert` plus a Save & close / Discard guard).
  Activity is a newest-first day ledger with a date gutter, event count and
  hairline rail, next-step blockers show a full-width alert bar above the
  footer, payment recording asks for confirmation with Undo, the status-only
  footer keeps the overflow menu, `Move back`, transient paid chip and primary
  next step, and read-only history shows an archived banner plus
  `Back to history`. Entrance/menu motion is disabled on this dialog;
  initial focus goes to the title (or the blocked fee/driver field from a card
  action).

### Delivery orders and driver board

- Delivery orders track a separate delivery fee (required before `ready` /
  `completed`, editable until terminal) and an assigned active driver (required
  before `completed`). Order details, delivery board cards, confirmation, and
  read-only order history show the snapshotted destination address and How to
  find it distinctly; order cards keep kitchen notes only and one-off
  deliveries never show a usual-address direction.
- Drivers mark their own ready orders delivered after confirmation.
- Status and payment changes keep actor-attributed history; cancellations,
  terminal card completion, staff role/status changes, and delivery completion
  require explicit confirmation.
- The delivery board sorts ready deliveries first, shows completion time from
  status history, separates customer payment from driver earnings, groups
  completed deliveries by day, and exposes auto-refresh with manual refresh.

### Catalog, inventory, customers, and staff

- **Customers, Staff, and Inventory** share one directory grammar:
  page header + toolbar card (search, CSV export, column visibility, primary
  CTA), responsive table/card rows, sorting, pagination, and a three-dot row
  action menu. **Products** keeps that desktop table at `xl+` and swaps below
  `xl` (including tablet 768) to a mobile scan-card catalog with sticky
  search/status tabs, a bottom actions sheet (CSV export; Columns stays
  desktop), available/unavailable sections, optimistic availability with Undo,
  and bottom-sheet add/edit and ingredient-picker flows. Full behavior contract:
  [`docs/UI-REVIEW.md`](docs/UI-REVIEW.md).
- CSV exports derive localized, user-facing headers and values from the column
  definitions (never raw IDs or timestamps).
- **Customers** search name/phone/saved addresses/How to find it and keep a saved
  address book per customer (`customer_addresses`): add, edit, remove, set the
  usual address, and edit per-address How to find it, with a non-blocking
  similar-address prompt (`Use saved address` / `Save as separate`) and exact
  normalized duplicates reusing the saved row. Settings show saved addresses by
  their address text with a `Usual` marker (no Home/Work labels); merges
  combine and dedupe saved addresses while keeping one usual address, and the
  detail page shows saved addresses, contact details, recent orders, and an
  order-history link. Soft delete keeps order history intact. Customer names are
  stored lowercase (`normalizeCustomerName`) on create/edit and intake and
  rendered Title Case (`formatCustomerName`) across lists, cards, details,
  order snapshots, and CSV exports; name inputs display the Title Case value on
  blur, and `pnpm db:normalize-customers` backfills existing customer rows and
  order contact snapshots to lowercase.
- **Staff** covers add, role changes, deactivate/reactivate, and setup/reset
  links with a copyable fallback. Self-demotion, self-deactivation, last-admin
  removal, and hard deletes are blocked.
- **Products** are read-only for staff (add/edit/archive hidden; catalog API is
  operational-read and admin-write). Catalog reads and writes live in
  `modules/products/catalog.ts`; read outages propagate instead of showing an
  empty catalog. The mobile catalog manages the full filtered catalog with
  availability toggles (optimistic PATCH + Undo), refresh on save, archive
  confirmation sheets with restore, and a searchable A–Z ingredient picker that
  commits only on Done.
- **Inventory** lets admins add/edit/delete ingredients while staff adjust
  stock. Order intake deducts linked ingredients atomically; manual adjustments
  accept non-zero whole numbers within ±1,000,000 and write a stock ledger.
- **Order intake pricing and earnings** share `lib/money.ts` (bounded to
  `numeric(10,2)`, computed in integer cents without float fallbacks).

### Dashboard, reports, and history

- **Dashboard home** shows today's operational counters (cancelled orders counted
  separately as status-link chips), section info popovers, the oldest active
  queue slice with an Open board footer link, newest orders, and
  needs-attention links. It refreshes every 20s while visible and shows an
  Updated time plus manual Refresh.
- **Reports** (`/dashboard/reports`, admin-only API) shares a URL-backed period
  selector, summary header (total revenue, orders, change vs prior period, date
  range, data-coverage notice), sparse single-day callout, and a fixed
  last-two-30-day forecast. Status charts follow workflow order with semantic
  colors and largest-remainder shares.
- **Order history** (`/dashboard/orders/history`, linked from Orders) offers
  server-side search/date/status/source/payment/driver filters, draft + Apply
  chips, URL-persisted non-PII filters/page, card rows below `xl`, pagination,
  per-driver completed-delivery fee totals, and read-only details with a
  newest-first day-ledger status/payment activity with a hairline rail and a Back to history footer.

---

## Project structure

Current status: active development on `dev`; `main` is production. The tree
below reflects the current repository layout.

```text
.
├── app/                          # Next.js App Router: pages + API routes
│   ├── api/                      #   auth, csrf, dashboard, orders, products, ingredients, customers, staff, inventory, health
│   ├── dashboard/                #   orders, history, new order, customers, staff, products, inventory, reports
│   ├── components-test/          #   Primitive fixture + visual-regression baseline
│   └── login/ forgot-password/ reset-password/ forbidden/
│
├── modules/
│   ├── core/                     #   Shared UI primitives, hooks, components, client API transport
│   ├── auth/                     #   Auth context and components
│   ├── orders/                   #   Order types, actions, writes, queries, dialogs, money helpers
│   ├── products/                 #   Product catalog + ingredient modules
│   ├── customers/                #   Customer domain: lookups, validation, types
│   ├── staff/                    #   Staff account domain module
│   └── dashboard/                #   Board views, overview, reports, history, directory + form UI, client state
│
├── db/                           # Drizzle schema + Neon client
├── lib/                          #   API route seam, auth, CSRF, money, dates, rate limit, logging
├── types/                        #   Shared TypeScript types (auth, db)
├── messages/                     #   next-intl catalogs: en.json, es.json
├── i18n/                         #   Locale request config
├── scripts/                      #   Ops + reset/seed scripts, scripts/sql/
├── test/                         #   Vitest: api/, components/, hooks/, integration/, lib/, utils/, workflows/
├── e2e/                          #   Playwright specs, helpers, visual baselines
├── public/                       #   Static assets (logo)
├── docs/                         #   FORK, ENVIRONMENTS, CODE-REVIEW, UI-REVIEW
├── .github/                      #   Workflows, composite actions, labeler, dependabot
├── .agents/                      #   Local agent skill links
├── .impeccable/                  #   Full design prose, sidecar + config
├── .opencode/                    #   OpenCode config + quality-gate plugin
├── AGENTS.md                     #   Agent instructions
├── DESIGN.md PRODUCT.md GLOSSARY.md
├── proxy.ts                      #   Auth + role-based route protection
├── drizzle.config.ts next.config.ts playwright.config.ts vitest.config.ts
└── vercel.json                   #   Vercel function config (30s API max)
```

---

## Configuration

Required in production:

- `DB_URL` — PostgreSQL/Neon connection string
- `NEXT_PUBLIC_BASE_URL` — app base URL with scheme
- `SESSION_SECRET` — JWT session signing key (`openssl rand -base64 32`)

Optional:

- `RESEND_API_KEY` — transactional/notification email
- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` — Redis rate limiting
- `NEXT_PUBLIC_CURRENCY` — ISO code for money display (default `USD`); amounts
  format with the viewer locale (`en`/`es`)
- `NEXT_PUBLIC_BUSINESS_TIMEZONE` — IANA business timezone for day buckets and
  date display (default `UTC`)
- `NEXT_PUBLIC_DEMO_MODE=true` — showcase mode: banner, login quick-fill, per-IP
  mutation cap, no outbound email, and 6-hourly showcase reseed

Where each value lives (local `.env`, Vercel dashboard, GitHub Actions secrets)
is documented in [`docs/ENVIRONMENTS.md`](docs/ENVIRONMENTS.md).

---

## Design system

The visual system lives in [`DESIGN.md`](DESIGN.md) — the compact map with
normative tokens in frontmatter, applied in `app/globals.css` — with full prose
in [`.impeccable/design-full.md`](.impeccable/design-full.md) and a
machine-readable sidecar at `.impeccable/design.json`: the "Open Counter Ticket"
— warm paper and tinted rail surfaces, warm ink, an ember action accent,
functional status hues (pending amber, preparing blue, ready green, completed
plum, cancelled red), border-first elevation, Inter for UI copy, JetBrains Mono
strictly for IDs/money/quantities/times/phones, and dot-led status chips.

- Product truth lives in [`PRODUCT.md`](PRODUCT.md); domain vocabulary lives in
  [`GLOSSARY.md`](GLOSSARY.md).
- `app/components-test` renders every primitive and doubles as the Playwright
  visual-regression fixture.
- Primitives deep-import from `modules/core/ui`; selects use the shared custom
  `Select` (Popover combobox/listbox, rail selected option, ember check) so
  focus, disabled, and touch-target styling stays uniform without native blue.
- Keyboard focus uses a 2px general / 3px control outline; semantic tokens keep
  WCAG AA contrast on tinted chips and soft controls.
- The skip link targets the content `main` landmark; dialogs and sheets restore
  focus to their opener; toasts are localized live regions with accessible close
  controls.

---

## Security and data integrity

- **Auth:** JWT session cookie (`jose`, HS256, 1-day expiry) via
  `lib/auth/session.ts` — `httpOnly`, `strict`, path-scoped, and `secure` in
  production. `getSession()` re-verifies the active account and current roles
  from the database and memoizes that resolution once per request.
- **Route guards:** only `/login`, `/forgot-password`, and `/reset-password` are
  public. `proxy.ts` plus `requireAdmin` / `requireOperationalRole` /
  `requireDeliveryRole` enforce roles; `/dashboard` admits operators and
  delivery accounts, other dashboard surfaces need operational roles, and
  `reports`, `customers`, `staff`, and order history need `ADMIN`.
- **Auth forms:** `method="post"`, autocomplete hints, password reveal, inline
  localized error alerts mapped from API/rate-limit/network failures, and
  locked signing-in state. Forgot/reset use localized error toasts.
- **CSRF and transport:** CSRF-protected mutations use the shared client
  transport (`mutateJson`) with the `x-csrf-token` header, fetched single-flight
  and cleared on auth/session changes and across tabs. CSRF-exempt auth POSTs
  (login, logout, password reset) and safe reads use `requestJson` with runtime
  contracts (`modules/core/lib/api-client.ts`,
  `modules/dashboard/client-contracts.ts`).
- **Privacy:** customer search sends free-text terms in a JSON body so PII never
  appears in URLs or access logs. Input sanitization lives in `lib/sanitize.ts`.
- **Rate limiting:** Upstash Redis with an in-memory fallback. Login layers IP
  and normalized-account keys; password-reset requests are IP-limited; demo mode
  adds mutation caps.
- **Logging:** `logError()` allowlist in `lib/log-error.ts`; allowlisted
  correlation IDs and error class/code only, never raw messages or PII.
- **Health:** `/api/health` checks DB connectivity and returns `503` with a
  generic `database.connected: false` body on failure.

---

## Quality and CI/CD

Every diff passes `pnpm lint` → `pnpm test:run` → `pnpm build`; CI also verifies
locale key sync with `pnpm i18n:check`.

### PR review workflow

- Full `code-review` (Standards + Spec) at PR-ready, then delta-only re-review
  after fixes. Exact steps live in [`AGENTS.md`](AGENTS.md) and
  [`docs/CODE-REVIEW.md`](docs/CODE-REVIEW.md#review-workflow).
- Feature PRs squash-merge into `dev` once required checks are green.
  Release PRs `dev` → `main` run `visual-regression.yml` first and use the
  true-merge flow. See [`docs/ENVIRONMENTS.md`](docs/ENVIRONMENTS.md).
- Engineering conventions move forward without legacy shims: delete
  compatibility facades, aliases, fallback paths, and re-export barrels, and
  migrate every caller, test, seed, and doc in the same change.

### Workflows

| Workflow                | Purpose                                                       |
| ----------------------- | ------------------------------------------------------------- |
| `ci.yml`                | Lint, i18n sync, unit tests, build, E2E                       |
| `vercel-preview.yml`    | Deploy previews on PR / push-to-`dev`                         |
| `vercel-production.yml` | Quality gates + Lighthouse performance audit + deploy         |
| `monitoring.yml`        | Health check every 30 min + email alert                       |
| `security.yml`          | `pnpm audit --audit-level moderate` on push/PR + weekly       |
| `visual-regression.yml` | Manual visual regression against seeded `ci-e2e` DB           |
| `demo-reseed.yml`       | 6-hourly showcase DB reseed + manual dispatch                 |
| `labeler.yml`           | Automatic PR area + type labels (Dependabot → `dependencies`) |

`ci.yml` `quality-check` and `vercel-production.yml` `quality-gates` both call
the shared composite action `.github/actions/quality-gates`:
`pnpm lint` → `pnpm i18n:check` → `pnpm test:run` → `pnpm build` → server start
→ Playwright chromium E2E. Production adds the blocking Lighthouse audit.
`e2e-journey` runs database-backed user/admin flows against the `ci-e2e` Neon
branch (skipped until `CI_E2E_DB_URL` + `CI_E2E_SESSION_SECRET` are configured).
Shared-DB jobs serialize through the `ci-shared-db` concurrency group with
`cancel-in-progress: false`. E2E specs derive translated UI labels from
`messages/en.json` through `e2e/helpers/i18n.ts` (`msg`/`msgRegex`) and share
login helpers in `e2e/helpers/auth.ts`, guarded by
`test/lib/e2e-i18n-guard.test.ts`.

---

## Deployment and operations

- Build `pnpm build`; install with `pnpm install --frozen-lockfile`.
- API routes are capped at 30s max duration (`vercel.json`).
- Preview deployments run on PRs; production deploys on push to `main` after
  quality gates, including the blocking Lighthouse performance audit against a
  production `next start` on port `3100`.
- Deploy environment variables come from the Vercel dashboard, not workflows.
- Monitoring pings `/api/health` every 30 minutes and emails on failure.
- No Sentry/structured logging by design; privacy-bounded `logError()` is
  ESLint-enforced (`no-console`) across `app/api/**` and `lib/**`.
- Full environment, workflow, and visual-testing reference:
  [`docs/ENVIRONMENTS.md`](docs/ENVIRONMENTS.md).

---

## Documentation

- [`AGENTS.md`](AGENTS.md) — agent instructions and repo conventions
- [`PRODUCT.md`](PRODUCT.md) — product purpose, users, capabilities, and constraints
- [`DESIGN.md`](DESIGN.md) — visual-system map and tokens (full prose: [`.impeccable/design-full.md`](.impeccable/design-full.md))
- [`GLOSSARY.md`](GLOSSARY.md) — canonical domain vocabulary and invariants
- [`docs/CODE-REVIEW.md`](docs/CODE-REVIEW.md) — code checklist and review workflow
- [`docs/UI-REVIEW.md`](docs/UI-REVIEW.md) — UI behavior contracts and verification
- [`docs/ENVIRONMENTS.md`](docs/ENVIRONMENTS.md) — environments, secrets, seeds, workflows, visual checks
- [`docs/FORK.md`](docs/FORK.md) — forking this template for a new shop

## Support

- [Next.js docs](https://nextjs.org/docs)
- [Drizzle ORM](https://orm.drizzle.team)
- [Neon docs](https://neon.tech/docs)
