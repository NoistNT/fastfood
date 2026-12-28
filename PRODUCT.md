# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: small local food-shop staff and the owner/admin. Counter and kitchen
staff take orders and run the kitchen board; the admin/owner additionally
manages products, inventory, customers, staff accounts, order history, and
reports. Delivery drivers (`delivery` role) are a secondary audience with a
scoped board for their own assigned deliveries. Public showcase visitors
(recruiters, curious visitors) are a tertiary audience on the demo deployment
only.

## Product Purpose

An internal, auth-only operations console for a small food shop: staff register
phone, text, and walk-in orders, move them through the kitchen workflow, record
cash/transfer payments manually, and manage customers, products, and inventory;
the owner/admin gets reporting, customer merge, staff management, and per-driver
delivery earnings. Success means the shop can run its day-to-day order flow
without a public storefront, customer accounts, or online payment processing.

## Positioning

A reusable template for small local food shops: one codebase forked per business
with its own isolated database branch, environment, and fork-time rebranding,
plus a public showcase demo deployment of `main` that lets visitors click
through every role.

## Operating Context

- Used at the counter/kitchen on desktop and mobile browsers while taking and
  fulfilling orders; delivery drivers use the same app on mobile to mark their
  own ready deliveries as delivered.
- Orders arrive by phone, text, walk-in, or other; order type is pickup or
  delivery; payments are cash or transfer, recorded manually (paid/unpaid).
- Locale auto-detected from `Accept-Language` (`en` / `es`); currency comes from
  `NEXT_PUBLIC_CURRENCY` (default USD); business days use
  `NEXT_PUBLIC_BUSINESS_TIMEZONE` (default UTC).
- Each shop is a fork that merges upstream release tags; demo/showcase mode
  (`NEXT_PUBLIC_DEMO_MODE=true`) adds a banner, login quick-fill, per-IP
  mutation cap, no outbound email, and a 6-hourly reseed.

## Capabilities and Constraints

- Roles encode powers: `admin` (full access incl. Customers, Staff, Reports,
  Order history), `staff` (Overview, Orders, Products, Inventory), and
  `delivery` (own assigned deliveries only). No account self-promotes; admins
  cannot demote/deactivate themselves or remove the last active admin; accounts
  are deactivated, never hard-deleted.
- Kitchen status flow `pending → preparing → ready → completed`, with `cancelled`
  reachable from any non-terminal status; status and payment changes keep
  actor-attributed history. Delivery orders require a delivery fee before
  `ready`/`completed` and an active assigned driver before `completed`;
  drivers are never offered once deactivated. Fees lock once terminal.
- Money is server-authoritative: `numeric(10,2)` strings end-to-end; subtotal
  and total computed server-side; client-submitted totals are never trusted;
  order items persist their intake-time unit price so later menu price edits
  never rewrite historical line items or subtotals.
- Customers are contacts (`customers` table), not login accounts; duplicate live
  phones are rejected with the existing customer offered, never silently merged;
  explicit merge moves orders and retires the duplicate; soft delete preserves
  history; order contact snapshots preserve order-time details.
- Inventory tracks stock, thresholds, and movement history; products link to
  ingredients and hidden/unavailable products are withheld from order intake.
  Products keeps the desktop directory table at `xl+` and uses a single-column
  mobile scan-card catalog below `xl`: available/unavailable sections, live
  search/status filters, optimistic availability with Undo, an unpaginated
  filtered list on mobile, bottom-sheet add/edit form and ingredient picker, and
  admin-only mutations (read-only staff keep the notice and export).
- Reports cover revenue trend, status breakdown, and a forecast from the last two
  real 30-day periods with an explicit "no baseline" state instead of an assumed
  growth rate.
- Explicitly out of scope: public storefront, cart, customer self-registration,
  online payment processing, and public profile/footer chrome.
- Demo data is throwaway for the showcase only; client forks start from an empty
  schema with a manually bootstrapped first admin.

## Brand Commitments

- The name "FastFood", logos (`public/logo.svg`, `app/icon.svg`,
  `app/apple-icon.png`), and shop-specific strings are fork-time placeholders,
  rebranded per shop through `messages/en.json`, `messages/es.json`, the
  `Metadata` messages consumed by `app/layout.tsx` and `app/manifest.ts`, and
  `lib/app-metadata.ts` theme colors.
- No durable product-wide visual brand constraint beyond the workflow above;
  the visual system recorded in `DESIGN.md` (map), `.impeccable/design-full.md`
  (full rules), `.impeccable/design.json`, and `app/globals.css` is the template
  baseline that forks inherit.

## Evidence on Hand

- Canonical domain vocabulary: `GLOSSARY.md`.
- Product and workflow rules: `AGENTS.md`, `README.md`.
- Visual system: `DESIGN.md` (map), `.impeccable/design-full.md` (full rules), `.impeccable/design.json`, and `app/globals.css`.
- Fork/showcase guide and demo accounts: `docs/FORK.md`.
- Deployment and environment reference: `docs/ENVIRONMENTS.md`.
- Review checklists: `docs/CODE-REVIEW.md`, `docs/UI-REVIEW.md`.
- Living component fixture: `app/components-test/page.tsx`.
- Seeded demo data only (minimal + showcase SQL under `scripts/sql/`); there are
  no real customer records, testimonials, or production metrics in the repo.

## Product Principles

1. **Run the shop, not a marketplace** — the app is an auth-only internal console;
   storefront, cart, self-registration, and online payments stay out of scope.
2. **The server owns the numbers and the sequence** — totals, status transitions,
   delivery fee/driver gates, and actor-attributed history are enforced
   server-side, never trusted from the client.
3. **One codebase, one fork per shop** — keep the template reusable and
   upstream-mergeable; isolate per-shop data and rebranding at fork/deploy time.
4. **History is preserved** — snapshots on orders, soft deletes, explicit customer
   merge, and immutable status/payment timelines protect operational records.
5. **Privacy-bounded operations** — no logger/Sentry; curated `logError()`
   allowlist with correlation IDs; never log PII, bodies, tokens, or user agents.

## Accessibility & Inclusion

- WCAG AA target with keyboard-accessible flows and labelled controls covered by
  Playwright keyboard journeys; skip-to-content link and `aria-live`
  announcements on visible feedback.
- Mobile-first responsive design verified below `md` as well as desktop.
- Every visible string goes through next-intl with synced `en` and `es` locales
  (`pnpm i18n:check`).
