---
name: FastFood Operations
description: A calm, warm, border-first operations console organized as open counter tickets — a receipt ledger beside a handoff rail, with one ember accent.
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
  dialog-title:
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '1.125rem'
    fontWeight: 600
    lineHeight: 1.25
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
  2xs:
    fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: '0.625rem'
    fontWeight: 500
    lineHeight: 1.4
  mono-label:
    fontFamily: "JetBrains Mono, ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace"
    fontSize: '0.75rem'
    fontWeight: 500
    lineHeight: 1.33
  mono-price:
    fontFamily: "JetBrains Mono, ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace"
    fontSize: '1.25rem'
    fontWeight: 700
    lineHeight: 1
    letterSpacing: '-0.025em'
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
    rounded: '{rounded.sm}'
    padding: '0 1rem'
    height: '2.25rem'
  button-secondary:
    backgroundColor: 'hsl(var(--secondary))'
    textColor: 'hsl(var(--secondary-foreground))'
    rounded: '{rounded.sm}'
    padding: '0 1rem'
    height: '2.25rem'
  button-outline:
    backgroundColor: 'hsl(var(--background))'
    textColor: 'hsl(var(--foreground))'
    rounded: '{rounded.sm}'
    padding: '0 1rem'
    height: '2.25rem'
  button-advance-blocker:
    backgroundColor: 'transparent'
    textColor: 'hsl(var(--primary))'
    rounded: '{rounded.sm}'
    padding: '0 0.875rem'
    height: '2.25rem'
  button-destructive-soft:
    backgroundColor: 'hsl(var(--destructive) / 0.05)'
    textColor: 'hsl(var(--destructive))'
    rounded: '{rounded.sm}'
    padding: '0 1rem'
    height: '2.25rem'
  badge-default:
    backgroundColor: 'hsl(var(--primary) / 0.10)'
    textColor: 'hsl(var(--primary))'
    rounded: '{rounded.sm}'
    padding: '0 0.5rem'
    height: '1.5rem'
  badge-success:
    backgroundColor: 'hsl(var(--success) / 0.10)'
    textColor: 'hsl(var(--success))'
    rounded: '{rounded.sm}'
    padding: '0 0.5rem'
    height: '1.5rem'
  input:
    backgroundColor: 'transparent'
    textColor: 'hsl(var(--foreground))'
    rounded: '{rounded.md}'
    padding: '0.25rem 0.75rem'
    height: '2.25rem'
  card:
    backgroundColor: 'hsl(var(--card))'
    textColor: 'hsl(var(--card-foreground))'
    rounded: '{rounded.md}'
    padding: '1.5rem'
  order-card:
    backgroundColor: 'hsl(var(--card))'
    textColor: 'hsl(var(--card-foreground))'
    rounded: '{rounded.xl}'
    padding: '1rem 1rem 0.875rem'
---

# Design System: FastFood Operations

## Overview

**Creative North Star: "The Open Counter Ticket"**

FastFood Operations is an internal tool for a small food shop, so the design behaves like an open counter ticket pinned beside its handoff notes: a receipt-style ledger on the left (what was ordered, what it costs, what the kitchen must know) and a quiet handoff rail on the right (where it goes, who takes it, what is still missing, how it moved). Staff read the order, its status, and the next action in one pass. The chrome is calm, warm, and operational — never a hospitality marketing site and never generic blue-gray enterprise SaaS.

Structure carries hierarchy, not ornament: hairline borders and tonal layers separate the warm paper canvas, the white app panel, the ledger, and the muted handoff rail; ember orange-red appears only where it means action or attention. The only persistent flavor lives in the materials — warm neutrals, one functional ember accent, and receipt-like precision in monospace for numbers and identifiers. Both light and dark modes stay in sync through the same semantic token roles.

