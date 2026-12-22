---
name: FastFood Operations
description: A calm, warm, border-first operations console with an ember orange-red accent and receipt-like mono details.
colors:
  ember-orange-red: 'hsl(12 82% 39%)'
  ember-orange-red-lifted: 'hsl(16 88% 62%)'
  ember-charcoal: 'hsl(20 10% 8%)'
  paper-cream: 'hsl(32 22% 94%)'
  surface-white: 'hsl(0 0% 100%)'
  toasted-sand: 'hsl(32 18% 92%)'
  sand-accent: 'hsl(32 20% 91%)'
  warm-taupe: 'hsl(26 9% 42%)'
  dark-muted-taupe: 'hsl(30 9% 67%)'
  hairline: 'hsl(28 16% 80%)'
  input-boundary: 'hsl(28 16% 72%)'
  charcoal-panel: 'hsl(22 9% 12%)'
  charcoal-popover: 'hsl(22 9% 14%)'
  warm-ink: 'hsl(24 14% 12%)'
  secondary-ink: 'hsl(24 12% 15%)'
  warm-white-ink: 'hsl(34 22% 94%)'
  signal-red: 'hsl(0 72% 43%)'
  kitchen-green: 'hsl(145 63% 27%)'
  ticket-amber: 'hsl(32 92% 30%)'
  courier-blue: 'hsl(212 85% 40%)'
  dark-signal-red: 'hsl(0 78% 72%)'
  dark-kitchen-green: 'hsl(142 58% 48%)'
  dark-ticket-amber: 'hsl(36 92% 58%)'
  dark-courier-blue: 'hsl(210 85% 62%)'
  dark-hairline: 'hsl(24 8% 21%)'
  dark-input-boundary: 'hsl(24 8% 24%)'
  dark-secondary-surface: 'hsl(24 8% 17%)'
  chart-sun: 'hsl(32 85% 52%)'
  chart-mint: 'hsl(145 55% 38%)'
  chart-sky: 'hsl(212 72% 48%)'
  chart-plum: 'hsl(280 45% 52%)'
typography:
  display:
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '1.875rem'
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: '-0.025em'
  headline:
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '1.5rem'
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: '-0.025em'
  card-title:
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '1.125rem'
    fontWeight: 600
    lineHeight: 1
    letterSpacing: '-0.025em'
  title:
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '1rem'
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: '-0.01em'
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '0.875rem'
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '0.75rem'
    fontWeight: 500
    lineHeight: 1.33
  mono-label:
    fontFamily: "JetBrains Mono, ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace"
    fontSize: '0.75rem'
    fontWeight: 500
    lineHeight: 1.33
  mono-price:
    fontFamily: "JetBrains Mono, ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace"
    fontSize: '1.375rem'
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: '-0.02em'
rounded:
  sm: '0.5rem'
  md: '0.625rem'
  lg: '0.75rem'
  xl: '0.75rem'
  2xl: '1rem'
  full: '9999px'
spacing:
  '1': '0.25rem'
  '2': '0.5rem'
  '3': '0.75rem'
  '4': '1rem'
  '6': '1.5rem'
  '8': '2rem'
components:
  button-primary:
    backgroundColor: 'hsl(var(--primary))'
    textColor: 'hsl(var(--primary-foreground))'
    rounded: '{rounded.md}'
    padding: '0 1rem'
    height: '2.25rem'
  button-secondary:
    backgroundColor: 'hsl(var(--secondary))'
    textColor: 'hsl(var(--secondary-foreground))'
    rounded: '{rounded.md}'
    padding: '0 1rem'
    height: '2.25rem'
  button-advance-blocker:
    backgroundColor: 'transparent'
    textColor: 'hsl(var(--primary))'
    rounded: '{rounded.md}'
    padding: '0 0.875rem'
    height: '2.25rem'
  button-outline:
    backgroundColor: 'hsl(var(--background))'
    textColor: 'hsl(var(--foreground))'
    rounded: '{rounded.md}'
    padding: '0 1rem'
    height: '2.25rem'
  button-destructive-soft:
    backgroundColor: 'hsl(var(--destructive) / 0.05)'
    textColor: 'hsl(var(--destructive))'
    rounded: '{rounded.md}'
    padding: '0 1rem'
    height: '2.25rem'
  badge-default:
    backgroundColor: 'hsl(var(--primary) / 0.10)'
    textColor: 'hsl(var(--primary))'
    rounded: '{rounded.md}'
    padding: '0 0.5rem'
  badge-success:
    backgroundColor: 'hsl(var(--success) / 0.10)'
    textColor: 'hsl(var(--success))'
    rounded: '{rounded.md}'
    padding: '0 0.5rem'
  input:
    backgroundColor: 'transparent'
    textColor: 'hsl(var(--foreground))'
    rounded: '{rounded.md}'
    padding: '0.25rem 0.75rem'
    height: '2.25rem'
  card:
    backgroundColor: 'hsl(var(--card))'
    textColor: 'hsl(var(--card-foreground))'
    rounded: '{rounded.lg}'
    padding: '1.5rem'
  order-card:
    backgroundColor: 'hsl(var(--card))'
    textColor: 'hsl(var(--card-foreground))'
    rounded: '{rounded.xl}'
    padding: '1rem 1rem 0.875rem'
  order-source-chip:
    backgroundColor: 'hsl(var(--muted) / 0.20)'
    textColor: 'hsl(var(--muted-foreground))'
    rounded: '{rounded.md}'
    padding: '0.125rem 0.5rem'
