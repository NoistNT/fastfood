# UI review workline

How user-facing changes ship correctly and stay coherent across the template
and its forks. Companion to `CODE-REVIEW.md` (which owns code); this file
owns verification of what the user sees, while `DESIGN.md` owns the visual
system rules. Run it against every UI diff before merging a PR.

## Lenses

### 1. Fidelity — proof the surface exists as designed

- New/changed surfaces render in the `app/components-test/page.tsx`
  fixture (primitives) or carry their own route coverage (flows).
- Route baselines exist at desktop 1280×720, tablet 768×1024, and mobile
  375×667 in `e2e/visual/` (en locale), including loading, empty, and error
  states — not just the happy path. Every new route ships its desktop +
  mobile baselines (or a documented skip reason) and a coverage-map entry
  below (#198).
- Baselines update in the _same PR_ that changes the pixels (mirrors the
  distill-in-resolving-PR rule). Unrelated baseline churn is reverted, never
  committed.
- The authenticated shell stays mounted across route navigation: never key a
  wrapper above `{children}` by pathname or remount the sidebar/header — page
  switches replace only the content region and preserve shell scroll/state.
- Loading states are real: each route's loading boundary uses a skeleton in
  `skeleton-components/` (barrel for server components/loading routes/fixture;
  client islands import their domain module; #224) covered by
  `/components-test?fixture=skeletons`
  that mirrors the page's header/cards/columns. A nested route may inherit a
  parent segment `loading.tsx` only when that skeleton still matches its
  layout; otherwise add a sibling `loading.tsx` (customer detail has its own
  `CustomerDetailSkeleton` fixture).

### 2. Responsive — no breakpoint left behind

- Base styles target small screens, `sm:`+ enhances upward (mobile-first).
- No horizontal overflow at any target width; touch targets stay tappable;
  verify below `md` as well as desktop (emulation is enough, devices optional).
- Mobile filter sheets use the shared `MobileFilterSheet` shell (bottom side,
  `max-h-[85dvh]`, header/title) so board and history match; keep each screen's
  filter controls domain-specific — #227.

### 3. Accessibility — usable by everyone

- Keyboard path reaches and operates every control; focus visible
  (`skip-to-content`, visible rings). Keyboard shortcuts mount only in the
  operational dashboard shell (not auth/delivery/forbidden); Alt shortcuts
  ignore editable targets, all shortcuts ignore `defaultPrevented` and dialog
  focus, and Escape/Tab focus handling stays with Radix primitives — never add
  global document Escape/Tab handlers (#224).
- Native selects render through the shared `Select` primitive
  (`@/modules/core/ui/select`) so focus rings, disabled opacity, and
  coarse-pointer 44px styling stay uniform; never hand-roll select classes —
  #229.
- Dynamic changes announce (`aria-live` on visible feedback — never a visible ghost div).
- WCAG AA contrast; new flows covered in `e2e/` keyboard journeys and labelled controls.

### 4. i18n-visual — both locales render

- Baselines cover light/en plus representative dark/es surfaces
  (`theme-locale.spec.ts`); the remaining es routes still get an eyeball pass on
  preview (es strings run longer — watch truncation, wrapping, and overflow in
  buttons, chips, tables).
- No string literals in JSX or toast/error helpers (keys synced in both
  `en.json` and `es.json`; `pnpm i18n:check` in CI verifies key-set parity).
- Currency displays through `formatMoney` / locale formatting, never literal
  `$` in JSX or template strings (#198).

### 5. Fork-safety — trunk stays neutral

- Visual rules follow `DESIGN.md` (including token-only color usage); no
  fork-specific copy, branding, or business rules in trunk — forks override,
  trunk never assumes.
- Showcase changes keep the demo legible (seeded content, demo banner intact).

## Procedure

1. Self-check the diff against this file during implementation; the PR review
   gate (`AGENTS.md`) runs `code-review` and records the UI verdict table
   before merge.
2. Build against the fixture first for primitives; route coverage for flows.
3. Run the affected visual specs locally against a production `next start`
   with the deterministic visual clock: `pnpm db:reset:visual` (minimal seed
   shifted to the fixed visual date), clear `.next/cache`, stop any running dev
   server, then `pnpm test:visual` — not `next dev` (dev overlay changes
   pixels). Commit intended baseline updates, revert the rest.
4. Eyeball the preview deployment at mobile + desktop (both locales) and
   record the viewports checked in the PR body.
5. CodeRabbit cannot do visual review — never treat its silence on pixels
   as approval; the baselines + your eyes are the gate.
6. Visual CI stays manual dispatch (flakes and data-dependence don't belong
   in the merge gate); running it is required-by-process on UI PRs. The
   workflow seeds the `ci-e2e` database with `scripts/visual-reset.ts` at the
   fixed visual clock and requires `CI_E2E_DB_URL` + `CI_E2E_SESSION_SECRET`
   (the run is skipped honestly when they are absent).

## Coverage map (living list — extend as routes land)

- Primitives fixture: buttons, badges, cards, forms, misc (`components.spec`)
- Auth pages: login + responsive components fixture (`components.spec`)
- Dashboard shell + orders board desktop/tablet/mobile (status lanes + list
  toggle on desktop, compact list on mobile/tablet, mobile Filters sheet,
  empty-day baselines) and collapsed sidebar (`dashboard.spec`); calendar popover is
  intentionally not pixel-baselined (date-dependent highlight/month) and is
  covered by component/E2E keyboard/navigation tests
- Management pages: inventory, products, customers (including filtered empty
  state), staff desktop + mobile; reports desktop + mobile (`dashboard.spec`,
  authenticated subset with `E2E_DB_URL`);
  customer detail (contact edit + recent-orders alignment) desktop baseline;
  admin order history desktop + mobile baselines (`order-history-page.png`,
  `order-history-mobile.png`, mobile Filters sheet covered by `admin-flows.spec.ts`)
- Theme/locale parity: representative dark-theme + Spanish baselines for login, overview, orders, intake, reports, and inventory (`theme-locale.spec.ts`), run under the fixed visual clock.
- Flows: new-order intake and order-details dialog desktop + mobile full-screen
  (`dashboard.spec`); admin order-history filters/details and shared reports
  period URL state covered by `admin-flows.spec.ts`; reports summary and
  sparse-series state covered by `reports-analytics.test.tsx`;
  delivery board flow covered by component/action tests + manual demo-mode
  check (driver baseline needs a delivery account, which the minimal CI seed
  intentionally omits — showcase seed carries `dana.driver@example.com`)
- Loading skeletons fixture: `/components-test?fixture=skeletons` desktop +
  mobile (`components.spec`), including Customers/Staff directory and customer
  detail section baselines; route-shaped skeletons cover page layouts
  (including order history and the delivery-only dashboard); new routes add
  their own when the parent skeleton does not match
- Missing (tracked follow-ups): toast and error/404 route baselines

## Exit ramp

Full route coverage is the highest-maintenance option here: en copy changes
re-render baselines, and dynamic content (prices, dates, toasts) must be
masked or pinned or specs flake. If baseline churn ever exceeds its catch
rate, trim back to key flows + primitives — say so in the PR that does it,
don't let it rot silently.