Order details is the pilot surface for this direction: a wide (`sm:max-w-2xl`) `bg-card` ticket with an inline kitchen status stepper, an open ledger (uppercase `ITEMS` heading with mono unit count, clean item rows, amber kitchen-note wash, dashed tear, Food/Delivery/Total math, dot payment line) beside a muted handoff rail (destination/contact, phone link, assignees, stacked delivery setup), a full-width activity band below the two-column body, and a pinned action footer. Its compact type scale uses the `2xs` token (`0.625rem`) alongside `text-xs`, with normalized Tailwind radii and spacing. Order board cards and intake still use the previous ticket-stub styling pending migration to this language; treat their existing anatomy as legacy, not as a constraint on new work.

**Key Characteristics:**

- Warm paper and charcoal neutrals with one functional ember orange-red accent.
- Border-first elevation: hairline borders and tonal surfaces carry hierarchy; shadows are limited to floating overlays, the outer shell/auth card, and control lips.
- Inter for all UI copy; JetBrains Mono reserved for prices, order IDs, phones, timestamps, elapsed ages, quantities, numeric counters, and status chips.
- Tinted receipt-like status chips paired with solid action buttons; payment state inside order details is a quiet dot line under the total, never a chip.
- Compact normalized scale: `2xs` (10px) for receipt metadata, labels, stepper, badges, and secondary text; `text-xs` (12px) for ledger rows and detail copy; `text-lg` title; `text-xl` bold ledger total.
- Normalized radii: dialogs 12px, cards 10px, buttons/badges/details controls 8px; ticket-style dialogs opt out of entrance motion.
- Viewport-bounded app shell with a narrow collapsible sidebar, fixed header, and a single scrolling content region.
- Semantic tokens only across both light and dark themes.

## Colors

A warm, low-noise palette anchored by an ember orange-red functional primary over paper-cream and charcoal neutrals, with four semantic signal colors for status. Semantic tokens are tuned so tinted chips, destructive-soft controls, and the demo banner keep WCAG AA (4.5:1) contrast on both light and dark surfaces. Frontmatter records the canonical palette roles; the exhaustive semantic token table (including muted, sidebar, foreground-pair tokens, and their dark-mode values) lives in `app/globals.css`.

### Primary

- **Ember Orange-Red** (`hsl(12 82% 39%)`): the single functional accent — filled primary CTAs, active sidebar nav rows, focused rings, the login brand mark, and primary-tinted chips and icons. In dark mode it lifts to **Ember Orange-Red Lifted** (`hsl(16 88% 62%)`) with dark ink on solid fills for contrast.
- **Signal Red** (`hsl(0 72% 43%)`; dark `hsl(0 78% 72%)`): destructive actions, error states, cancelled orders, and the `destructive` chip/button family.
- **Kitchen Green** (`hsl(145 63% 27%)`; dark `hsl(142 58% 48%)`): completed orders, paid payment lines, and success feedback.
- **Ticket Amber** (`hsl(32 92% 30%)`; dark `hsl(36 92% 58%)`): pending states, low-stock warnings, the kitchen-note wash, and warning ink.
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

**The Restraint Rule.** `primary` is reserved for CTAs, active states, focus rings, dirty-field borders, and key highlights. It never becomes a large surface fill or body text color.

**The Tinted Chip Rule.** Status chips (`default`, `success`, `warning`, `info`, `destructive`) are tinted stamps: `border-<token>/40 bg-<token>/10 text-<token>` (dark: `/30` border and `/8%` fill), rendered through the built-in badge variants; `secondary` and unfilled `outline` are supporting chip variants. Chips are tinted; buttons are solid except the outlined `advance-blocker` action; never inline raw palette colors.

**The Note Wash Rule.** Kitchen notes on ledger surfaces use a soft full-border amber wash in both modes: `border-warning/30 bg-warning/10` on a `rounded-sm` surface with `px-3 py-2` compact padding, a `text-2xs` semibold `Kitchen notes` label in warning ink, and `text-xs leading-snug` Inter copy. Notes stay legible in both modes and never render as a bare left-bar strip without a label.

**The Dot Payment Rule.** Inside order details, payment state is a quiet line under the total — never a chip: unpaid is warning ink with a leading dot and no background; paid is success ink with a leading dot and the method (`Paid · Cash` / `Paid · Transfer`). `PaymentStatusBadge` remains only on order history and the delivery board.