---

# Design System: FastFood Operations

## Overview

**Creative North Star: "The Counter Ticket Rail"**

FastFood Operations is an internal tool for a small food shop, so the design behaves like a kitchen ticket rail: warm paper order tickets clipped in a row, bold status stamps, mono timestamps, and a counter that stays legible at a glance. The chrome is calm, warm, and operational. Staff should read an order, its status, and the next action in one pass without decorative competition. The visual language is a restrained operations console, not a hospitality marketing site.

The UI leans on structure rather than ornament. Hairline borders and tonal layering separate the warm paper canvas, the white app panel, and the muted work area; orange-red appears only where it means action or attention. Both light and dark modes stay in sync with the same semantic token roles. The only persistent flavor lives in the materials: warm neutrals, a functional ember accent, and receipt-like precision in monospace details. Avoid generic blue-gray enterprise SaaS dashboards.

**Key Characteristics:**

- Warm paper and charcoal neutrals with one functional ember orange-red accent.
- Border-first elevation: hairline borders and tonal surfaces carry hierarchy; shadows are limited to floating overlays, the outer shell/auth card, and control lips.
- Inter for all UI copy; JetBrains Mono reserved for prices, order IDs, phones, timestamps, elapsed ages, quantities, and numeric counters.
- Tinted receipt-like status chips paired with solid action buttons, with the outlined `advance-blocker` variant as the single card-blocker exception.
- Viewport-bounded app shell with a narrow collapsible sidebar, fixed header, and a single scrolling content region.
- Semantic tokens only across both light and dark themes.

## Colors

A warm, low-noise palette anchored by an ember orange-red functional primary over paper-cream and charcoal neutrals, with four semantic signal colors for status. Semantic tokens are tuned so tinted chips, destructive-soft controls, and the demo banner keep WCAG AA (4.5:1) contrast on both light and dark surfaces. Frontmatter records the canonical palette roles; the exhaustive semantic token table (including muted, sidebar, foreground-pair tokens, and their dark-mode values) lives in `app/globals.css`.

### Primary

- **Ember Orange-Red** (`hsl(12 82% 39%)`): the single functional accent — filled primary CTAs, active sidebar nav rows, focused rings, the login brand mark, and primary-tinted chips and icons. In dark mode it lifts to **Ember Orange-Red Lifted** (`hsl(16 88% 62%)`) with dark ink on solid fills for contrast.
- **Signal Red** (`hsl(0 72% 43%)`; dark `hsl(0 78% 72%)`): destructive actions, error states, cancelled orders, and the `destructive` chip/button family.
- **Kitchen Green** (`hsl(145 63% 27%)`; dark `hsl(142 58% 48%)`): completed orders, paid chips, and success feedback.
- **Ticket Amber** (`hsl(32 92% 30%)`; dark `hsl(36 92% 58%)`): pending states, low-stock warnings, and warning chips.
- **Courier Blue** (`hsl(212 85% 40%)`; dark `hsl(210 85% 62%)`): preparing/in-progress states, info chips, and informational cues.

### Neutral

