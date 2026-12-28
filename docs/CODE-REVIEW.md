# Code review checklist

Run this against every diff before merging a PR. Each item traces to a
real shipped-or-caught bug; check the file, not the intent.

## Review workflow

Every PR follows the gate in `AGENTS.md`:

1. Self-check the diff against the relevant sections below (plus
   `docs/UI-REVIEW.md` for user-facing changes) during implementation. Record
   skipped findings with one-line reasons. For visual changes, approved
   comps/handoffs win over stale prose in `DESIGN.md`, `.impeccable/design-full.md`,
   `docs/UI-REVIEW.md`, or this checklist's visual bullets; update the stale docs in the same PR.
2. At PR-ready, run the `code-review` skill for one full two-axis review
   (Standards + Spec) against `dev` and the issue/spec. For visual work with
   an approved draft/comp, pass the comp screenshots as the Spec axis input:
   code matching the comp but differing from stale `DESIGN.md`/`.impeccable/design-full.md`/`UI-REVIEW`/
   `CODE-REVIEW` visual prose is a docs-update item, never a reason to alter
   the UI.
3. Fix valid findings. After fixes, run one fresh single-subagent delta review
   (or equivalent if the skill is unavailable):
   - **Inputs:** fix delta since the reviewed commit (`git diff <rev>..HEAD`
     plus untracked files), prior review findings and resolution notes, spec,
     and relevant sections of this checklist (plus `docs/UI-REVIEW.md` for UI
     changes).
   - **Prompt brief:** "Review only the fix delta against the prior findings,
     spec, and relevant checklist sections. Report new or unresolved findings
     with file/line evidence and the rule/spec they violate; say 'no new
     findings' if clean. The reviewer may inspect surrounding changed-branch
     files as needed."
4. Skip delta re-review for mechanical fixes fully covered by lint/tests/CI and
   record the self-check in PR Evidence. Run a fresh full two-axis review only if
   fixes change scope/design or touch security, auth, data integrity, money, or
   order-write invariants.
5. No PR merges until the review has run and valid findings are fixed.
6. Visual-change PRs audit and update `DESIGN.md` (the map), `.impeccable/design-full.md`
   (full prose regenerated via Impeccable `document`; `DESIGN.md` via
   `design-compact --write`), `.impeccable/design.json`, `docs/UI-REVIEW.md`, and the visual
   rules below in the same PR; stale visual text in any of those docs is a valid
   finding, never a reason to revert approved UI.

## Security