**The Paired Modes Rule.** Every color role is defined in both `:root` and `.dark` and consumed through semantic tokens (`background`, `foreground`, `card`, `primary`, `muted`, `border`, etc.). No raw palette utilities or hex values in components.

## Typography

**Display / Body / Label-Mono Fonts:** Inter (`--font-sans`) carries all UI copy with an operational, neutral voice. JetBrains Mono (`--font-mono`) appears only where numbers and identifiers need receipt-like precision.

### Hierarchy

- **Display** (Inter, 700, `1.875rem` (`text-3xl`), 1.2 line-height, `-0.025em` tracking): top-level page titles such as Overview. Reports scales from headline to display at `md`; directory pages (Customers, Staff, Products, Inventory) use the Headline scale for a consistent directory header.
- **Headline** (Inter, 600, `1.5rem` (`text-2xl`), 1.33 line-height, `-0.025em` tracking): page section titles, auth headings, and error headings.
- **Dialog Title** (Inter, 600, `1.125rem` (`text-lg`)): order-details customer name (and ticket-style dialog titles) use `leading-tight tracking-tight`; the shared `DialogTitle` primitive defaults to `leading-none`.
- **Card Title** (Inter, 600, `1.125rem` (`text-lg`), `leading-none`, `-0.025em` tracking): default `CardTitle` scale for operational cards.
- **Title** (Inter, 600, `1rem` (`text-base`), `leading-tight`, `-0.01em` tracking): dense ticket headings inside panels.
- **Body** (Inter, 400, `0.875rem` (`text-sm`), 1.5 line-height): default interface copy, table cells, form text, and descriptions; `text-base` is reserved for small-screen input ergonomics before `md`.
- **Label** (Inter, 500, `0.75rem` (`text-xs`), 1.33 line-height): metadata lines, helper labels, and small supporting copy. Ticket section eyebrows use `text-2xs` semibold uppercase `tracking-wider` in muted ink.
- **Micro** (**2xs**, Inter 500–600, `0.625rem` `/ 10px`, `0.875rem` line-height): compact receipt text — stepper labels, metadata line, status chips, unit counts, phone/assignee/directions text, field labels, required tags, saved/error/hint/status copy, kitchen-note label, blocker text, payment prefix, activity rows and times, and menu items are normalized to `text-xs` for controls.
- **Mono Label** (JetBrains Mono, 500, `0.75rem` (`text-xs`)): status chips, order IDs, timestamps, elapsed ages, phone numbers, quantities, and compact counters at `text-2xs` for receipt surfaces.
- **Mono Price** (JetBrains Mono, 700, `1.25rem` (`text-xl`), `leading-none`, `tracking-tight`): the order-details ledger total. The intake summary bar uses `text-xl` 600; headline stat numbers (reports, overview) use the larger `text-2xl` mono scale.

### Named Rules

**The Receipt Mono Rule.** JetBrains Mono is reserved for prices, order IDs, phones, timestamps, elapsed ages, quantities, numeric counters, and status chips. Never set body copy, descriptions, names, notes, CTA labels, payment labels, or navigation labels in mono.

**The Noise Rule.** Hierarchy comes from size, weight, and color (`foreground`, `muted-foreground`, semantic status tokens), not from adding a third typeface or decorative lettering.

## Layout

The app shell is viewport-bounded and framed: the body fills `100dvh` with hidden overflow, and the outer app panel sits in a 12–16px `bg-background` frame. The operational shell grows to `max-w-[1600px]`; the delivery shell narrows to `max-w-3xl`; both are `rounded-2xl border bg-card` panels with a faint shell shadow. Only the content region inside the panel scrolls.

Inside the operational shell, a narrow sidebar (`w-56`, collapsing to `w-16` with a persisted toggle) meets the main column at a hairline `border-r`. The header is fixed at `h-14` with `border-b`; below it, the content area uses `bg-muted/30` with `p-4 sm:p-6` and an inner `max-w-6xl` wrapper. The delivery shell keeps the same header-and-scroll rhythm without the sidebar, using a max-width of `max-w-3xl`.

