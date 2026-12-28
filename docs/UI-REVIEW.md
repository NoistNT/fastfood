# UI review workline

How user-facing changes ship correctly and stay coherent across the template
and its forks. Companion to `CODE-REVIEW.md` (which owns code); this file
owns UI surface behavior and verification of what the user sees, while
`DESIGN.md` (map) and `.impeccable/design-full.md` (full rules) own the visual
system rules. Run it against every UI diff before merging a PR.

## Surface behavior

### Navigation & chrome

- Auth-only app shell: one rounded app panel inside the frame. Narrow collapsible `DashboardSidebar` with brand mark, persisted desktop icon-rail toggle, and one account menu at the bottom (`UserAvatar` + name + email → `ThemeSubmenu` + Logout, avatar pinned to the same offset expanded/collapsed); top `DashboardHeader` carries breadcrumb, explicit back link on nested routes, and `UserMenu` only below `md`.
- App shell is viewport-bounded: only the content region scrolls; the sidebar/account menu and header stay fixed (including when the demo banner is shown).
- Below `md`: logo + hamburger opens the left sheet with the same nav and account controls; header keeps breadcrumb + mobile user menu.
- Back navigation on nested routes (`/dashboard/orders/new` → orders, `/dashboard/customers/[id]` → customers) is an explicit parent `<Link>` in the header, never `history.back()`.
- Navigation entries: Overview (`/dashboard`), Orders (`/dashboard/orders`), Customers (admin), Staff (admin), Products, Inventory, Reports (admin). Delivery-role accounts get a dedicated `/dashboard` deliveries board (active assignments, mark delivered, completed deliveries with per-order fee and total earned, auto-refresh) and no sidebar/nav to operational pages. One entry point per destination; no public storefront, profile page, cart, or footer chrome.
- Public routes are only `/login`, `/forgot-password`, `/reset-password`; unauthenticated visits to any other route redirect to `/login`, roles without access go to `/forbidden` (Back to orders for operational roles, Back to deliveries for delivery accounts, and Sign out for everyone, including no-role accounts).
- Theme via `ThemeSubmenu` inside the account `UserMenu`; avatars via `<UserAvatar>` — single initial via `getUserInitials`, identical across chrome.
- Header breadcrumb nav uses its own localized label (not the sidebar navigation label), marks the current crumb `aria-current="page"`, shows back + current page label on small screens, and omits the duplicate parent crumb on nested desktop routes; the sidebar brand's accessible name includes the visible `FastFood Operations`, and theme items expose menuitemradio/checked state.

### Order board behavior