- **Paper Cream** (`hsl(32 22% 94%)`): the light-mode page canvas behind the app panel and auth card.
- **Surface White** (`hsl(0 0% 100%)`): the light-mode app panel, cards, popovers, sidebar, and header surfaces.
- **Toasted Sand** (`hsl(32 18% 92%)`): secondary buttons and muted tonal fills. **Sand Accent** (`hsl(32 20% 91%)`): ghost/outline hover surfaces and soft accent states.
- **Warm Taupe** (`hsl(26 9% 42%)`): muted supporting text, timestamps, labels, and placeholder ink.
- **Warm Ink** (`hsl(24 14% 12%)`): primary text on light surfaces. **Secondary Ink** (`hsl(24 12% 15%)`): text on secondary surfaces and secondary buttons.
- **Hairline** (`hsl(28 16% 80%)`): default borders on cards, panels, dividers, and the sidebar edge. **Input Boundary** (`hsl(28 16% 72%)`): form control borders and outline buttons.
- **Ember Charcoal** (`hsl(20 10% 8%)`): the dark-mode page canvas. **Charcoal Panel** (`hsl(22 9% 12%)`) and **Charcoal Popover** (`hsl(22 9% 14%)`) hold cards, the shell, and floating surfaces; **Dark Secondary Surface** (`hsl(24 8% 17%)`) handles muted fills and hovers.
- **Warm White Ink** (`hsl(34 22% 94%)`): dark-mode primary text. **Dark Muted Taupe** (`hsl(30 9% 67%)`): dark-mode supporting text. **Dark Hairline** (`hsl(24 8% 21%)`) and **Dark Input Boundary** (`hsl(24 8% 24%)`) carry dark borders.

### Chart palette

- **Ember Orange-Red** (`chart-1`) leads the series, followed by **Chart Sun** (`hsl(32 85% 52%)`), **Chart Mint** (`hsl(145 55% 38%)`), **Chart Sky** (`hsl(212 72% 48%)`), and **Chart Plum** (`hsl(280 45% 52%)`). Dark mode lifts each series toward the same hue at higher lightness.

### Named Rules

**The Restraint Rule.** `primary` is reserved for CTAs, active states, focus rings, and key highlights. It never becomes a large surface fill or body text color.

**The Tinted Chip Rule.** Every status variant (`default`, `success`, `warning`, `info`, `destructive`) is a tinted chip: `border-<token>/40 bg-<token>/10 text-<token>` (dark: `/30` border and `/8%` fill), rendered through the built-in badge variants; `secondary` and unfilled `outline` are supporting chip variants. Chips are tinted; buttons are solid except the outlined `advance-blocker` action; never inline raw palette colors.

**The Warning Wash Rule.** Notes and unpaid states stay legible in both modes. Light-mode note bars use the visible amber wash `bg-warning/[14%]` with a `border-warning/90` left rule; dark mode quiets to `dark:bg-warning/[7%]` and `dark:border-warning/70`. The `Unpaid` line is warning ink with a leading dot and **no chip background** in both modes; paid orders use a quiet muted line with a `success` check.

**The Paired Modes Rule.** Every color role is defined in both `:root` and `.dark` and consumed through semantic tokens (`background`, `foreground`, `card`, `primary`, `muted`, `border`, etc.). No raw palette utilities or hex values in components.

## Typography

**Display / Body / Label-Mono Fonts:** Inter (`--font-sans`) carries all UI copy with an operational, neutral voice. JetBrains Mono (`--font-mono`) appears only where numbers and identifiers need receipt-like precision.

### Hierarchy

- **Display** (Inter, 700, `1.875rem`, 1.2 line-height, `-0.025em` tracking): top-level page titles such as Overview. Reports scales from headline to display at `md`; directory pages (Customers, Staff, Products, Inventory) use the Headline scale for a consistent directory header.
- **Headline** (Inter, 600, `1.5rem`, 1.33 line-height, `-0.025em` tracking): page section titles, auth headings, and error headings; most dashboard cards use the compact Card Title step or a small label.
- **Card Title** (Inter, 600, `1.125rem`, 1 line-height, `-0.025em` tracking): default `CardTitle` scale for operational cards such as reports, overview panels, and alert cards, plus dialog and sheet titles.
- **Title** (Inter, 600, `1rem`, 1.25 line-height, `-0.01em` tracking): order customer names and dense ticket headings.
- **Body** (Inter, 400, `0.875rem`, 1.5 line-height): default interface copy, table cells, form text, and descriptions; `text-base` is reserved for small-screen input ergonomics before `md`.
- **Label** (Inter, 500, `0.75rem`): metadata lines, helper labels, notes, and small supporting copy; dashboard eyebrow labels may use uppercase with wide tracking.
- **Mono Label** (JetBrains Mono, 500, `0.75rem`): status chips, order IDs, timestamps, elapsed ages, phone numbers, quantities, and compact counters.
- **Mono Price** (JetBrains Mono, 600, `1.375rem`, 1.15 line-height, `-0.02em` tracking): details money summary and headline stat numbers (order cards use the 18px card scale), often paired with smaller breakdown figures.