Breakpoints follow Tailwind defaults: `sm` 640px, `md` 768px, `lg` 1024px, `xl` 1280px, `2xl` 1536px. Base styles are mobile-first; the sidebar appears at `md`, the mobile menu trigger is hidden at `md`, and order list rows lay out side-by-side only from `xl`. Below `xl`, Customers, Staff, Products, and Inventory directory tables become compact card rows (so the visible sidebar never clips actions at 768–1024px) and long descriptions open popovers.

Content rhythm uses a 4px base scale with common steps at 4, 8, 12, 16, 24, and 32px. Page sections space with `space-y-6`–`space-y-8`; grids use `gap-4` to `gap-8`; cards pad at `p-3`–`p-6`; the standard card uses `p-6`.

### Named Rules

**The One Scroller Rule.** The shell stays fixed to the viewport; the sidebar, account menu, header, and demo banner never scroll away. Only the content region scrolls. Dialogs keep the same discipline: header and action footer stay pinned while only the dialog body scrolls.

**The Touch Target Rule.** On coarse pointers, buttons, popover triggers, icon controls, close controls, inputs, selects, textareas, wrapping and associated radio/checkbox/switch labels, nav/menu items, tel/mailto/inline/auth links, link-rendered badges, inline-link buttons (`data-slot="inline-link"`), and toast close controls get a 44px minimum target (`min-height`/`min-width: 2.75rem`) without changing desktop density, and toast close stays visible. Below `lg`, the orders board and admin order history keep search visible and collapse their filters into bottom `Filters` sheets; small-screen order details expand to a full-height, full-screen dialog with its action footer pinned.

## Elevation & Depth

Elevation is border-first and flat at rest. Hairline borders, white/card surfaces over the muted work area, and the outer frame do the structural work; cards and panels do not cast shadows. Shadows are limited to three documented families: the outer shell and login card, floating overlays (dialogs, sheets, menus, popovers, toasts), and subtle control lips on inputs, checkboxes, switches, outline buttons, and calendar controls.

**Shadow Vocabulary:**

- **Shell hairline** (`0 1px 2px rgba(0, 0, 0, 0.04)`): the outer app panel and the login card only.
- **Overlay lift** (`shadow-lg`): dialogs, sheets, toasts, and dropdown submenus.
- **Floating menu** (`shadow-md`): dropdown menu content and popovers.
- **Control lip** (`shadow-xs`, `shadow-sm` on the login brand mark): inputs, checkboxes, switches, outline buttons, calendar, and the login mark.

### Named Rules

**The Hairline Rule.** Borders and tonal layers create hierarchy; if a card has a shadow, it is either the outer shell, the login card, or a floating overlay. Never add shadows to ordinary cards, table containers, or order cards.

## Shapes

The shape language is softly rounded and tactile: 16px outer panels and the login card (`rounded-2xl`), 12px dialogs, order cards, table containers, forgot/reset-password cards, and nav rows (`rounded-lg`/`rounded-xl` — both resolve to 12px here), 10px cards, menus, standard inputs, dropdowns, and segmented controls (`rounded-md`), and 8px buttons, badges, chips, compact details fields, notes, and small affordances (`rounded-sm`). Full pills are reserved for the switch track, ingredient chips, avatars, and small status/activity dots.

Borders are consistently hairline (1px) at rest. Dashed borders mark empty states, lane placeholders, chart placeholders, intake empty/search callouts, the order-card ticket stub tear lines, and the ledger tear above order totals. Code blocks use the muted fill with a 10px radius. Clipping follows the container: overflow-hidden on card-like table wrappers and the app shell, with careful inner scroll regions.

### Named Rules

**The Radius Ladder Rule.** Keep radii in four normalized steps: 16px for outer panels/auth (`rounded-2xl`), 12px for dialogs, dashboard panels, and order cards (`rounded-lg`/`rounded-xl`), 10px for cards/menus/standard inputs (`rounded-md`), and 8px for buttons, badges, chips, compact order-details fields, notes, and menu items (`rounded-sm`).

## Components