- Orders board (`/dashboard/orders`) defaults to today's business day and supports day navigation (prev/next, Today, calendar day picker) for staff and admin, plus persisted grid/list view toggle (grid default). Grid lanes use two columns below `xl` and three at `xl`+; list and sub-`lg` views keep the same status lanes, counts, and oldest-waiting timers. Finished is split into completed/cancelled counts with oldest-finished info and stays discoverable. Cards are ticket stubs (visual anatomy in `.impeccable/design-full.md`): the header shows the customer name as a details button, `type → mono time` meta (source lives in details) with dot separators, a permanent dot status chip at the meta row’s right end, and top-right elapsed age always (stale ages over 120 minutes read `Overdue · …` with an alert icon in destructive red); the content-sized ledger (no equalisation anywhere including the finished grid) keeps rows tight at the top (up to three single-line rows, then a left-aligned `+N more items` button opening details) and follows with a clamped two-line rail kitchen note (3px warm-gray left rule + pencil) with an expander below the clamped text that grows the card; the perforated stub (equal 14px insets, bites centred on the borderline) shows the caption (`Total`, link-ink `Total excl. delivery` with the provisional figure itself in link ink, or `Total incl. {fee} delivery` when set), 18px mono total, and concise payment line (`Paid · method` with a success dot and text; link dot + `Unpaid` in link ink with no chip background). Order ID, phone, source, full item list, Food/Delivery breakdown, and assignee live in details; pickup orders omit delivery wording, cancelled deliveries never show a pending fee, and terminal cards keep the footer with the menu only. Admin Order history (`/dashboard/orders/history`) is linked from the Orders header and calendar popover (coarse-pointer 44px inline-link target), keeps card rows below `xl`, renders order IDs, phone numbers, money, and semantic `<time>` timestamps in `font-mono` (desktop rows use an `icon-sm` outline View details button, card rows a labeled `View details` button), uses the shared mobile Filters-sheet shell, persists non-PII filters/page in the URL, validates From/To, and keeps free-text search in POST/same-tab state. Both boards use draft + Apply with active filter chips; `?order=<id>` deep-links details.
- Order cards and list rows intentionally keep one ticket-stub anatomy across grid and list (order details is the reference for surfaces that dropped ticket styling): identity header, content-sized items/notes ledger, and perforated stub footer. Grid cards start rows tight under the hairline, cap at three items + a left-aligned overflow button opening details, follow with the clamped rail kitchen note and its expander below the clamped text, separate the footer with a dashed tear line and borderline-centred canvas notches, and pair the money block with centred actions (solid primary transitions with an arrow; outlined pencil blockers that open details) and the ghost `icon-compact` `⋯` menu with View details / Move back / Cancel (wrapping under the money block when narrow or when 44px coarse-pointer targets need room). Desktop list rows (`xl+`) are dense single rows: identity (`14rem`: name, type·time meta, chip below), inline items over the rail kitchen note in the flexible middle, a full-height vertical dashed tear (border-to-border, bites centred on the top/bottom borderlines), left-aligned money (`10rem`) and a fixed-width right-aligned age/actions block (`14.25rem`) so the tear aligns across rows; row height follows content with no equalisation, and below `xl` the row collapses into the same stacked card as mobile. The primary action is contextual: delivery orders blocked on a missing fee show `Add delivery fee`, and orders blocked on a missing driver show `Assign driver`, opening the details dialog with focus on that control instead of a failing status call; other status changes move the card to its new lane and return focus to the moved card article (opening Finished when needed, or falling back to the board heading when a filter hides the card). Card transitions use the solid filled primary, blockers use the outlined `advance-blocker`, while New order stays the filled primary; marking a ready order completed asks for confirmation. Type appears as a quiet inline meta label on cards and in the details header (source lives only in details), while the assignee (`Taken by`/`Delivered by`), order ID, phone, full notes/items, and money breakdown live in the details dialog. Cancel lives in the menu; card next-step/cancel controls disappear on terminal states, while details keeps manual payment correction and hides fee/driver editing once terminal.
- The details dialog opens with a compact ruled `bg-card` header (customer name + dot status stamp; active orders past the 120-minute stale threshold add a destructive `Waiting {age} · Overdue` badge beside it; `text-xs` meta line with copyable short `#ID`, mono timestamp, mono elapsed age, inline type and `OrderSourceMeta`) above the progress-track stepper (desktop four-step `<ol>` of weighted label columns — `0.5fr` ends, `1fr` middle, first label left-aligned and last right-aligned — with nodes positioned across the full width; an absolute full-width 2px rail behind them, omitted for a single slot, with done `foreground/55`, current status-tone dot inside a translucent tone halo, hollow upcoming rings, and a destructive stop with no later slots; below `sm` a left-aligned `Step n of 4 · Status` bold row + muted status description sits above the same rail). Its body is one scrolling region: an open receipt ledger (ShoppingBag + uppercase ITEMS heading with mono unit count, tinted rounded item rows with a `w-7` quantity gutter, `$X each` unit-price line and right-aligned line subtotal, a split `Kitchen's note` with pencil + bold title and body below in a full-height 3px warm-gray bar, content-width dashed divider, Food/Delivery/Total math with bold `text-2xl` total, and the dot payment line directly under the total: `Paid by Cash`/`Paid by Transfer` success ink or `Unpaid` link ink; when unpaid and editable, a bottom `Record payment` row with content-width Cash/Transfer outline buttons matching `Save delivery details` height, opening the `Record {total} as paid by {method}?` confirmation) beside a tinted handoff rail (a `Delivery to` block with a semibold address + inline 44px copy icon and optional `How to find it` row; a divided `Contact & handoff` block with formatted `Customer phone` + copy icon, `Taken by`, and `Delivery driver` or explicit `Unassigned`; and stacked delivery fee/driver setup with compact labels, `Required before Ready`/`Required before Complete` tags, one dirty-aware Save, unsaved helper + `Revert` link, Saved status, early hints, fee-removal confirmation, and a Save & close / Discard dirty-dismissal guard). The full-width Activity band below is a newest-first day ledger: History icon + uppercase heading with mono event count, a top hairline plus separators between day groups, per-day `<ol>` lists laid out beside a stacked weekday/full-date gutter above `sm` (stacked above the list below `sm`), compact `text-xs` rows (dot, label + actor, right-aligned mono time, no chips/truncation), a trimmed hairline rail through each day's dot column broken by paper rings around 6px colored dots, a soft tone halo on the newest dot, and an explicit empty state with no list/count. Next-step blockers render as a full-width destructive alert bar above the footer (`role="status"`, alert icon, message + underlined `Set fee`/`Assign driver` link focusing the missing field, linked to the disabled primary via `aria-describedby`, no native `title`). The pinned footer is a status-only row (More menu with Cancel order and, when paid, Mark unpaid; visible Move back; transient `Paid by {method} · just now` success chip beside it; filled compact primary next step). Status and payment successes announce in an `aria-live` region and toast with an Undo action where reversible; dialog, overlay, and kebab menu disable entrance motion, kebab items have no transition, and `DialogContent` receives `busy`. Initial focus lands on the non-mutating dialog title, except card-triggered `Add delivery fee`/`Assign driver` actions which focus the fee input or driver select. It consumes the board order view in manage mode on the board and read-only mode in history (no driver list or mutation callback required); read-only mode shows an archived/read-only banner, keeps copy actions, omits mutation controls and the ledger payment row, and ends with a `Back to history` footer button; delivery contact fields show the snapshotted destination address, `How to find it`, and kitchen notes distinctly (one-off orders without How to find it omit the `How to find it` row). Phone numbers keep a 44px coarse-pointer target via shared CSS rather than a permanent `min-h-11`; above `sm`, order details becomes a dialog with the two-column ledger/handoff grid and pinned footer, and below `sm` it is full-height full-screen with compact padding, setup surfaced first in the rail, scrolling body, and full-width footer rows. Below `lg`, the orders board and order history keep search visible and collapse their filter controls into bottom Filters sheets; history search has a visible mobile submit and From>To shows inline validation.
- Delivery board (`/dashboard`, delivery-only role) sorts ready deliveries first then waiting (oldest first), shows customer payment separately from driver earnings, labels destination address and snapshotted `How to find it` distinctly on active/completed cards and in the delivery confirmation, renders active-card kitchen notes with the rail note treatment (3px warm-gray left rule + pencil), labels completion time from status history with day grouping, shows auto-refresh last-updated status with manual refresh, and identifies customer/order/address/how to find it in the delivery confirmation. Metrics sit above active cards on first screen. Order details and read-only history show the same snapshotted destination fields with distinct labels; order cards keep kitchen notes only and one-off deliveries never show a usual-address direction.