### Named Rules

**The Receipt Mono Rule.** JetBrains Mono is reserved for prices, order IDs, phones, timestamps, elapsed ages, quantities, numeric counters, and status chips. Never set body copy, descriptions, names, notes, CTA labels, payment labels, or navigation labels in mono. Order cards keep Inter for the customer name, type/source meta, note copy, CTA, and payment line; only the total, time, age, quantities, and status chip use `font-mono`.

**The Noise Rule.** Hierarchy comes from size, weight, and color (`foreground`, `muted-foreground`, semantic status tokens), not from adding a third typeface or decorative lettering.

## Layout

The app shell is viewport-bounded and framed: the body fills `100dvh` with hidden overflow, and the outer app panel sits in a 12–16px `bg-background` frame. The operational shell grows to `max-w-[1600px]`; the delivery shell narrows to `max-w-3xl`; both are `rounded-2xl border bg-card` panels with a faint shell shadow. Only the content region inside the panel scrolls.

Inside the operational shell, a narrow sidebar (`w-56`, collapsing to `w-16` with a persisted toggle) meets the main column at a hairline `border-r`. The header is fixed at `h-14` with `border-b`; below it, the content area uses `bg-muted/30` with `p-4 sm:p-6` and an inner `max-w-6xl` wrapper. The delivery shell keeps the same header-and-scroll rhythm without the sidebar, using a max-width of `max-w-3xl`.

Breakpoints follow Tailwind defaults: `sm` 640px, `md` 768px, `lg` 1024px, `xl` 1280px, `2xl` 1536px. Base styles are mobile-first; the sidebar appears at `md`, the mobile menu trigger is hidden at `md`, and order list rows lay out side-by-side only from `xl`. Below `xl`, Customers, Staff, Products, and Inventory directory tables become compact card rows (so the visible sidebar never clips actions at 768–1024px) and long descriptions open popovers.

Content rhythm uses a 4px base scale with common steps at 4, 8, 12, 16, 24, and 32px. Page sections space with `space-y-6`–`space-y-8`; grids use `gap-4` to `gap-8`; cards pad at `p-3`–`p-6`; the standard card uses `p-6`. The orders board grid sizes cards by `minmax(min(100%, 340px), 1fr)`. Auth and password flows center a `max-w-md` card with `p-8` on the warm canvas: the login card is `rounded-2xl`, while the forgot/reset-password cards are `rounded-lg`. Reports opens with a standard `Card` summary header using mono values for total revenue, orders, and change, a shared period selector aligned in the card header, and a dashed `bg-muted/20` callout when a selected period has only one revenue day instead of drawing a lone chart dot.

### Named Rules

**The One Scroller Rule.** The shell stays fixed to the viewport; the sidebar, account menu, header, and demo banner never scroll away. Only the content region scrolls.

**The Touch Target Rule.** On coarse pointers, buttons, popover triggers, icon controls, close controls, inputs, selects, textareas, wrapping and associated radio/checkbox/switch labels, nav/menu items, tel/mailto/inline/auth links, link-rendered badges, and toast close controls get a 44px minimum target (`min-height`/`min-width: 2.75rem`) without changing desktop density, and toast close stays visible. Below `lg`, the orders board and admin order history keep search visible and collapse their filters into bottom `Filters` sheets; small-screen order details expand to a full-height, full-screen dialog with its action footer pinned.

## Elevation & Depth

Elevation is border-first and flat at rest. Hairline borders, white/card surfaces over the muted work area, and the outer frame do the structural work; cards and panels do not cast shadows. Shadows are limited to three documented families: the outer shell and login card, floating overlays (dialogs, sheets, menus, popovers, toasts), and subtle control lips on inputs, checkboxes, switches, outline buttons, and calendar controls.

**Shadow Vocabulary:**