**Buttons** — quiet, evenly weighted, and unmistakably solid versus tinted, except the outlined `advance-blocker` card action. Base buttons use `rounded-sm` (`0.5rem`), `text-sm font-medium`, a 200ms color transition, and `disabled:opacity-50`. Variants: filled primary (`bg-primary text-primary-foreground`), destructive (solid red), destructive-soft (tinted error action for cancel/delete), advance-blocker (transparent fill, `border-border`, `text-primary`, hover `bg-primary/10`, 36px tall, 13px Inter semibold with a `size-3.5` pencil — reserved for order-card actions that open details to unblock the next step, never a chip-styled action), outline (`border-input bg-background` with control lip), secondary (`bg-secondary`), ghost (accent hover), link (`text-primary underline-offset-4 hover:underline`), plus sidebar account/sheet helpers. Sizes: default (`h-9 px-4 py-2`), sm (`h-8 rounded-sm px-3 text-xs`), lg (`h-10 px-8`), icon (`size-9`), icon-sm (`size-8`), icon-compact (`size-[1.625rem]` with `size-[0.9375rem]` icon and 8px radius for the order-card kebab), card-action (`h-9 gap-1.5 rounded-sm px-3.5 text-[13px] font-semibold` with `size-3.5` icons), account (full-width left-aligned). Only one filled-primary CTA per view; the advance-blocker variant is the one allowed outlined action for card blockers, while the details dialog footer keeps the filled primary next step. Approved order-details overrides: footer payment/outline buttons use `bg-card px-2.5 text-2xs`; the primary next step uses `size="sm"`, `gap-1.5 px-3.5 text-2xs font-semibold`, `[&_svg]:size-3.5`; the blocker is a `text-2xs` inline button with a warning icon. Coarse pointers raise every button, icon button, user-menu trigger, popover trigger, dialog/sheet/toast close control, wrapping and associated radio/checkbox/switch label, nav/menu item, tel/mailto/inline/auth link, link-rendered badge, inline-link button, and toast close control to a 44px minimum target (`min-height`/`min-width: 2.75rem`), including `icon-compact` width and `card-action` height; non-icon buttons grow vertically only, so order-card footers wrap the action row under the money block when needed; inputs, selects, and textareas share the 44px minimum height (textareas stay at least 72px), and toast close controls stay visible.

**Chips and status badges** — receipt-like stamps using JetBrains Mono `text-2xs` (`0.625rem`, medium), `rounded-sm` (8px), fixed `h-6` (24px), `px-2 py-0.5`, and a 1px tinted border with 10% fill. Built-in variants map to semantic tokens: default→primary, secondary→muted, outline→foreground, destructive→signal red, success→kitchen green, warning→ticket amber, info→courier blue. Dedicated wrappers own domain mapping: `OrderStatusBadge` (pending warning, preparing info, ready primary, completed success, cancelled destructive), `PaymentStatusBadge` (paid success with method; unpaid secondary without method — history and delivery boards only), `OrderSourceBadge` (secondary chip with icon), and `OrderTypeBadge` (outline chip with map-pin or shopping-bag icon). Card meta lines use the quiet `OrderSourceMeta`/`OrderTypeMeta` labels instead of chips: `text-xs` with a `size-3` icon, no border or fill; order details keeps `OrderSourceMeta` for source (`text-2xs`) and renders its type label inline with a `Truck`/`ShoppingBag` icon, no border or fill. Chips may slightly tighten their dark-mode fill to 8%. The dashboard overview's completed/cancelled links render as full-width **status-link tiles** through `Badge asChild` in a two-column grid: the same tinted variants with a `size-3` icon, a separate larger mono count, `min-h-9`, compact `px-1 py-1.5` padding stepping to `sm:px-2`, and a 44px coarse-pointer target from the shared badge rule.

**Kitchen status stepper** — the order-details orientation rail: a non-interactive inline `<ol>` of `size-4` filled check nodes (done, `bg-foreground/70`, check `size-2.5` with stroke 2.4), a solid tone dot with `ring-2` wash (current, `aria-current="step"`), hollow `size-4` nodes with `border-2` (upcoming), and hairline connectors between adjacent visible slots (`mx-1 sm:mx-2 min-w-2.5`; connectors leaving a done slot use `foreground/40`, the rest use `border`). Labels and tones come from `ORDER_STATUS_PRESENTATION`; a cancelled order replaces the stopping slot with a destructive `Cancelled` node derived from the latest kitchen status in its history and renders no later slots. Labels stay Inter `text-2xs` (semibold when current/cancelled, `foreground/80` when done, muted otherwise) and truncate rather than wrap at small widths; nodes distribute flex-auto with the last node pinned to the end.