- Every route: authentication level correct for its consumers? (only the
  auth routes `/login`, `/forgot-password`, `/reset-password` are public;
  dashboard mutations need operational roles — #35/#56; inventory reads need
  operational roles too — #198)
- Every input validated, including path params and query strings?
  (`params.id` UUID → 400 not 500 — #76; `period` enum coercion — #69)
- Authenticated API handlers go through the shared route seam in
  `lib/api-route.ts`: `authorizeRole` for reads, `authorizeMutation` with fixed
  demo-limit → role-guard → CSRF order, `parseJsonRequest`/`readJsonBody`/
  `parseUuidParam`, and `routeError` (Zod 400 → domain map → `logError`
  generic 500; `mapZod: false` for catch-all reads). No local
  guard/CSRF/demo/JSON/error copies; CSRF checks the guard-resolved user id
  (`verifyCSRFToken(token, user.id)`). Auth routes keep their distinct
  throttling/CSRF policies and share only behavior-identical JSON/Zod or
  error-response helpers, never the role guard (server #2).
- New or changed non-auth mutation routes parse JSON bodies via shared
  `parseJsonRequest`/`readJsonBody` (or an equivalent 400-on-malformed catch;
  malformed JSON never 500) — auth routes keep their tracked distinct policy;
  numeric path ids use strict positive-int parsing bounded to int4
  (`parsePositiveIntId`; `"1abc"`/`"1.5"` → 400) and UUID path params use
  `parseUuidParam` — #228
- Rate-limit key from a trusted source (`getClientIp()`, never raw
  `x-forwarded-for` — #60)? Auth endpoints layer IP + normalized account keys
  so spraying many accounts and targeting one account are both limited.
- Reads scoped by role/destination — order/customer access must never trust
  client-supplied ids; project safe columns, never spread full rows to
  clients (#90)?
- Delivery-role actions re-check active delivery-role liveness
  (assignment write predicate; completion/delivery checks — #198); apply the
  same liveness rule when touching operational/admin guards?
- Auth/session liveness is DB-backed: `getSession()` resolves the active user
  (`deleted_at IS NULL`) and fresh roles from the database before any guard,
  page, or proxy decision — stale JWT roles and deactivated accounts never
  authorize (Next 16 `proxy` runs on the Node runtime so it shares this check;
  audit C1). `getSession()` memoizes its resolution per app request behind the
  unchanged interface (`React.cache` for render passes + a WeakMap keyed by the
  request-scoped `headers()` store with cookie-value invalidation for route
  handlers/server actions, including the Server Action → render handoff) so
  layouts, pages, guards, and CSRF verification share one liveness query — never
  key a module-level cache by token/user id (would leak deactivated accounts
  across requests), and keep `proxy.ts` as its own single check per protected
  request.
- Session cookies use one options helper everywhere (login, refresh, logout):
  `httpOnly`, `secure` in production, `sameSite: 'strict'`, `path: '/'`, with
  logout clearing using the same attributes.
- Passwords are opaque credentials: validate presence/complexity only and never
  sanitize, trim, or collapse whitespace (login and reset must store/compare
  verbatim); sanitize emails only.
- Per-user rate limiters are shared from a module-level bounded cache, never
  recreated per request (the in-memory fallback's hit map lives on the
  limiter instance, so a new instance silently resets the lockout).
- Login/session responses and JWT payloads use the `SafeUser` projection —
  `passwordHash` never leaves the server. Account lookups, fresh-role loading,
  credential verification, and `SafeUser` shaping live in `lib/auth/identity.ts`
  (login, session liveness, reset requests, staff paths) — never duplicate
  account lookups, auth role loading, or hash stripping outside it.
- No PII in URLs, logs, or error responses? (register-URL params →
  sessionStorage → removed entirely — #60; same-device local drafts are
  governed by the Privacy rule — #88)
- Server logging goes through `logError()` only (`no-console` is an ESLint
  error in `app/api/**` and `lib/**` except `lib/log-error.ts`): curated scoped
  message plus allowlisted correlation IDs and safe error class/code
  (`errorMeta`) — never raw error objects/messages, PII, bodies, tokens, search
  queries, IPs, or user agents — #230

## Correctness

- Empty vs. absent distinguished? (`''` must clear, missing must skip — #76)
- Numeric validation matches the complete input? (`parseFloat` accepts
  prefixes, `parseInt` truncates — #81; request/body page and filter params
  reject trailing garbage like `3abc` — #198)
- Numeric validators reused across API/form/action share one helper bounded
  to the DB column precision (`lib/money.ts` `MONEY_PATTERN`/`isValidMoney`/
  `isValidPositiveMoney`/`moneyToCents` for `numeric(10,2)`: max 8 integer
  digits + 2 decimals; delivery-fee/products/ingredients import it directly
  from `@/lib/money`, never via re-exports — #198, #228)
- Order intake contract has one source: `modules/orders/intake-contract.ts`
  owns field limits (customer name/phone/long text), quantity bounds, the item
  cap (50), delivery-order/address rules, customer selection/mode rules, and
  the phone predicates `requiresPhone(source, orderType)`, `hasPhoneNumber`
  (normalized inline/new entry), and `hasStoredCustomerPhone` (selected
  customer snapshot) (delivery-fee syntax stays `lib/money.ts`
  `isValidDeliveryFee` per the rule above); the client intake/customer schemas,
  customer create/edit contact schemas, customer forms,
  `/api/dashboard/orders` route schema, and order writes consume it instead of
  re-declaring bounds or phone/address/customer matrices per surface. Each
  surface keeps its own localized (client) or English (server) messages and
  exact output shape; parity tests live in
  `test/lib/intake-contract.test.ts`.
- Order money uses persisted unit prices: `order_item.unit_price` is
  snapshotted at intake, read paths select it (never live `products.price`)
  and compute line subtotals in integer cents; for snapshot-era orders/seed
  data, `sum(items) == orders.subtotal` is asserted by mapper tests and the
  seed invariant guard. Intake/pricing/fee/line-total and
  driver-earnings arithmetic goes through `lib/money.ts` (`lineSubtotal`/
  `sumMoney`/`orderTotal`/`normalizeMoney`; strict throw on malformed amounts,
  no `parseFloat` fallbacks on these paths); `formatMoney` is display-only
- Malformed JSON bodies answer 400, never 500? (#81) — includes login and
  password-reset routes.
- Password reset and staff setup links are owned by `lib/auth/reset-tokens.ts`
  (token issuance/TTL, reset-link URL shape, demo/email gates, validation
  schemas, and consumption; account lookups come from `lib/auth/identity.ts`);
  auth/staff routes stay throttling/CSRF/envelope adapters and `lib/mail.ts`
  only sends the ready link it is handed. Tokens are consumed atomically in one
  data-modifying CTE (delete valid unexpired token `RETURNING user_id`, update
  password from that set, hash before the statement) so concurrent reuse fails
  with 400; account email lookups share one case-insensitive `lower(email)`
  predicate in `lib/auth/identity.ts` across login, reset request, and staff
  uniqueness (audit C5; ownership rule, no originating issue).
- Outages never fabricate data or leak DB driver error details: `/api/health` returns
  503 with `database.connected: false` and a generic body (no raw DB error),
  while analytics/chart routes return a generic error envelope (not mock
  revenue/status/forecast) and log via `logError()` — #230
- Catalog/read queries propagate DB failures to the page error boundary or a
  generic route 500 envelope instead of catching and returning `[]`/empty
  data; product reads/writes stay in `modules/products/catalog.ts`, pages and
  `GET /api/products` share the `listProducts` projection (timestamps + links),
  and route handlers are thin auth/CSRF/envelope adapters over domain write
  results — product catalog module
- Ingredient catalog and inventory reads/writes live in
  `modules/products/ingredients.ts`: schemas/bounds, typed write results,
  atomic ingredient+inventory CTEs, lock+guard delete batch, duplicate-name
  results, and stock value summed in integer cents via `lib/money.ts`;
  ingredient routes and `GET /api/inventory` stay thin guard/CSRF/envelope
  adapters and `listIngredients` is the single ingredient option projection —
  ingredient catalog module
- Rotating seed credentials? grep E2E + docs for the old secret (#79)
- Confirm screens: invalidate displayed preview on input change; disable
  confirm while reloading? (#75)
- Every dialog dismissal path — Cancel, Escape, X, overlay, and
  `onOpenChange` — must route through the busy guard (#75/#198)
- Async dialog confirmations/submissions route through `useDialogAction`
  (`modules/core/hooks/use-dialog-action.ts`): the dialog owns pending state,
  single-flight/double-click protection, busy controls (`aria-busy`/disabled),
  and the dismissal guard for Cancel/Escape/X/overlay; the action returns
  `false` or throws to stay open and resolves `true`/`void` to close (or
  `closeOnSuccess: false` when a parent callback owns the hand-off) — never
  re-thread local `isLoading` or hand-written busy guards in callers (async
  dialog lifecycle seam; no originating issue)
- Overlay focus restoration is shared (`modules/core/hooks/use-focus-restoration.ts` used by `DialogContent`/`SheetContent`): capture the opener only while open content mounts, restore on close (nested overlays return to nested trigger/parent dialog), and keep focus inside every open dialog/sheet when a focused control is disabled/removed; pending actions pass `DialogContent busy` or `SheetContent busy` to lock Escape/outside/close with `aria-busy` and a disabled X. Radix `triggerRef` is absent for state-driven dialogs — never let close auto-focus fall to `<body>`; `FormControl` must preserve the child control's `data-slot` and only reference a `FormDescription` id when one is registered (shared a11y foundation; no originating issue).
- Auth pages: `method="post"` prevents credentials in URLs pre-hydration/without JS; map API failures through `classifyAuthError` to localized inline login alerts and forgot/reset toasts (never raw server messages), disable/inert fields and controls while pending, focus forgot-success headings, and keep back links as `next/link`. Submission pending/single-flight state, toast mapping, `aria-busy` form props, and the form-scoped Ctrl/Cmd+Enter shortcut live in `useAuthSubmission` (`modules/core/hooks/use-auth-submission.ts`) — never a document-wide form lookup or local pending copies; password visibility state and reveal button live in `modules/core/ui/password-reveal.tsx` and are consumed by login/reset instead of duplicated markup (shared a11y foundation; no originating issue).
- Keyboard shortcuts never navigate as a fallback: Ctrl/Cmd+K only focuses a visible search input (otherwise no-op) so dirty forms are not discarded; Escape/Tab remain owned by Radix overlays (shared a11y foundation; no originating issue).
- Submit gates cover all invalid states, not just the obvious ones?
  (delivery-without-address had no `<form>`, so `required` was inert — #60)
- Async races closed? (stale request closing a reopened dialog; submit
  before session resolves — #60; client list/filter loaders carry a request id +
  AbortController, ignore stale responses, suppress duplicate in-flight submits,
  and abort on unmount — #227)
- Effect deps complete? (config enforces error-level, but read the body:
  the `getValues` omission shipped green as a warning — #99)
- Error paths preserve UX invariants? (invalid payloads never mutate local
  order state or clear the intake form — #60)
- Auth-derived UI derived from server session, not client race state?
  (dashboard shell redirects on server session; #72)
- Auth context seeded from the server session's safe projection in the root
  layout; the client `/api/auth/session` fetch is only the unseeded fallback
  and aborts on unmount (no login overlay race or duplicate request) — #224
- Client API reads use the shared contract modules — type-only DTOs (e.g.
  `modules/dashboard/chart-types.ts`) and runtime parsers
  (`modules/dashboard/client-contracts.ts`) instead of `as`/`as never` casts;
  typed transport calls pass a `parse` contract (unparsed calls return
  `unknown`), and React Query queryFns pass the cancellation `signal` to
  `fetch` — #224
- Client API requests go through the shared transport
  (`modules/core/lib/api-client.ts`): `requestJson` for safe reads and
  unauthenticated/CSRF-exempt auth POSTs (login/logout/password reset),
  `mutateJson` for CSRF-protected writes (single-flight `x-csrf-token`, JSON
  content type, envelope + `ApiError` code/message/details extraction), runtime
  contract parsers instead of raw `response.json`/casts, localized fallback
  messages for errors surfaced to users, and CSRF cache clear on
  login/logout/session change/cross-tab invalidation — direct `fetch`/
  `response.json`/`useCSRFToken` in client components and hooks is migration
  debt (client API transport seam; no originating issue)
- Persisted state has one authoritative source? (current order state reads
  `orders.status`, never re-derived from history rows that can share a
  timestamp; server actions re-check the operational role)
- Derived metrics use persisted data, not assumed rates? (forecast compares
  the last two 30-day periods; zero prior period shows "no baseline")
- SQL expressions with bound parameters grouped by select-list ordinal
  (`GROUP BY 1`), never a repeated expression that binds another placeholder
  (timezone chart buckets)?

## Data integrity

- Every check-then-write atomic or re-guarded at write time? (conditional
  `UPDATE … RETURNING`; liveness predicate in the UPDATE; single
  data-modifying CTE pattern from `lib/inventory-management.ts` →
  `adjustStock`/`deductInventoryForOrder` shared ledger movement writer when
  neon-http has no interactive transactions — #40, #76, #198, #235)
- Multi-table writes on neon-http are one data-modifying CTE (product +
  ingredient links, ingredient + inventory, inventory + movement) or a
  verified `db.batch()` transaction; cross-row invariants (staff last-admin/
  self guards, customer-merge liveness/field fills) are re-evaluated under an
  advisory/row lock or write-time live predicates plus affected-row checks,
  never trusting an unguarded pre-read alone — #228
- Stock adjustments clamp atomically (`GREATEST(0, quantity + delta)`) and the
  movement/response record the actually applied delta, not the requested one —
  #228
- Inventory ledger mutations go through the shared movement writer in
  `lib/inventory-management.ts`: `adjustStock` for clamped manual deltas and
  `deductInventoryForOrder` for one multi-row guarded order statement
  aggregated to one movement per ingredient — never duplicate movement INSERTs
  or loop per-ingredient writes that can partially fail — #235
- Server stock status uses one client-safe classifier (`getStockStatus` in
  `lib/inventory-status.ts`) and one set-based predicate
  (`stockNeedsAttentionSql()` in `modules/products/ingredients.ts`,
  shared by alerts and dashboard attention): inventory stats split `out` from
  `low`, while alerts/attention count both at/below threshold — #235. Low-stock
  alerts are computed from live inventory only (`getLowStockAlerts`); no
  persisted `inventory_alerts` table or `/api/inventory/alerts` route
- Order writes go through `modules/orders/writes.ts` (order creation,
  status/payment/fee/driver mutations): guarded CTEs embed active
  delivery-driver liveness, the `orders` cache tag is expired in the module,
  and post-intake stock deduction is best-effort there; server actions and the
  intake route stay thin adapters, and catalog pricing rejects unavailable
  products server-side (direct API callers cannot bypass UI filters) — #228
- Destructive scripts: run atomically when the driver supports transactions,
  else ensure idempotent re-runnability (demo reseed — #79)
- Unique constraints: pre-check → 400 path AND race catch?
  (email/phone edit — #76; customer phone partial unique index covers live rows
  and duplicate responses carry existing customer details, never silent merge)
- Account management guards enforced server-side: self-demotion, self-
  deactivation, and last-active-admin removal rejected; staff are deactivated
  (`deleted_at`), never hard-deleted so order history survives
- Every race-catch needs a real constraint behind it — a uniqueness catch
  without a unique index is dead code (#81)
- Case handling consistent between matchers and writers? (lowercase
  everywhere — #76)
- Deletes: soft or hard, and what cascades (or doesn't) as a consequence?
  (order items/history cascade vs. soft-delete non-cascade — #64)
- Schema: `schema.ts` ↔ `dev-reset.sql` move together; no Drizzle migrations
  until the first real deployment with data that cannot be nuked — reintroduce
  a baseline `drizzle/` then (#64)
- Documented invariants in `GLOSSARY.md`/`PRODUCT.md`/`AGENTS.md` match code and
  seed rows (e.g. pickup `delivery_fee = 0.00`), and showcase seed invariants
  are asserted transactionally by the reset/reseed runner (`scripts/seed-runner.ts`)
- Seed reset defaults stay explicit: local `pnpm db:reset` is showcase
  (minimal + showcase, `scripts/dev-reset.ts`); tests/CI/E2E/visual use the
  minimal reset (`scripts/dev-reset-minimal.ts` / `db:reset:minimal`) and
  `db:reset:visual` for fixed-clock baselines; CI DB resets still go through
  `seed-runner`

## Privacy

- New stored/transmitted fields: personal data minimized? Snapshots exclude
  credential material? (customer preview projection — #64)
- Order intake keeps immutable contact snapshots and records no online
  payment secrets; manual payment status only (#64)
- The PII ban targets exfiltration surfaces (URLs, logs, payloads,
  responses). New or changed free-text search surfaces with PII use POST JSON
  bodies, never URL query strings or paginated links (order history via
  `/api/orders/history` — #198; customer lookup via `/api/customers/search` —
  #230). Same-device staff intake drafts, if added, never transmit except via
  the existing submit payload (#88)

## Maintenance

- Every future finding that slips through gets distilled into one line here,
  with its issue/PR reference. A checklist that doesn't grow is decoration.
- Order cards keep their ticket-stub anatomy by design: order details is the
  reference for surfaces that dropped ticket styling, while grid/list cards
  keep the perforated stub, equal 14px insets, borderline-centred notch bites,
  content-sized heights with tight tinted rows (no row-spread slack, no
  equalisation), and 44px coarse-pointer growth. Keep Inter for names,
  type/time meta, notes, CTA labels, and payment lines; JetBrains Mono only for
  total (and the fee figure in its caption), time, age, quantities, and chips.
  Don't move phone links, order IDs, sources, Food/Delivery breakdowns, payment
  chips, or Unpaid backgrounds onto cards — all of that lives in details.
  Card transitions are solid filled primary with an arrow; blockers are the
  outlined `advance-blocker` with a pencil — never mix the affordances. Treat
  the ticket-stub card as intentional, never as legacy or pending migration,
  and never as a constraint on non-card surfaces. When revising around an
  approved component, copy its exact markup/classes from the approved source
  instead of retyping approximations — retyped values drift silently and
  reviewers cannot diff intent.
- Visual-system rules live in `DESIGN.md` (the compact map, regenerated via
  `design-compact --write`) and `.impeccable/design-full.md` (full prose,
  regenerated via Impeccable `document`; never hand-edited) plus `docs/UI-REVIEW.md`;
  this checklist's visual bullets must agree with them and the approved comp.
  Keep the dot-led status chips (primary-ink labels except Cancelled red and
  Completed plum; Pending amber, Preparing info blue, Ready green, Completed
  outline with a hollow plum ring, Cancelled red), the node-rail progress
  stepper (weighted label columns with a full-width rail omitted for one slot,
  neutral done nodes, status-tone current node with halo, hollow upcoming
  rings, no steps after cancellation), the newest-first Activity day ledger
  (History icon + mono event count, date-gutter day groups, hairline rail
  behind paper-ringed dots, latest tone halo, no chips/truncation), the
  order-details ledger (ShoppingBag Items heading, tinted rounded item rows,
  split `Kitchen's note` title/body in a full-height warm-gray bar, bottom
  `Record payment` Cash/Transfer row when unpaid sized like `Save delivery
details`), `Delivery to` (semibold address + inline copy icon + `How to find
it`), divided `Contact & handoff` (formatted Customer phone + copy icon,
  Taken by, Delivery driver or `Unassigned`), the status-only footer, custom
  `Select` with no native/OS blue, kitchen notes (split title/body in a
  full-height 3px warm-gray bar + pencil, never a status tint; order cards keep
  their clamped two-line rail note), the soft info-blue demo strip with its
  tinted `Demo environment` tag, normalized text classes (no `text-2xs`, 12px
  minimum, 44px coarse targets), explicit disabled fill/text tokens instead of
  opacity, ticket-free order details, and ticket-stub order cards.
- Tests exercise real code — never placeholder suites that assert literals or
  copy constants (fake accessibility/performance suites removed in cleanup).
- Orphaned modules, dependencies, and routes go with the refactor that
  orphans them; docs lists stay current.
- Shared primitives carry durable accessibility rules: `CardTitle` defaults to `h2` with an `as` override; toasts have localized provider/viewport/close labels, `role="status"` live regions with assertive destructive/polite normal updates, and coarse-pointer close visibility; contrast/token changes update `DESIGN.md` + `.impeccable/design-full.md` + `.impeccable/design.json` with the math tested; the skip link targets content `main#main-content` (shell chrome outside) (shared a11y foundation; no originating issue).
- Move forward, no legacy shims: never keep backward/retro-compatibility
  facades, aliases, fallback formats/paths, or re-export barrels; import from
  the original module and delete the shim. Make breaking changes and migrate
  all callers, tests, seeds, and docs in the same change.
- Single-caller UI shells expose only props real callers use; dead options
  (e.g. unused `DataTable` search/PDF props) and their orphaned i18n keys go
  with the cleanup — #229
- Customer search lookup lifecycle lives in one module
  (`modules/dashboard/customer-search-request.ts`): `useCustomerSearch` owns the
  2-char trimmed minimum, 300ms debounce, abort/stale-response guard,
  loading/error/retry policy, POST JSON request, and optional consumer result
  hook, consumed by both `modules/dashboard/intake-customer.ts` and
  `CustomerMergeDialog` (merge sends the raw query body and keeps previous
  results visible while pending; intake keys results to the trimmed query).
  Order-intake selection state lives in `modules/dashboard/intake-customer.ts`:
  exact-phone auto-selection, active keyboard result index, search-vs-create
  mode, selected customer, create-draft/clear form projection, and the shared
  delivery-address prefill policy/helper. `OrderIntakeCustomerPicker` consumes
  the picker model and renders controls/ARIA only; `OrderIntakeForm` reads the
  selected customer/final mode for submission. Search failures surface a
  distinct inline error with Retry (never the empty-results state or create
  CTA), Enter with open results selects the active/first customer instead of
  submitting, and callers never duplicate prefill or phone policies. The form's
  same-tab sessionStorage draft (cleared on submit/discard, guarded by a
  beforeunload dirty guard) never transmits except via the normal submit
  payload; per-row quantity validation stays localized and focuses the first
  invalid field with an announced error count.
- Directory tables share one localized table module
  (`modules/core/components/data-table.tsx` + `data-table-features.ts` +
  `data-table-row-actions.tsx`): column defs use `DataTableColumnDef` with
  required translated `meta.label` values so visibility menus only list
  labeled columns (never raw column IDs) and optional `meta.exportValue`
  projections so `exportDirectoryCSV` derives localized user-facing
  headers/values in column order from the same column definitions (never raw
  IDs/keys/timestamps; columns without an export projection, such as actions,
  are skipped), and TanStack wiring/registered `sortFns`,
  toolbar/search/export, pagination, accessible `aria-sort`/captions, dashed
  empty states, and the shared row-action kebab (icons, destructive last) live
  in the shared hook/chrome — Customers, Staff, and Inventory consume it
  instead of re-implementing table state or CSV mappings per screen. Desktop
  tables start at `xl` with
  compact card rows below `xl` so 768–1024px never clip actions; action columns
  set `enableHiding: false` with an sr-only header. Products derives `canManage`
  from the server session (staff read-only; mutations stay admin-guarded) and
  updates archived rows immediately; Inventory keeps add/edit/delete admin-only
  while staff adjust stock; directory forms trim names client+server and
  localize max-length messages; the product form keeps Save pinned in a
  scrolling dialog body.
- Products keeps the shared table only at `xl+` and composes its approved mobile
  catalog below `xl` (`products-mobile-catalog.tsx` + `product-mobile-card.tsx`
  - `product-form-sheet.tsx` + `product-ingredients-picker.tsx`): the mobile
    list renders the full search/status-filtered catalog without pagination while
    desktop keeps 10 rows/page, and both surfaces remain in the DOM (CSS-hidden)
    so tests scope via `products-desktop`/`products-mobile` hooks. Availability
    toggles optimistically PATCH `/api/products/[id]` partial `{ available }`,
    move cards between sections, and show an Undo action that PATCHes the previous
    value; failures revert and toast destructively. The archive sheet uses the
    existing DELETE then restores via PATCH `{ available: true }` Undo; mobile
    export maps the current filtered view (desktop export stays search-filtered,
    mapped through the shared column projections). Mobile product forms share
    `product-form-schema.ts` and `product-form-submit.ts` with the desktop dialog;
    the ingredient picker is a second view in the same `ProductBottomSheet`
    surface with its own draft state (`Done` commits to RHF,
    Cancel/X/backdrop/Escape discards and returns to the form untouched), full
    A–Z filtered catalog rows, and pinned removable selected chips; the product
    form and archive sheets pass `ProductBottomSheet busy` while pending
    (catalog-actions export is synchronous).
- E2E specs derive translated accessible names/labels from `messages/en.json`
  (or `es.json` for Spanish visuals) via `e2e/helpers/i18n.ts` (`msg`/`msgRegex`),
  share `signIn` via `e2e/helpers/auth.ts`, and dismiss Radix overlays
  (dialogs, menus, popovers) with `closeLayerWithEscape` (`e2e/helpers/dialogs.ts`); keep seed data names,
  credentials, and option values as literals — the Vitest guard rejects
  hard-coded exact catalog copies that drift when copy changes (use
  `msgRegex` for interpolated/regex labels) — #224
- Shared-DB CI jobs queue instead of cancelling (`cancel-in-progress: false` on
  `ci-shared-db`): never let a new run cancel an in-flight reset/seed or a
  required PR check; one running + one pending, newer pending replaces older
  pending. E2E-only rate-limit overrides (`E2E_*_RATE_LIMIT_MAX`) are explicit
  env config with production defaults unchanged and ignored when
  `VERCEL_ENV=production` — never add hidden bypasses/backdoors — #231.
- E2E keyboard dismissal waits for Radix overlay focus/listener readiness
  (dialogs, menus, popovers via `closeLayerWithEscape`) before pressing Escape:
  Radix mounts its focus scope and DismissableLayer Escape listener in passive
  effects — never race them or delete keyboard coverage — #231.
- Customer lifecycle rules live in `modules/customers/customers.ts`: one
  `CustomerRecord`/live projection shared with directory queries, duplicate-phone
  conflicts carrying the live customer, saved-address reconciliation/merge
  dedupe/default invariants (`modules/customers/addresses.ts` owns pure
  normalization, token similarity, and reconcile rules; `customer_addresses`
  stores canonical `normalized_address` unique per customer and enforces one
  default via partial unique index), merge preview/execute (`FOR UPDATE` +
  guarded order move/retire/usual-address batch), and soft delete. Saved-address
  writes (customer edit, intake save, merge) are guarded by the customer
  `addresses_revision` token under the row lock: a stale plan aborts the batch
  and replans from fresh state, and inserts/updates/deletes re-check liveness
  and revision at write time so archived customers cannot receive orphan rows
  (#295). Customer routes stay thin guard/CSRF/parse/module-call/error-map
  adapters — never raw customer SQL or a second live-customer projection — #236,
  #292.
- Exports in a `'use server'` file are publicly callable server actions: grep
  for production callers and never export unguarded helpers (e.g. cache
  revalidation); test-only helpers live in tests, not production modules —
  #228
- Module-level Intl formatter/timezone caches key every output-affecting
  option and env value (locale, timeZone, formatted fields, currency,
  fraction digits) so env stubs and option variants never read stale output
  — #224
- Client islands and loading routes import skeleton blocks directly from their
  domain module (`skeleton-components/charts`, `/table`), never through a
  barrel — #224
- Reports data is owned by `modules/dashboard/reports-data.ts` (the reports
  UI/data entry point): query keys, period slices
  (`useReportsData`/`useReportsForecast`), and its interfaces; chart contracts
  and period helpers are imported directly from server-safe `chart-types.ts`/
  `reports-period.ts` (runtime parsing in `client-contracts.ts`), and the
  single `FORECAST_REPORT_PERIOD`. `ReportsAnalytics` reads the query once per
  period and passes plain data/loading/error/retry props to the deferred
  `RevenueChart`/`OrdersStatusChart` presentation components — charts never
  fetch or own period state, `modules/core` never imports dashboard types, and
  there is no second hard-coded forecast period (reports data ownership).
  Forecast payloads carry the fixed 30-day window date keys and the UI labels
  the forecast independent of the selected period; status buckets share one
  `status-data.ts` normalizer/sort in `ORDER_STATUS` workflow order (zeros
  omitted) with semantic status colors matching `ORDER_STATUS_PRESENTATION` chart fills and
  largest-remainder integer shares; report
  queries fail fast into one shared retry; period params canonicalize
  server-side and period changes use history-friendly router pushes. Chart
  ranges, SQL reads, status bucket normalization, and payload shaping live in
  `modules/dashboard/report-queries.ts` (`getDashboardCharts`); the charts
  route stays a thin admin/period/error/envelope adapter (report queries ownership).
- Dashboard summary today counts exclude cancelled orders and report
  completed/cancelled separately so overview counters reconcile with the
  board; the active queue carries its total for the truncation line, recent
  orders include customer/type context and deep-link to
  `/dashboard/orders?order=<id>`, and the overview polling island refreshes
  while visible with a manual Updated/Refresh affordance. Shared `Button` icons
  default to `size-4` via `[&_svg]:size-4`; compact icons inside a Button must
  scope only the descendant-icon override on the Button (`[&_svg]:size-3.5`)
  so `cn`/tailwind-merge replaces the base rule — an SVG-only size class loses
  on selector specificity, and this does not override Button geometry or
  typography (overview meta-row icon polish; no originating issue).
- CI/tooling changes keep gates truthful: use `pnpm exec` for repo tools
  (never `npx`/`npm`), gate secret-dependent jobs honestly, serialize
  shared-DB runs (`ci-shared-db`), keep the CI/release gate order in
  `.github/actions/quality-gates` (called after checkout; `performance: 'true'`
  adds release Lighthouse) instead of duplicating steps across workflows, run
  Lighthouse against a production server on its own port (no
  `continue-on-error` hiding failures), and copy verified senders/secret names
  into workflows — never invent them.
- E2E environment contract lives in one dependency-free, test-only module
  (`e2e/environment.ts`): fixed visual clock (`VISUAL_FIXED_NOW`), test-server
  env (`createE2EServerEnv`: blank Upstash + `E2E_*` auth limit overrides with
  the `VERCEL_ENV=production` guard preserved), and the seeded-DB gate
  (`isE2EDatabaseEnabled`). `playwright.config.ts` `webServer.env`, E2E
  specs/auth setup, `scripts/visual-reset.ts`, and CI's `scripts/start-e2e-server.ts`
  consume it — never duplicate the timestamp literal, rate-limit env blocks,
  or DB skip predicates in package scripts/workflows; CI starts the server via
  `pnpm exec tsx scripts/start-e2e-server.ts` (`--visual` for visuals).
- Order requirements keep attention and next-step blockers distinct in one
  module (`modules/orders/requirements.ts`): `getOrderAttention` flags
  non-terminal delivery orders missing fee/driver early (dashboard counts,
  filters, hints), while `getNextStepBlockers` encodes the transitions that are
  actually blocked (fee before ready/completed, driver before completed). SQL
  mirrors in `modules/orders/requirements-sql.ts` and atomic write guards in
  `writes.ts` derive from the same named status/type constants — never
  re-encode the predicates per screen or query; parity tests cover both.
- Order details and board mutations share one seam: `OrderDetailsDialog` takes
  the board `DashboardOrderView` plus `mode` (`manage`/`readOnly`) and derives
  projection/items/activity/fee state internally (read-only needs no drivers or
  callback), while client order mutations (server action, optimistic patch,
  `router.refresh`, busy state, error toast) live in `useOrderMutations` —
  never duplicate action/patch/refresh/toast lifecycles in order UI
  (order-details-delivery seam; no originating issue).
- Procedure: fix valid-only findings and record skipped reasons; see
  [Review workflow](#review-workflow).