- **Shell hairline** (`0 1px 2px rgba(0, 0, 0, 0.04)`): the outer app panel and the login card only.
- **Overlay lift** (`shadow-lg`, 200ms dialog fade/zoom): dialogs, sheets, toasts, and dropdown submenus.
- **Floating menu** (`shadow-md`): dropdown menu content and popovers.
- **Control lip** (`shadow-xs`, `shadow-sm` on the login brand mark): inputs, checkboxes, switches, outline buttons, calendar, and the login mark.

### Named Rules

**The Hairline Rule.** Borders and tonal layers create hierarchy; if a card has a shadow, it is either the outer shell, the login card, or a floating overlay. Never add shadows to ordinary cards, table containers, or order cards.

## Shapes

The shape language is softly rounded and tactile: 16px outer panels and the login card (`rounded-2xl`), 12px cards, order cards, table containers, forgot/reset-password cards, and nav rows (`rounded-lg`/`rounded-xl` — both resolve to 12px here), 10px standard buttons, inputs, badges, source/type chips, dropdowns, and segmented controls (`rounded-md`), and 8px menu items, small affordances, the order-card note, and the compact order-card action/kebab controls (`rounded-sm`). Full pills are reserved for the switch track, ingredient chips, avatars, and small status/activity dots.

Borders are consistently hairline (1px) at rest. Dashed borders mark empty states, lane placeholders, chart placeholders, intake empty/search callouts, and the order-card ticket stub tear lines (with canvas-colored edge notches). Code blocks use the muted fill with a 10px radius. Clipping follows the container: overflow-hidden on card-like table wrappers and the app shell, with careful inner scroll regions.

### Named Rules

**The Three-Radius Rule.** Keep forms within three steps: 16px for the outermost panel, 12px for cards and grouped rows, 10px for controls and chips. Smaller inner affordances step down to 8px rather than introducing new radii.

## Components

**Buttons** — quiet, evenly weighted, and unmistakably solid versus tinted, except the outlined `advance-blocker` card action. They use `rounded-md` (`0.625rem`) with `text-sm font-medium`, a 200ms color transition, and `disabled:opacity-50`. Variants: filled primary (`bg-primary text-primary-foreground`), destructive (solid red), destructive-soft (tinted error action for cancel/delete), advance-blocker (transparent fill, `border-border`, `text-primary`, hover `bg-primary/10`, 36px tall, 13px Inter semibold with a `size-3.5` pencil — reserved for order-card actions that open details to unblock the next step, never a chip-styled action), outline (`border-input bg-background` with control lip), secondary (`bg-secondary`), ghost (accent hover), link (`text-primary underline-offset-4 hover:underline`), plus sidebar account/sheet helpers. Sizes: default (`h-9 px-4 py-2`), sm (`h-8 px-3 text-xs`), lg (`h-10 px-8`), icon (`size-9`), icon-sm (`size-8`), icon-compact (`size-[1.625rem]` with `size-[0.9375rem]` icon and 8px radius for the order-card kebab), card-action (`h-9 px-3.5 gap-1.5 rounded-md text-[13px] font-semibold` with `size-3.5` icons), account (full-width left-aligned). Only one filled-primary CTA per view; the advance-blocker variant is the one allowed outlined action for card blockers, while the details dialog footer keeps the filled primary next step; never override geometry or typography through `className` except positioning inside inputs. Coarse pointers raise every button, icon button, user-menu trigger, popover trigger, dialog/sheet/toast close control, wrapping and associated radio/checkbox/switch label, nav/menu item, tel/mailto/inline/auth link, and link-rendered badge to a 44px minimum target (`min-height`/`min-width: 2.75rem`), including `icon-compact` width and `card-action` height; non-icon buttons grow vertically only, so order-card footers wrap the action row under the money block when needed; inputs, selects, and textareas share the 44px minimum height (textareas stay at least 72px), and toast close controls stay visible.