### Order intake

- `/dashboard/orders/new` renders one centered ticket sheet (no nested card wrappers) inside a single scrolling region with a pinned summary/submit footer on every breakpoint. The footer shows Food and Delivery lines only for delivery orders, marks a missing fee in link ink with `Total excl. delivery`, keeps the empty total quiet until items exist, and uses a quiet outline submit action until items exist, then the filled primary action.
- Customer selection keeps the debounced POST search combobox/listbox (`customer-search-results`, `customer-option-<id>`) with exact-phone auto-selection and full keyboard handling (Arrow/Enter/Escape); a one-character query explains the two-character threshold instead of offering Create customer. Search result rows are 44px targets, phone numbers use the `formatPhoneNumber` display formatter (Argentine `+54 9` grouping with neutral digit-group fallback), the usual saved address and its How to find it are shown from the customer's saved addresses, and search failures show inline Error + Retry without create actions.
- Creating a customer uses the shared FormLabel required/optional markers, the inline customer address and How to find it fields stay distinct from kitchen notes, long-text counters appear only near the limit, and the selected-customer card uses a quiet tonal surface with Change plus a distinct inline phone-required path (`Create a new customer with a phone`).
- Items use a searchable product quick-add combobox/listbox showing prices with keyboard selection; choosing a product adds it or increments its quantity. Item rows are a flat divided ledger with quantity input, line subtotal and remove action; quantity validation runs on blur/submit rather than every keystroke, with row errors wired through `aria-invalid`/`aria-describedby`. Empty catalogs keep a distinct message + Retry.
- Order type, source, payment status and conditional payment method use 44px radio-pill groups. Payment method appears only when Paid and is required there; payload sends `paymentMethod: null` while unpaid. Delivery orders with a selected customer who has saved addresses list them by address text, usual first and marked `Usual`, plus `Another address`; choosing a saved address shows its address and saved How to find it read-only, while `Another address` (and first-time delivery customers, who see a single address/How to find it path with no destination radio) enters address and How to find it separately and never inherits the usual address's How to find it. `Another address` and first-time delivery show a default-checked `Save this address to [Name]'s addresses` checkbox with optional one-off behavior copy; saving adds a saved address atomically with the order (first saved address becomes usual, additional saved addresses leave the existing usual unchanged, exact normalized duplicates reuse the saved row), unchecking stores only the order snapshot, and similar saved addresses prompt non-blocking `Use saved address` / `Save as separate` actions (using saved switches the destination and creates no new row). Delivery fee/hint stays below; switching to delivery prefills the usual saved address without changing the customer record, and customer changes reset destination fields. Kitchen notes remain a separate optional textarea. Drafts persist/restore destination fields (`savedAddressId`, save checkbox, address, How to find it) with undo.
- Error summary lists linked field buttons and focuses the first invalid field; duplicate-phone recovery focuses/scrolls the banner with Edit phone and Use existing customer actions. Drafts are scoped per signed-in user in sessionStorage with a saved timestamp (restored banner shows time and Discard opens an undo toast), clear on sign-in/out, and guard unload while dirty. Below `md`, the same viewport/overflow and touch-target rules apply as elsewhere.

### Customer & staff surfaces

- Directory surfaces (`/dashboard/customers` and `/dashboard/staff` admin; `/dashboard/inventory` operational) share one grammar: page header, toolbar card with search, mapped CSV export (filtered rows, localized user-facing headers/values), column visibility (never the actions column), and primary CTA; table card at `xl+` with compact card rows below `xl` (no clipped actions at 768–1024px), 10 rows/page with live `Page N of M` info, sortable headers with `aria-sort`, sr-only actions header, and a three-dot row-action menu (icons, destructive last); empty and no-match states are dashed with icon + message + an action when the role permits (read-only staff see the message without management CTAs). Customer detail shows name/description (the shared header supplies the back link and customer breadcrumb), contact fields, saved addresses identified by address text with a `Usual` marker and their How to find it, and recent orders with count, touch-sized order links, and order-history link.
- Products keeps that directory grammar only at `xl+` (page header, toolbar search/CSV/Columns/Add, sortable headers, 10-row pagination, kebab edit/archive) and swaps below `xl` (including tablet 768) to its approved mobile catalog: no page-local title (the shell header's `text-sm font-medium` label is the title), a sticky paper control bar with short-placeholder `Search products` input (descriptive accessible label covering name/description/ingredients), `•••` catalog-actions bottom sheet with current-view count summary + `Export CSV` (`Columns` stays desktop-only), live-count All/Available/Unavailable tabs (44px targets, active ember fill, arrow/Home/End keys), the full search/status-filtered catalog without pagination, Available/Unavailable sections with status dot + mono count (`Hidden from orders` hint on Unavailable, off items below), and a sticky bottom ember `Add product` dock for admins. Cards are 10px paper scan cards with no shadow (unavailable keeps paper with destructive border): name `CardTitle` + bordered mono price tag, description above the meta row (truncated collapsed, un-clamped in place expanded, never duplicated in the tray), success/destructive tinted availability switch (optimistic partial PATCH `{available}` with Undo toast and failure revert, pending-disabled) + ingredient-count/chevron toggle (44px targets, `aria-expanded`/`aria-controls`), and a dotted `line2` perforated tray with Ingredients chips, ember `Edit product`, and destructive-soft `Archive` only when available. Read-only staff keep the read-only notice and retain search/export while losing switch, tray edit/archive, and the add dock. Empty states use dashed icon/message with `Clear search` (no search matches) or `Show all products` (empty status filter); an empty catalog keeps existing empty/read-only copy.
- Products sheets use bottom `Sheet` (`side="bottom"`, `bg-black/50` overlay, paper, 12px top corners, ~340ms slide, `busy` dismissal locking): the add/edit sheet is `h-[92dvh]` with pinned header, scrolling body, and pinned Cancel/Save footer keeping full validation and POST/PATCH payloads; the ingredients field summarizes selected chips/count with one full-width `Edit ingredients`/`Add ingredients` button; the picker opens in the same sheet surface with `Edit ingredients` header/hint, pinned removable 44px selected chips wrapping to two rows then scrolling (`max-h-24`), search filtering the full A–Z catalog into 48px checkbox rows with right-aligned mono units (selected chips stay removable when search hides their row), live selected count, and Cancel/Done. Done commits only the form draft; Cancel/X/backdrop/Escape discards picker changes and returns to the form untouched; Save persists `ingredientIds`; add starts with none and edit preserves existing ids. The archive confirmation sheet reuses existing copy + product summary + destructive confirm, and its Undo restores through PATCH `{available: true}`.
- Customers search name/phone/saved-address text/How to find it, manage a saved-address book per customer (add/edit/remove addresses, edit How to find it, set the usual address; plain address text with no Home/Work labels), and save with a non-blocking similar-address prompt (`Use saved address` / `Save as separate`) where exact normalized duplicates reuse the saved row. New customer, edit, merge, soft delete; duplicate-phone alert offers opening or merging persisted duplicates; merging combines and dedupes saved addresses while keeping one usual address; Staff manages accounts and delivery drivers with search name/email/role (add with setup link/copyable fallback, role, deactivate/reactivate; self-demotion, self-deactivation, last-admin removal, and hard deletes blocked); Inventory searches ingredient/unit with admin-only add ingredient/edit/delete and staff Adjust stock.

### Dashboard & reports

- Dashboard home (`/dashboard`) shows today's operational counters (cancelled orders excluded from today's total and counted separately with completed/cancelled status-link chips), section titles with accessible info popovers for count/attention details, the oldest active queue slice with the Oldest badge in the right metadata group and a footer that shows "Showing X of Y oldest" only when truncated plus one Open board link, newest orders with customer name/type context, and needs-attention rows (including all low-stock inventory scope). On mobile the header keeps the title and New order CTA on one row with the description full-width underneath and restores the desktop layout at `sm+`. Order rows deep-link to `/dashboard/orders?order=<id>`; the queue sits above needs-attention above newest orders on small screens; status tiles carry a visible affordance; empty states offer a CTA (New order / Open board). A client island refreshes every 20s while the tab is visible and shows an Updated HH:MM meta row (clock icon, machine-readable `<time>`, mobile split time/Refresh, right-aligned cluster at `sm+`) with a manual Refresh, retryable error, and polite live announcement.
- Admin-only Reports (`/dashboard/reports`) owns a URL-backed shared period control (history-friendly push so Back undoes changes; invalid/default params canonicalize server-side) for revenue trend and status breakdown, a period summary header (total revenue, orders, change vs the prior equal period, explicit selected date range, and "Data available from…" coverage when history is shorter), a sparse single-day revenue callout, an empty-period CTA (View all time / New order), and a revenue forecast fixed to the last two real 30-day periods labeled "Next 30 days (fixed window)" with explicit current/prior/next date ranges and "independent of the selected period" (no assumed growth rate; previous-period zero yields a "no baseline" state). The selected period feeds the summary and both chart cards from one report data query; on failure the summary shows one shared retry and charts show their message only. Status buckets sort kitchen workflow order (pending → preparing → ready → completed → cancelled, zeros omitted) with semantic status colors matching `ORDER_STATUS_PRESENTATION` chart fills, largest-remainder shares summing to 100%, and a non-color legend/list with counts; charts expose accessible labels + sr-only data tables.

### States & feedback

- Async routes get `loading.tsx` skeletons (`role="status"`, `aria-busy="true"`); empty states need a message + CTA button when the role permits an action. Pending report/summary states expose `aria-busy`/`role="status"` and preserve layout height; report period menus expose `aria-checked` with a checkmark and a chevron trigger. Client dashboard polling pauses while hidden.
- Destructive or irreversible actions (cancel order, staff role/status change, mark delivered) require explicit confirmation; confirmation dialogs guard every dismissal path while a mutation is in flight, disable confirm/cancel with `aria-busy`/spinner feedback, close only after success, and stay open on failure (`false` or thrown error). State-driven dialogs/sheets capture the opener only when open content mounts and restore focus on close (nested surfaces return to the nested trigger/parent dialog, never `<body>`); every open dialog keeps focus contained when a focused control is disabled/removed but ignores focus moving into a nested menu, listbox, popover, or dialog, confirmation dialogs pass `DialogContent busy` and product/archive sheets pass `SheetContent busy` to lock Escape/outside/close with a disabled X and `aria-busy`, and Escape/Cancel/X work again after a failed action; form dialogs/sheets pass `busy={isSaving}` when their feature surface adopts the shared dialog lifecycle. Product sheet picker close/back returns to the form view instead of dismissing the sheet.
- Shared form labels, helper text, warnings, and errors stay at the 12px label scale (`text-xs`); inputs keep the 16px→14px md ergonomics, while select triggers stay `text-sm`, checkboxes are 16px with a 4px radius, and switches use a pill track with default/sm sizes. Disabled inputs, textareas, selects, checkboxes, switches, options, menu items, and primary buttons use explicit disabled fill/text tokens instead of opacity; dialogs and sheets share the bold `text-xl` title scale. Toasts are live regions (`role="status"`, assertive for destructive/polite otherwise) with localized provider/viewport/close labels, `aria-hidden` close icons, and a visible 44px close affordance on coarse pointers.
- Errors: `ErrorBoundary` around client islands; `toast({ variant: 'destructive' })` for action failures.

## Lenses

### 1. Fidelity — proof the surface exists as designed

- New/changed surfaces render in the `app/components-test/page.tsx`
  fixture (primitives) or carry their own route coverage (flows).
- Import UI primitives and skeleton blocks directly from their owning module
  (`@/modules/core/ui/sheet`, `@/modules/core/ui/utils-sheet`,
  `@/modules/core/ui/skeleton-components/charts`): never keep or import through
  re-export barrels/facades — migrate every consumer in the same change
  (`CODE-REVIEW.md` Maintenance).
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
  `skeleton-components/` (import the owning domain module directly — no barrel,
  per `CODE-REVIEW.md` Maintenance, #224) covered by `/components-test?fixture=skeletons`
  that mirrors the page's header/cards/columns. A nested route may inherit a
  parent segment `loading.tsx` only when that skeleton still matches its
  layout; otherwise add a sibling `loading.tsx` (customer detail has its own
  `CustomerDetailSkeleton` fixture).

### 2. Responsive — no breakpoint left behind

- Base styles target small screens, `sm:`+ enhances upward (mobile-first).
- No horizontal overflow at any target width; touch targets stay tappable;
  verify below `md` as well as desktop (emulation is enough, devices optional).
- Below `xl`, Customers, Staff, and Inventory render compact card rows
  instead of wide tables (desktop tables begin at `xl` so the sidebar never
  hides actions/prices behind horizontal scroll at 768–1024px), while Products
  swaps to its single-column mobile catalog at the same `<xl` breakpoint
  (including 768px tablet; desktop table at `xl+`, mobile list unpaginated and
  desktop still 10 rows/page). Long desktop descriptions and ingredient `+N`
  chips open popovers with the full content; mobile product cards truncate the
  description collapsed and un-clamp it in place when expanded with the tray.
  On coarse pointers, buttons, popover triggers, icon controls, close controls,
  inputs (including RHF form-control inputs — `FormControl` preserves the child
  input slot), selects, textareas, wrapping and associated
  radio/checkbox/switch labels, nav/menu items, tel/mailto/auth and inline
  links, link-rendered badges, and toast close controls get 44px minimum targets
  (including admin mobile row action buttons). The orders board compacts its mobile header into
  title + History/New order actions, one day-nav row, and a single search/filter
  row so totals and actions appear sooner; order-card footers wrap the CTA and
  kebab under the money block when the 44px coarse-pointer targets do not fit on
  one line, and desktop list rows stay stacked cards below `xl`.
- Mobile filter sheets use the shared `MobileFilterSheet` shell (bottom side,
  `max-h-[85dvh]`, header/title) so board and history match; keep each screen's
  filter controls domain-specific — #227.

### 3. Accessibility — usable by everyone

- Keyboard path reaches and operates every control; focus visible
  (2px general / 3px controls: buttons, links, inputs). The skip link is the first
  focus stop and targets `main#main-content` inside the content region with
  `tabIndex={-1}` (shell chrome stays outside the main landmark); activation
  focuses content programmatically so the next Tab stays in content. Keyboard
  shortcuts mount only in the operational dashboard shell (not
  auth/delivery/forbidden); forgot/reset forms bind their own form-scoped
  Ctrl/Cmd+Enter submit through `useAuthSubmission` (no document-wide form
  lookup), while login leaves the shortcut unbound. Ctrl/Cmd+K only focuses a
  visible search input and never navigates
  away (no-op otherwise), Alt shortcuts ignore editable targets, all shortcuts
  ignore `defaultPrevented` and dialog focus, and Escape/Tab focus handling
  stays with Radix primitives — never add global document Escape/Tab handlers
  (#224).
- E2E keyboard dismissal waits for Radix overlay focus/listener readiness
  (`e2e/helpers/dialogs.ts` `closeLayerWithEscape`, dialogs/menus/popovers)
  before pressing Escape: Radix mounts its focus scope and DismissableLayer
  Escape listener in passive effects, so never race them or delete keyboard
  coverage — #231.
- Selects render through the shared custom `Select` primitive
  (`@/modules/core/ui/select`) — a Popover-backed combobox/listbox with token
  surfaces, rail selected option, ember check, focus rings, explicit disabled
  tokens, and 44px coarse-pointer triggers/options; never use a native `<select>`
  or hand-roll select classes — #229.
- Dynamic changes announce (`aria-live` on visible feedback — never a visible ghost div).
- Order intake customer lookup keeps its combobox/listbox ARIA contract
  (`role="combobox"`, `aria-expanded`, `aria-controls="customer-search-results"`,
  `aria-autocomplete="list"`, `aria-activedescendant="customer-option-<id>"`,
  option `aria-selected`); active-index keyboard handling stays in
  `modules/dashboard/intake-customer.ts` and the picker renders controls/ARIA only.
- WCAG AA contrast (token math covers tinted semantic chips, demo banner, and destructive-soft in both modes; keep `app/globals.css`, `DESIGN.md`, `.impeccable/design-full.md`, and `.impeccable/design.json` in sync); shared FormLabel supports required/optional markers; new flows covered in `e2e/` keyboard journeys and labelled controls.
- Auth pages post credentials (`method="post"`), set autocomplete (`email`/`current-password`/`new-password`), expose persistent inline `role="alert"` errors mapped from auth error categories (invalid credentials/rate-limit/network), lock fields/demo actions and announce signing in while pending, avoid timer autofocus, focus forgot-success headings, and use `next/link` back links; forgot/reset failures use localized fallback copy instead of raw API messages.

### 4. i18n-visual — both locales render

- Baselines cover light/en plus representative dark/es surfaces
  (`theme-locale.spec.ts`); the remaining es routes still get an eyeball pass on
  preview (es strings run longer — watch truncation, wrapping, and overflow in
  buttons, chips, tables).
- Visible strings and synced `en`/`es` keys follow the `AGENTS.md` i18n rule
  (`pnpm i18n:check`).
- Column visibility menus display translated column metadata labels from the
  shared directory table columns (never raw column IDs), matching header labels
  in both locales.
- Currency displays through `formatMoney` / locale formatting, never literal
  `$` in JSX or template strings (#198).

### 5. Fork-safety — trunk stays neutral

- Visual rules follow `DESIGN.md` and `.impeccable/design-full.md` (including token-only color usage); no
  fork-specific copy, branding, or business rules in trunk — forks override,
  trunk never assumes. Approved exception: the shared phone display formatter
  groups Argentine `+54 9` mobiles and falls back to neutral digit groups.
- Showcase changes keep the demo legible (seeded content, the soft info-blue demo banner with its tinted `Demo environment` tag intact).

## Procedure

1. Self-check the diff against this file during implementation; the PR review
   workflow ([`CODE-REVIEW.md`](CODE-REVIEW.md) § Review workflow) runs one full
   `code-review` at PR-ready and delta-only re-review after fixes.
2. Build against the fixture first for primitives; route coverage for flows.
3. Verify visual baselines against a production `next start` with the
   deterministic visual clock — not `next dev` (dev overlay changes pixels).
   Page baselines must capture the root scroll frame through `appFrame(page)`
   (`e2e/helpers/visual.ts` → `[data-app-scroll]`), never `<main>`; landmark or
   scroll-wrapper changes require updating the visual specs and refreshing the
   committed baselines, with the spec/helper/layout contract guarded by
   `test/lib/visual-capture-guard.test.ts`. Route paths, readiness contracts,
   and baseline names per viewport/locale live in the `visualRoutes` catalogue
   in `e2e/helpers/visual.ts`; visual specs iterate it instead of duplicating
   waits or names (`test/lib/visual-route-catalogue.test.ts`). The local
   fixed-clock reset path and
   manual `visual-regression.yml` dispatch (when the local worktree lacks a
   seeded DB) are detailed in [`ENVIRONMENTS.md`](ENVIRONMENTS.md) § Visual
   verification. Commit intended baseline updates, revert the rest. Drafts and mockups get
   the same treatment before they are shown for approval: render at shipped
   size with the real fonts/tokens, screenshot-verify locally, and measure
   claimed geometry (alignment, gaps, borderline centring) with DOM rects or
   pixel scans — scaled renders hide 1–3px offsets that measurement catches.
4. Eyeball the preview deployment at mobile + desktop (both locales) and
   record the viewports checked in the PR body Evidence.
5. CodeRabbit cannot do visual review — never treat its silence on pixels
   as approval; the baselines + your eyes are the gate.
6. Visual CI stays manual dispatch (flakes and data-dependence don't belong
   in the merge gate); visual verification (the manual workflow or local
   fixed-clock path) is required-by-process on UI PRs. Dispatch, secret gate,
   and fixed-clock seed details live in
   [`ENVIRONMENTS.md`](ENVIRONMENTS.md) § Visual verification.

## Coverage map (living list — extend as routes land)

- _Primitives fixture_ (`/components-test`): every shared button variant/size and explicit disabled state, generic and link-rendered badges, the locked order/payment/source/type chip mapping, cards, form controls (labels at 12px with required/optional markers, form description/error wiring, inputs/textarea/select/checkbox/switch including invalid, indeterminate, loading/success, and disabled states), enhanced input, password reveal, table (selected row, footer, caption), calendar (selected and disabled days), skeleton blocks, and dialog/confirmation/sheet/popover/dropdown-menu/tooltip/toast triggers. Route-level light baselines cover desktop/tablet/375/390/320 (desktop and tablet include the top buttons, badges, and order-badges sections; mobile/narrow show the top buttons section); section baselines cover the remaining fixture sections (cards, forms, selection/toggles/validation, data, overlays, misc) at desktop and in dark mode, plus forms at tablet/mobile/390/320 and data at 320; route-level dark coverage is the dark Spanish baseline (`components.spec`, `theme-locale.spec`) — the fixture is the component contract.
- Auth pages: login + responsive components fixture (`components.spec`)
- Dashboard shell + orders board desktop/tablet/mobile (status lanes in grid
  and list, list toggle, mobile Filters sheet, empty-day baselines) and
  collapsed sidebar (`dashboard.spec`); calendar popover is
  intentionally not pixel-baselined (date-dependent highlight/month) and is
  covered by component/E2E keyboard/navigation tests
- Management pages: inventory, products, customers (including filtered empty
  state), staff desktop + mobile; reports desktop + mobile (`dashboard.spec`,
  authenticated subset with `E2E_DB_URL`); products desktop/tablet/mobile
  baselines plus expanded card, add/edit sheet, and ingredient-picker sheet
  states (`dashboard.spec`), plus dark Spanish mobile products
  (`theme-locale.spec.ts`);
  customer detail (contact edit, saved addresses + usual marker, and recent-orders alignment) desktop baseline;
  admin order history desktop + mobile baselines (`order-history-page.png`,
  `order-history-mobile.png`, mobile Filters sheet covered by `admin-flows.spec.ts`)
- Theme/locale parity: representative dark-theme + Spanish baselines for login, overview, orders, intake, reports, inventory, and mobile products (`theme-locale.spec.ts`), run under the fixed visual clock.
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