**Cards** — border-first white (dark charcoal) surfaces with a hairline border, `rounded-md` (10px) on the base Card primitive, and a 200ms color transition. Surfaces that explicitly opt into `rounded-xl` (12px) keep that value and typically use `p-3`–`p-5` for tighter density; base Cards pad at `p-6`. Order cards deepen their border on hover to `hover:border-input`; interactive tiles shift to the accent surface, never add lift. Headers pair a small icon at `size-4` in a semantic color with a compact title.

**Order card — legacy ticket stub (pending migration).** Order cards keep the ticket-stub anatomy built before this direction (identity header, content-sized items/notes ledger, perforated stub footer) until they are migrated to the open-ticket language. Do not treat legacy card anatomy as a constraint on new surfaces; when migrating cards, preserve their trimmed information contract (ID, phone, source, full items, money breakdown, and assignee live in details) unless the new comp says otherwise.

**Inputs and form controls** — standard `h-9` fields with `rounded-md`, a 1px input-boundary border, `px-3 py-1`, a transparent light-mode fill (`dark:bg-input/30` in dark mode), `shadow-xs`, `text-base` on small screens stepping down to `text-sm` at `md`, and visible `focus-visible` treatments: border shifts to ring color plus a 3px `ring-ring/50` halo. Invalid fields switch to destructive border and ring; disabled controls drop to 50% opacity. Checkboxes are 16px with a 4px radius and primary fill when checked; switches use a pill track; labels and helper text stay `text-sm`/`text-xs` in muted ink. Selects reuse the same height, border, and focus grammar; textareas share the border and focus grammar with a 72px minimum height. Coarse pointers step inputs/selects to the 44px touch height. Money fields use mono text without hardcoded currency symbols (amounts always render through `formatMoney`). Per the approved order-details draft, delivery setup fields are a documented compact override: `h-8` (32px), `rounded-sm` (8px), `bg-card` surface in both modes (`dark:bg-card`), `text-xs` (fee field mono `text-xs md:text-xs`), `px-2.5`, with a `border-primary` dirty outline while unsaved and the same focus grammar; labels, required tags, errors, saved/unsaved helpers, and attention hints use `text-2xs`.