**Chips and status badges** — receipt-like stamps using JetBrains Mono (`0.75rem`, medium), `rounded-md`, compact `px-2 py-0.5`, and a 1px tinted border with 10% fill. Built-in variants map to semantic tokens: default→primary, secondary→muted, outline→foreground, destructive→signal red, success→kitchen green, warning→ticket amber, info→courier blue. Dedicated wrappers own domain mapping: `OrderStatusBadge` (pending warning, preparing info, ready primary, completed success, cancelled destructive), `PaymentStatusBadge` (paid success with method; unpaid secondary without method), `OrderSourceBadge` (secondary chip with icon), and `OrderTypeBadge` (outline chip with map-pin or shopping-bag icon). Card and dialog meta lines use the quiet `OrderSourceMeta`/`OrderTypeMeta` labels instead of chips: `text-xs` with a `size-3` icon, no border or fill; order-card meta overrides them to `font-medium`, 16px line height, `border-border`-free dot separators, and type-first emphasis, while details keeps its quiet source/type row. Order cards use the concise payment line described above instead of `PaymentStatusBadge`; the badge remains on order history and the delivery boards, while order details uses the same dot payment line in its money summary (no payment chip in details). Chips may slightly tighten their dark-mode fill to 8%. The dashboard overview's completed/cancelled links render as full-width **status-link tiles** through `Badge asChild` in a two-column grid: the same tinted variants with a `size-3` icon, a separate larger mono count, `min-h-9`, compact `px-1 py-1.5` padding stepping to `sm:px-2`, and a 44px coarse-pointer target from the shared badge rule.

**Cards** — border-first white (dark charcoal) surfaces with a hairline border, `rounded-lg` in the primitive (dashboard panels consistently use the same 12px radius via `rounded-xl`), and a 200ms color transition. The base Card pads header/content/footer at `p-6`; dashboard cards and stat tiles use `p-3`–`p-5` for tighter density. Order cards deepen their border on hover to `hover:border-input`; interactive tiles shift to the accent surface, never add lift. Headers pair a small icon at `size-4` in a semantic color with a compact title.

**Order card — the ticket stub.** The signature operational component is a counter ticket in three zones: identity header, a content-sized items/notes ledger, and a perforated stub footer. It is deliberately trimmed to what staff need at a glance; the order ID, phone number, source, full item list, Food/Delivery money breakdown, customer history, and assignee live in the details dialog.

- **Header.** Customer name in Inter `16px` semibold as a plain button that opens details (truncated with a title tooltip), with the elapsed age at top right always (`Clock` `size-3` + mono `12px` medium; once an active order has waited more than 120 minutes it reads `Overdue · {age}` with a `TriangleAlert` icon in warning ink). Under the name, one `12px` medium meta line: quiet `OrderTypeMeta` (delivery first, foreground/85) → dot → mono time (`formatTime`), all `h-4` leading-none, plus the permanent tinted status chip at the right end (lane headers keep their own stamp until the dashboard follow-up reconciles them). There is no source, phone link, or ID here.
- **Ledger body.** Cards hug their content (no snap heights): visible rows (max 3) + overflow line + clamped note size the ledger, with tight tinted rows (`bg-muted/50` rounded rows, mono `12px` quantity in a `1.7rem` gutter + `14px` Inter name truncated with title) and standard end gaps (`0.7rem` hairline→first row, `0.7rem` last line→dashed stub). A fourth+ item collapses to a left-aligned `+N more items` button at `pl-[2.6rem]` under the item names, opening details. Kitchen notes follow the items as an amber wash bar (`rounded-r-sm border-l-2 border-warning/90 bg-warning/[14%]`; `dark:border-warning/70 dark:bg-warning/[7%]`): `12px` semibold sentence-case `Note` label + `12px` copy clamped to two lines with a `Show full note`/`Show less` expander below the clamped text; expanding grows the card. No equalisation anywhere: finished/search grids keep intrinsic heights (`items-start`).
- **Perforated stub.** The footer sits `0.7rem` below the ledger, separated by a dashed `1px` border with two 12px canvas-coloured notch cutouts centred on the borderline at the card edges (discs offset −1px from the padding edge so the fill erases the border segment across the mouth; only the inner arc stroke renders). Stub insets are equal: `0.875rem` from dashed line to caption and from payment line to bottom border. Money sits left: `12px` caption (`Total`, amber `Total excl. delivery` when an active delivery has no fee, or `Total incl. {fee} delivery` when set, its fee figure in JetBrains Mono; cancelled deliveries with no fee stay plain `Total`) → `18px` mono semibold total (warning ink on the figure itself while the fee is pending, so a provisional price never reads as final) → `12px` Inter payment line (`success` dot + `Paid · method` in success ink at medium weight; warning dot + bold warning `Unpaid` with no background). Actions sit right, centred against the money block with `8px` gaps: true transitions are the solid filled primary (`size="card-action"`, arrow), blockers that open details (`Add delivery fee` / `Assign driver`) are the outlined `advance-blocker` with a pencil and no arrow, and the ghost `icon-compact` `⋯` menu (View details / Move back for in-flight orders / Cancel order) wraps under the money block when narrow/coarse pointers need room. No Food/Delivery breakdown or payment badge appears on the card.
- **List layout.** Desktop list rows (`xl+`) are dense single rows: identity (`14rem`, name + type·time meta + chip below) | inline items (unbreakable quantity+name segments, `+N more items` inline) over the amber note | a full-height vertical dashed tear (border-to-border through the row padding, bites centred on the top/bottom borderlines) | money (`10rem`, left-aligned) | age+actions in a fixed `14.25rem` right-aligned block whose constant width keeps the tear at the same x on every row. Below `xl` (and on mobile) list rows collapse to the exact stacked grid card above. This layout is approved as-is; do not reintroduce phone/ID/source/breakdown into it.

**Inputs and form controls** — `h-9` fields with `rounded-md`, a 1px input-boundary border, `px-3 py-1`, a transparent light-mode fill (`dark:bg-input/30` in dark mode), `shadow-xs`, `text-base` on small screens stepping down to `text-sm` at `md`, and visible `focus-visible` treatments: border shifts to ring color plus a 3px `ring-ring/50` halo. Invalid fields switch to destructive border and ring; disabled controls drop to 50% opacity. Checkboxes are 16px with a 4px radius and primary fill when checked; switches use a pill track; labels and helper text stay `text-sm`/`text-xs` in muted ink. Selects reuse the same height, border, and focus grammar; textareas share the border and focus grammar with a 72px minimum height. Coarse pointers step inputs/selects to the 44px touch height.

**Dialogs, sheets, and menus** — floating surfaces carry the only real shadows. Dialogs center on `bg-background` with `rounded-lg border p-6 shadow-lg` and `max-w-lg` (screen-capped at `calc(100% - 2rem)`), animating fade plus 95%→100% zoom in 200ms over a `bg-black/50` overlay. Sheets slide from a side at `w-3/4 sm:max-w-sm` with `p-6 shadow-lg`; bottom `Filters` sheets use `inset-x-0 bottom-0` with `border-t`, and the mobile navigation sheet is `w-64 bg-card p-4`. Small-screen order details switch from the centered dialog to a borderless full-height (`h-dvh`) full-screen surface with compact mobile padding and a pinned action footer. Order details is a `sm:max-w-2xl` counter ticket: a ruled header (title + status stamp; quiet mono `#ID · date/time · age` and source/type meta) above a non-interactive four-slot kitchen status stepper (`Pending → Preparing → Ready → Completed`, sharing `OrderStatusBadge` labels and tones, `aria-current="step"` on the current node; a `cancelled` order replaces the stopping slot with a destructive `Cancelled` node and renders no later slots). Below it, a two-column body (`sm+`, single column on mobile with DOM order matching visual order) pairs an open **Ledger** — divided item rows, kitchen notes in an amber wash under the items, a dashed tear, Food/Delivery/Total math with the warning-ink provisional total while the fee is pending, and a non-chip dot payment line (`Unpaid` warning / `Paid · method` success) — with a muted **Handoff** rail carrying the destination (`Delivery to` or `Contact`), explicitly labeled address directions, delivery instructions, phone, and assignees, plus stacked delivery fee/driver setup with one dirty-aware Save, a shared Saved status, sequential fee-then-driver saving with driver-only retry after partial failure, and fee-removal confirmation. A full-width chronological Activity band (compact colored-dot rows, actor + mono time, no truncation) follows. The pinned footer puts the ghost overflow menu (Cancel order on every breakpoint) and direct outline `Cash` / `Transfer` payment buttons (or `Mark unpaid`) on the left, and a clickable blocker reason that focuses its missing field plus the single filled primary next step (arrow icon) on the right. Dropdowns and popovers use `rounded-md border bg-popover shadow-md` with fade/zoom and an 8px (`0.5rem`) direction-aware slide; dropdown submenus use the overlay `shadow-lg`. Dialog headers are `text-lg font-semibold` titles with muted `text-sm` descriptions; footers stack in reverse below `sm`.