**Order details dialog** — the pilot surface for this direction. A `bg-card` `sm:max-w-2xl` centered dialog (full-screen below `sm`) with a compact ruled header (`px-4 pt-3.5 pb-2.5 sm:px-5 sm:pt-4 sm:pb-3`; the title row reserves right space with `pr-8` for the close control while meta and stepper span the full width): Dialog Title (`text-lg`) customer name + tinted status chip, a quiet `text-2xs` meta line (mono `#ID` in `foreground/80`, clock + mono timestamp, mono elapsed age, inline `Truck`/`ShoppingBag` type and `OrderSourceMeta` with `text-2xs`), then the inline kitchen status stepper. Below, one scrolling body holds a two-column grid (`sm+`): the open **Ledger** (`px-4 pt-3 pb-3.5 sm:px-5 sm:pt-4 sm:pb-4`; uppercase `ITEMS` heading with a mono semibold `text-2xs` unit count, clean `text-xs` item rows with a `w-7` quantity gutter and no row dividers, kitchen notes in the amber note wash, dashed tear `mt-3 pt-2.5`, compact `text-xs` Food/Delivery/Total math with a `text-xl leading-none font-bold tracking-tight` total and warning-ink provisional totals while the delivery fee is pending, clickable `fee pending` in manage mode, and the `text-xs` dot payment line) beside the muted **Handoff rail** (`bg-muted/35` with a hairline left edge, `gap-3.5`, `px-4 pt-3 pb-3.5 sm:px-4 sm:pt-3.5 sm:pb-4`): destination/contact section with `text-xs` medium-weight address, sr-only address-directions label with `text-2xs` directions copy, visible-labeled delivery instructions (`text-2xs`), icon phone link (`font-mono text-2xs text-primary`), and inline `text-2xs` `Taken by` assignee; stacked delivery fee/driver setup with compact `text-2xs` labels, required-for-next-step (fee) / required-to-complete (driver) tags, one dirty-aware Save (fee first, then driver, driver-only retry after partial failure; outline button `bg-card px-2.5 text-2xs`), an `text-2xs` unsaved-changes helper, a Saved status beside the section heading, early `text-2xs` attention hints, and fee-removal confirmation. A full-width **Activity band** below the grid (`px-4 pt-3 pb-3.5 sm:px-5`, `border-t`) carries the full chronological list (uppercase `text-2xs` label, compact `text-2xs` colored-dot rows: Inter status/payment label, actor, mono time-of-day — no chips, no truncation). On mobile the setup section surfaces first within the rail. The pinned footer (`px-3.5 py-2.5 sm:pr-4 sm:pl-5`) puts the muted ghost overflow menu (`min-w-44`, no motion) with **Move back** (`Undo` `size-3.5`) for preparing/ready and **Cancel order** (destructive text, destructive-tint hover/focus only) on the left, plus direct outline `bg-card px-2.5 text-2xs` Cash/Transfer payment buttons (or Mark unpaid) and the `Mark paid:` prefix (`text-2xs`); the right side carries a clickable `text-2xs` warning blocker reason with an alert-triangle icon that focuses its missing field plus the single filled `size="sm"` primary next step (`gap-1.5 px-3.5 text-2xs font-semibold`, arrow icon `size-3.5`). Mobile footer rows expand full-width with the primary flexing. Motion: the order-details dialog content, overlay, and kebab menu pass `disableMotion` so their entrance/exit animation utilities are omitted, and kebab menu items use `transition-none`. Dialogs, sheets, and menus carry the only real shadows: default dialogs center on `bg-background` with `rounded-lg border p-6 shadow-lg` and `max-w-lg`, animating fade plus 95%→100% zoom in 200ms over a `bg-black/50` overlay; order details overrides to `bg-card`, `max-w-2xl`, and no motion. Sheets slide from a side at `w-3/4 sm:max-w-sm` with `p-6 shadow-lg`; bottom `Filters` sheets use `inset-x-0 bottom-0` with `border-t`, and the mobile navigation sheet is `w-64 bg-card p-4`. Dropdowns and popovers use `rounded-md border bg-popover shadow-md` with fade/zoom and an 8px (`0.5rem`) direction-aware slide; the order-details kebab menu opts out of motion (`min-w-44`); dropdown submenus use the overlay `shadow-lg`. Dialog headers are `text-lg font-semibold` titles with muted `text-sm` descriptions; footers stack in reverse below `sm`.

**Navigation and app chrome** — the sidebar leads with a 36px `rounded-xl bg-primary` brand mark holding a `text-primary-foreground` utensil icon, then the brand name and muted subtitle. Navigation rows are `min-h-9 rounded-lg px-4 py-2 text-sm font-medium`; the active row is `bg-primary/10 text-primary`, inactive rows are muted with an accent hover. The desktop rail animates width between `w-56` and `w-16` in 200ms ease-out and shows right-side tooltips when collapsed. The header shows a breadcrumb (`Dashboard / Section`) with an explicit back ghost button on nested routes; below `md`, a fixed outline icon trigger opens the navigation sheet and the user menu moves into the header. Shell chrome uses `bg-card`, `border-b`/`border-r`, and full-height fixed positions.

**Tables, lists, and feedback** — table containers are `rounded-xl border bg-card overflow-hidden`; headers are `h-10 px-2 text-left font-medium text-muted-foreground`; rows are divided by hairlines and hover on `bg-muted/50`. Empty states center a muted icon, message, and CTA inside a `rounded-xl border border-dashed bg-card/50` block. Loading states use `bg-muted animate-pulse rounded-md` skeleton blocks inside `loading.tsx` routes and balanced stat grids. Errors toast with `toast({ variant: 'destructive' })`, and visible status changes use `aria-live`. Keyboard focus is a 2px outline for general elements and a stronger 3px outline for buttons, links, and inputs; focus never overrides an element's own corner radius.