**Navigation and app chrome** — the sidebar leads with a 36px `rounded-xl bg-primary` brand mark holding a `text-primary-foreground` utensil icon, then the brand name and muted subtitle. Navigation rows are `min-h-9 rounded-lg px-4 py-2 text-sm font-medium`; the active row is `bg-primary/10 text-primary`, inactive rows are muted with an accent hover. The desktop rail animates width between `w-56` and `w-16` in 200ms ease-out and shows right-side tooltips when collapsed. The header shows a breadcrumb (`Dashboard / Section`) with an explicit back ghost button on nested routes; below `md`, a fixed outline icon trigger opens the navigation sheet and the user menu moves into the header. Shell chrome uses `bg-card`, `border-b`/`border-r`, and full-height fixed positioning.

**Tables, lists, and feedback** — table containers are `rounded-xl border bg-card overflow-hidden`; headers are `h-10 px-2 text-left font-medium text-muted-foreground`; rows are divided by hairlines and hover on `bg-muted/50`. Empty states center a muted icon, message, and CTA inside a `rounded-xl border border-dashed bg-card/50` block. Loading states use `bg-muted animate-pulse rounded-md` skeleton blocks inside `loading.tsx` routes and balanced stat grids. Errors toast with `toast({ variant: 'destructive' })`, and visible status changes use `aria-live`. Keyboard focus is a 2px outline for general elements and a stronger 3px outline for buttons, links, and inputs; focus never overrides an element's own corner radius.

## Do's and Don'ts

### Do:

- **Do** use semantic tokens (`primary`, `card`, `muted`, `border`, `success`, `warning`, `info`, `destructive`) for every color, in both light and dark mode.
- **Do** keep orange-red `primary` for CTAs, active navigation, focus rings, and key highlights; keep one filled-primary CTA per view.
- **Do** render status through the dedicated tinted chip variants (`border-<token>/40 bg-<token>/10 text-<token>`, `rounded-md`); use solid fills for action buttons, with the outlined `advance-blocker` card action as the exception.
- **Do** reserve JetBrains Mono for prices, order IDs, phones, timestamps, elapsed ages, quantities, counters, and chips.
- **Do** keep order-card customer names, type/time meta, note copy, CTA labels, and payment labels in Inter; use explicit `font-mono` only for the total (and the fee figure inside its caption), time, elapsed age, quantities, and status chip so the two-font split survives future edits.
- **Do** keep the ticket-stub order card trimmed: ID, phone, source, full items, food/delivery breakdown, and assignee belong in details; ledger hugs its content with tight tinted rows and equal end gaps, long notes expand past their clamped height, the stub footer carries total + payment + next action with equal 14px insets, and stale ages read “Overdue · …” in warning ink after 120 minutes.
- **Do** carry structure with hairline borders and tonal layers (`bg-card` over `bg-muted/30`); reserve shadows for overlays, inputs, and the outer shell/auth card.
- **Do** use the three-radius ladder: 16px outer panels, 12px cards and grouped rows, 10px controls and chips, stepping to 8px inside.
- **Do** keep the shell viewport-bounded with a fixed sidebar, fixed header, and one scrolling content region; verify layouts below `md` as well as desktop.
- **Do** use lucide-react icons only, typically at `size-4` (chips and order-card/details meta labels use `size-3`, spinners `size-3`, `size-3.5`, or `size-4`, and full-page auth spinners `h-8 w-8`), and route every visible string through next-intl.

### Don't:

- **Don't** use raw palette utilities, hex values, or inline color classes instead of semantic token roles.
- **Don't** add drop shadows to ordinary cards, order cards, tables, or stat tiles.
- **Don't** use emoji in interface chrome or set body copy, descriptions, or navigation labels in monospace.
- **Don't** introduce a third typeface, extra accent hue, or large primary surface fills.
- **Don't** place inline geometry or typography overrides on buttons via `className`; pick a `variant` and `size`.
- **Don't** allow nested interactive elements (for example a button inside a link); compose with `asChild` slots.
- **Don't** use `history.back()` for nested-route navigation; render an explicit parent link in the header.
- **Don't** make chips look like buttons or buttons look like chips; tinted status chips stay distinct from action buttons, and only the `advance-blocker` variant uses a transparent primary outline (pencil, no arrow); transitions stay solid with an arrow.
- **Don't** put payment status back into a tinted chip on the order card, give Unpaid a chip background, or add a phone link, order ID, Food/Delivery breakdown, or `PaymentStatusBadge` to cards; those belong in details as the dot payment line, never as a details chip.