## Do's and Don'ts

### Do:

- **Do** use semantic tokens (`primary`, `card`, `muted`, `border`, `success`, `warning`, `info`, `destructive`) for every color, in both light and dark mode.
- **Do** keep orange-red `primary` for CTAs, active navigation, focus rings, dirty-field borders, and key highlights; keep one filled-primary CTA per view.
- **Do** render status through the dedicated tinted chip variants (`border-<token>/40 bg-<token>/10 text-<token>`, `rounded-sm`); use solid fills for action buttons, with the outlined `advance-blocker` card action as the exception.
- **Do** use normalized Tailwind classes from the token scale — including the `--text-2xs` theme token (`text-2xs`) for compact receipt text — rather than arbitrary `px`/`rem` sizes (documented primitive tokens such as `card-action` `text-[13px]` and `icon-compact` sizes are the exception).
- **Do** reserve JetBrains Mono for prices, order IDs, phones, timestamps, elapsed ages, quantities, counters, and chips.
- **Do** keep customer names, type/source meta, note copy, CTA labels, and payment labels in Inter; use explicit `font-mono` only for totals, times, ages, quantities, and status chips.
- **Do** design detail surfaces as an open ledger beside a muted handoff rail: notes with the food, destination fields explicitly labeled and never merged, one dirty-aware delivery save with partial-failure retry, dot payment line under the total, full chronological activity, and blocker reasons that focus their missing field.
- **Do** keep order-details motion quiet: no dialog/overlay/kebab entrance animation, no menu-item color transition, and immediate dirty-border feedback.
- **Do** carry structure with hairline borders and tonal layers (`bg-card` over `bg-muted/30`); reserve shadows for overlays, inputs, and the outer shell/auth card.
- **Do** use the radius ladder: 16px outer panels, 12px dialogs/panels/order cards, 10px cards/menus/standard inputs, 8px buttons/badges/compact details controls.
- **Do** keep the shell viewport-bounded with a fixed sidebar, fixed header, and one scrolling content region; verify layouts below `md` as well as desktop.
- **Do** use lucide-react icons only, typically at `size-4` (chips and meta labels use `size-3`, spinners `size-3`, `size-3.5`, or `size-4`, arrow/undo glyphs `size-3.5`, and full-page auth spinners `h-8 w-8`), and route every visible string through next-intl.
- **Do** regenerate this document and `.impeccable/design.json` with Impeccable `document` overwrite after an approved visual change lands in code; never hand-maintain either file in a feature PR.

### Don't:

- **Don't** use raw palette utilities, hex values, or inline color classes instead of semantic token roles.
- **Don't** add drop shadows to ordinary cards, order cards, tables, or stat tiles.
- **Don't** use emoji in interface chrome or set body copy, descriptions, or navigation labels in monospace.
- **Don't** introduce a third typeface, extra accent hue, or large primary surface fills.
- **Don't** place inline geometry or typography overrides on buttons via `className`; pick a `variant` and `size` (the documented order-details overrides — payment/blocker `text-2xs`, `px-2.5`/`px-3.5`, primary `size="sm"`, `[&_svg]:size-3.5` — are the exception).
- **Don't** allow nested interactive elements (for example a button inside a link); compose with `asChild` slots.
- **Don't** use `history.back()` for nested-route navigation; render an explicit parent link in the header.
- **Don't** make chips look like buttons or buttons look like chips; tinted status chips stay distinct from action buttons, and only the `advance-blocker` variant uses a transparent primary outline (pencil, no arrow); transitions stay solid with an arrow.
- **Don't** put payment status into a tinted chip inside order details, give Unpaid a chip background, or merge address directions, delivery instructions, and kitchen notes into one line; details uses the dot payment line and keeps directions/instructions/notes distinct as single lines.
- **Don't** hand-edit `DESIGN.md` or `.impeccable/design.json` to chase code; change the code to the approved design, then regenerate both with Impeccable `document`.
