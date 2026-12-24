---
name: FastFood Operations
description: A calm, warm, border-first operations console on paper and tinted rail surfaces, with warm ink, one ember accent, and dot-led status chips.
colors:
  paper: 'hsl(36 45.5% 97.8%)'
  rail: 'hsl(32.3 37.1% 93.1%)'
  ink: 'hsl(26.7 15.3% 11.6%)'
  ink2: 'hsl(27 10% 35%)'
  ink3: 'hsl(27 8% 42%)'
  line: 'hsl(28 16% 86%)'
  line2: 'hsl(28 14% 74%)'
  ember: 'hsl(12.1 81.9% 39%)'
  link: 'hsl(12.1 81.9% 39%)'
  amber: 'hsl(32.5 94.8% 30%)'
  danger: 'hsl(4.2 76.5% 40%)'
  success: 'hsl(150 55.1% 27.1%)'
  stone: 'hsl(30 6% 42%)'
  warm-gray: 'hsl(28 10% 62%)'
  dark-paper: 'hsl(30 13.3% 11.8%)'
  dark-rail: 'hsl(30 13.2% 14.9%)'
  dark-ink: 'hsl(35 37.5% 93.7%)'
  dark-ink2: 'hsl(31.4 16.3% 74.7%)'
  dark-ink3: 'hsl(30 10.9% 56.9%)'
  dark-line: 'hsl(27.7 13.1% 19.4%)'
  dark-line2: 'hsl(30 13.6% 25.9%)'
  dark-ember: 'hsl(13.1 72.5% 45.7%)'
  dark-link: 'hsl(14.4 85.9% 66.7%)'
  dark-amber: 'hsl(35.7 83.1% 65.1%)'
  dark-danger: 'hsl(6.4 100% 72.4%)'
  dark-success: 'hsl(150.6 52.9% 60%)'
  dark-stone: 'hsl(30 6% 62%)'
  dark-warm-gray: 'hsl(30 10.9% 56.9%)'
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
    fontSize: '1.25rem'
    fontWeight: 700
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
  mono-label:
    fontFamily: "JetBrains Mono, ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace"
    fontSize: '0.75rem'
    fontWeight: 500
    lineHeight: 1.33
  mono-price:
    fontFamily: "JetBrains Mono, ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace"
    fontSize: '1.5rem'
    fontWeight: 800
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
    backgroundColor: 'hsl(var(--card))'
    textColor: 'hsl(var(--foreground))'
    rounded: '{rounded.sm}'
    padding: '0 1rem'
    height: '2.25rem'
  button-advance-blocker:
    backgroundColor: 'transparent'
    textColor: 'hsl(var(--link))'
    rounded: '{rounded.sm}'
    padding: '0 0.875rem'
    height: '2.25rem'
  button-destructive-soft:
    backgroundColor: 'hsl(var(--destructive) / 0.05)'
    textColor: 'hsl(var(--destructive))'
    rounded: '{rounded.sm}'
    padding: '0 1rem'
    height: '2.25rem'
  badge-status-pending:
    backgroundColor: 'hsl(var(--stone) / 0.15)'
    textColor: 'hsl(var(--foreground))'
    rounded: '{rounded.sm}'
    padding: '0 0.5rem'
    height: '1.5rem'
  badge-status-success:
    backgroundColor: 'hsl(var(--success) / 0.10)'
    textColor: 'hsl(var(--foreground))'
    rounded: '{rounded.sm}'
    padding: '0 0.5rem'
    height: '1.5rem'
  select:
    backgroundColor: 'transparent'
    textColor: 'hsl(var(--foreground))'
    rounded: '{rounded.md}'
    padding: '0 0.75rem'
    height: '2.25rem'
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

Structure carries hierarchy, not ornament: hairline borders and two tonal surfaces — warm paper for panels, cards, dialogs, and ledgers, and a tinted warm rail for the frame, handoff rail, hovers, and kitchen notes — separate every region. Ember appears only where it means action or attention, and warm ink carries the text hierarchy. The only persistent flavor lives in the materials — warm neutrals, one functional ember accent, and receipt-like precision in monospace strictly for identifiers, money, quantities, times, and phone numbers. Both light and dark modes stay in sync through the same semantic token roles.

Order details is the pilot surface for this direction: a wide (`sm:max-w-2xl`) `bg-card` paper dialog with an inline kitchen status stepper, an open ledger (uppercase `ITEMS` heading with mono unit count, clean item rows, a neutral rail kitchen note with a 3px warm-gray left rule and pencil icon, dashed tear, Food/Delivery/Total math, dot payment line) beside a tinted handoff rail (destination/contact, phone link, assignees, stacked delivery setup), a full-width activity band below the two-column body, and a pinned action footer. Typography stays on normalized Tailwind classes: `text-xl` bold title, `text-2xl` extrabold price, `text-sm` body, `text-xs` labels and 12px minimum for controls and warnings. Order board cards keep their ticket-stub anatomy; order details is the reference for the new palette, status chips, custom select, and kitchen-note treatment.

**Key Characteristics:**

- Warm paper and tinted rail surfaces with a warm ink ramp and one functional ember accent.
- Border-first elevation: hairline borders and tonal surfaces carry hierarchy; shadows are limited to floating overlays, the outer shell/auth card, and control lips.
- Inter for all UI copy; JetBrains Mono strictly for IDs, money, quantities, times, and phone numbers — never prose, labels, or status chips.
- Dot-led status chips: tone lives in border, tint, and dot; text stays primary ink except Cancelled (red) and Completed (muted stone).
- Neutral rail kitchen notes with a 3px warm-gray left rule, pencil icon, and ink text — never a blue or amber wash.
- Custom token Select with a rail selected option and ember check; no native blue highlight anywhere in primitives.
- Normalized typography only — no `text-2xs` and no arbitrary text sizes; controls, warnings, and errors keep a 12px minimum and coarse pointers get 44px targets.
- Explicit disabled fill/text tokens for primary buttons instead of opacity.
- Normalized radii: dialogs 12px, cards 10px, buttons/badges/details controls 8px; ticket-style dialogs opt out of entrance motion.
- Viewport-bounded app shell with a narrow collapsible sidebar, fixed header, and a single scrolling content region.
- Semantic tokens only across both light and dark themes.

## Colors

A warm, two-surface palette: warm paper for panels, cards, dialogs, and ledgers, and a tinted warm rail for the frame, handoff rail, hovers, and kitchen notes. The ramps stay warm in both modes; ember fills the primary CTA, link keeps text live in dark mode, amber is reserved for money and unpaid states, red for overdue/blockers/destructive, green for success, stone for pending and terminal neutrals, and warm gray for the kitchen-note rule. Frontmatter records the canonical palette; exhaustive semantic tokens live in `app/globals.css`.

### Primary

- **Ember** (`hsl(12.1 81.9% 39%)`, dark `hsl(13.1 72.5% 45.7%)`): the filled CTA and active/focus accent, paired with white foreground in both modes (4.82:1 dark).
- **Link** (`hsl(12.1 81.9% 39%)`, dark `hsl(14.4 85.9% 66.7%)`): link-like text and outlined blocker actions; the dark lift is 5.91:1 on rail.
- **Amber** (`hsl(32.5 94.8% 30.2%)`, dark `hsl(35.7 83.1% 65.1%)`): money and unpaid only — pending delivery totals, unpaid payment dots and text, payment chips.
- **Danger** (`hsl(4.2 76.5% 40%)`, dark `hsl(6.4 100% 72.4%)`): overdue ages, blockers, destructive actions, cancelled orders, and error states.
- **Success** (`hsl(150 55.1% 27.1%)`, dark `hsl(150.6 52.9% 60%)`): ready, completed actions, paid states, and success feedback.
- **Stone** (`hsl(30 6% 42%)`, dark `hsl(30 6% 62%)`): pending chips/dots, completed hollow rings and muted text, and neutral chart fills.

### Neutral

- **Paper** (`hsl(36 45.5% 97.8%)`, dark `hsl(30 13.3% 11.8%)`): panels, cards, dialogs, popovers, and ledgers.
- **Rail** (`hsl(32.3 37.1% 93.1%)`, dark `hsl(30 13.2% 14.9%)`): app frame, handoff rail, muted/secondary/accent fills, and kitchen notes.
- **Ink** (`hsl(26.7 15.3% 11.6%)`, dark `hsl(35 37.5% 93.7%)`): primary text (14.6:1 on dark paper).
- **Ink 2** (`hsl(27 10% 35%)`, dark `hsl(31.4 16.3% 74.7%)`): secondary/muted text (8.27:1 on dark rail).
- **Ink 3** (`hsl(27 8% 42%)`, dark `hsl(30 10.9% 56.9%)`): tertiary metadata and disabled text (4.87:1 on dark rail).
- **Line** (`hsl(28 16% 86%)`, dark `hsl(27.7 13.1% 19.4%)`): hairline borders and dividers; **Line 2** (`hsl(28 14% 74%)`, dark `hsl(30 13.6% 25.9%)`): input boundaries and stronger edges.
- **Warm Gray** (`hsl(28 10% 62%)`, dark `hsl(30 10.9% 56.9%)`): the 3px kitchen-note left rule.

### Chart palette

- Revenue lines use `chart-1` (ember in light, link lift in dark). Order-status buckets use the status chart fills: pending `stone`, preparing ember `primary`, ready `success`, completed `ink3`, cancelled `destructive`; unknown statuses fall back to `muted-foreground`.

### Named Rules

**The Restraint Rule.** `primary` (ember) is reserved for filled CTAs, active states, focus rings, dirty-field borders, and key highlights. Text links and link-like accents use `link` (ember in light, coral in dark) so dark-mode text stays at AA. It never becomes a large surface fill or body text color.

**The Two-Surface Rule.** Use only two surfaces: warm paper (`card`/`popover`) for panels, cards, dialogs, and ledgers, and warm tinted `rail` (`background`/`muted`/`secondary`/`accent`) for the frame, handoff rail, hovers, and notes. Derive hierarchy from hairlines, not extra surfaces.

**The Dot Chip Rule.** Every order and payment status chip has a leading dot, and tone lives in border, tint, and dot; text is primary ink except Cancelled (red) and Completed (muted stone). Pending is a filled stone chip, Preparing an ember-tinted chip, Ready a green-tinted semibold chip, Completed an outline chip with a hollow stone ring dot, and Cancelled a red-tinted chip; paid uses a green dot and unpaid an amber dot. Never use amber for order statuses.

**The Semantic Roles Rule.** Amber is reserved for money and unpaid states; red marks overdue, blockers, and destructive actions; green marks success, ready, and paid; stone marks pending and terminal neutral states; ember fills the primary CTA; warm gray draws the kitchen-note rule. Do not introduce a cool blue or extra accent hue.

**The Note Rule.** Kitchen notes use the rail surface, a 3px warm-gray left rule, a pencil icon, and ink text on all surfaces. They are instructions, not alarms — never blue, never amber.

**The Dot Payment Rule.** Inside order details, payment state is a quiet line under the total — never a chip: unpaid is amber ink with a leading amber dot and no background; paid is success ink with a leading green dot and the method (`Paid · Cash` / `Paid · Transfer`). `PaymentStatusBadge` (green dot paid, amber dot unpaid) remains on order history, delivery cards, and the components fixture.

**The Paired Modes Rule.** Every color role is defined in both `:root` and `.dark` and consumed through semantic tokens. Light focuses on paper `hsl(36 45.5% 97.8%)`, rail `hsl(32.3 37.1% 93.1%)`, ink `hsl(26.7 15.3% 11.6%)`, and ember `hsl(12.1 81.9% 39%)`; dark uses paper `hsl(30 13.3% 11.8%)`, rail `hsl(30 13.2% 14.9%)`, ink `hsl(35 37.5% 93.7%)`, lifted ember `hsl(13.1 72.5% 45.7%)` with white text, and link `hsl(14.4 85.9% 66.7%)`. No raw hex values in components.

## Typography

**Display / Body / Label-Mono Fonts:** Inter (`--font-sans`) carries all UI copy. JetBrains Mono (`--font-mono`) is strictly for IDs, money, quantities, times, and phone numbers.

### Hierarchy

- **Display** (Inter, 700, `1.875rem` (`text-3xl`), 1.2 line-height, `-0.025em` tracking): top-level page titles such as Overview; reports scales from headline to display at `md`.
- **Headline** (Inter, 600, `1.5rem` (`text-2xl`), 1.33 line-height, `-0.025em` tracking): page section titles, auth headings, error headings, and directory headers.
- **Dialog Title** (Inter, 700, `1.25rem` (`text-xl`), `leading-tight tracking-tight`): the shared `DialogTitle` primitive and order-details customer name; mapped from the approved ~1.3rem/700 title role to the closest normalized class.
- **Card Title** (Inter, 600, `1.125rem` (`text-lg`), `leading-none`, `-0.025em` tracking): default `CardTitle` scale for operational cards.
- **Title** (Inter, 600, `1rem` (`text-base`), `leading-tight`, `-0.01em` tracking): dense ticket headings inside panels.
- **Body** (Inter, 400, `0.875rem` (`text-sm`), 1.5 line-height): default interface copy, table cells, form text, and descriptions; `text-base` remains for small-screen input ergonomics before `md`.
- **Label** (Inter, 500, `0.75rem` (`text-xs`), 1.33 line-height): metadata, helper copy, status chip labels, section eyebrows (`uppercase tracking-wider`), field labels, tags, hints, blockers, and activity rows. Interactive controls, warnings, and errors never drop below 12px.
- **Mono Label** (JetBrains Mono, 500, `0.75rem` (`text-xs`)): order IDs, timestamps, elapsed ages, phone numbers, quantities, and compact numeric counters.
- **Mono Price** (JetBrains Mono, 800, `1.5rem` (`text-2xl`), `leading-none`, `tracking-tight`): the order-details ledger total; mapped from the approved ~1.5rem/800 price role to `text-2xl` extrabold. Headline stat numbers use the larger `text-2xl` mono scale.

### Named Rules

**The Receipt Mono Rule.** JetBrains Mono is reserved strictly for order IDs, prices and totals, quantities, timestamps, elapsed ages, numeric counters, and phone numbers. Never set body copy, descriptions, names, notes, CTA labels, status chip labels, or navigation labels in mono.

## Layout

The app shell is viewport-bounded and framed: the body fills `100dvh` with hidden overflow, and the outer app panel sits in a 12–16px `bg-background` (rail) frame. The operational shell grows to `max-w-[1600px]`; the delivery shell narrows to `max-w-3xl`; both are `rounded-2xl border bg-card` (paper) panels with a faint shell shadow. Only the content region inside the panel scrolls.

Inside the operational shell, a narrow sidebar (`w-56`, collapsing to `w-16` with a persisted toggle) meets the main column at a hairline `border-r`. The header is fixed at `h-14` with `border-b`; below it, the content area uses `bg-muted/30`, `p-4 sm:p-6`, and an inner `max-w-6xl` wrapper. The delivery shell keeps the same header-and-scroll rhythm without the sidebar, using a max-width of `max-w-3xl`.

Breakpoints follow Tailwind defaults: `sm` 640px, `md` 768px, `lg` 1024px, `xl` 1280px, `2xl` 1536px. Base styles are mobile-first; the sidebar appears at `md`, the mobile menu trigger is hidden at `md`, and order list rows lay out side-by-side only from `xl`. Below `xl`, Customers, Staff, Products, and Inventory directory tables become compact card rows and long descriptions open popovers.

Content rhythm uses a 4px base scale with common steps at 4, 8, 12, 16, 24, and 32px. Page sections space with `space-y-6`–`space-y-8`; grids use `gap-4` to `gap-8`; cards pad at `p-3`–`p-6`; the standard card uses `p-6`.

### Named Rules

**The One Scroller Rule.** The shell stays fixed to the viewport; the sidebar, account menu, header, and demo banner never scroll away. Only the content region scrolls. Dialogs keep the same discipline: header and action footer stay pinned while only the dialog body scrolls.

**The Touch Target Rule.** On coarse pointers, buttons, triggers, inputs, custom select triggers and options, menus, nav items, links, labels, and toast close controls get a 44px minimum target without changing desktop density. Warnings and interactive text never drop below 12px (`text-xs`).

## Elevation & Depth

Elevation is border-first and flat at rest. Hairline borders, paper surfaces over the rail frame, and tonal layers do the structural work; cards and panels do not cast shadows. Shadows are limited to three documented families: the outer shell and login card, floating overlays (dialogs, sheets, menus, popovers, toasts), and subtle control lips on inputs, checkboxes, switches, outline buttons, and calendar controls.

**Shadow Vocabulary:**

- **Shell hairline** (`0 1px 2px rgba(0, 0, 0, 0.04)`): the outer app panel and the login card only.
- **Overlay lift** (`shadow-lg`): dialogs, sheets, toasts, and dropdown submenus.
- **Floating menu** (`shadow-md`): dropdown menu content and popovers.
- **Control lip** (`shadow-xs`, `shadow-sm` on the login brand mark): inputs, checkboxes, switches, outline buttons, calendar, and the login mark.

### Named Rules

**The Hairline Rule.** Borders and tonal layers create hierarchy; if a card has a shadow, it is either the outer shell, the login card, or a floating overlay. Never add shadows to ordinary cards, table containers, or order cards.

## Shapes

The shape language is softly rounded and tactile: 16px outer panels and the login card (`rounded-2xl`), 12px dialogs, order cards, table containers, forgot/reset-password cards, and nav rows (`rounded-lg`/`rounded-xl`), 10px cards, menus, standard inputs, custom select triggers, dropdowns, and segmented controls (`rounded-md`), and 8px buttons, badges, chips, compact details fields, notes, and small affordances (`rounded-sm`). Full pills are reserved for the switch track, ingredient chips, avatars, and small status/activity dots.

Borders are consistently hairline (1px) at rest. Dashed borders mark empty states, lane placeholders, chart placeholders, intake empty/search callouts, the order-card ticket stub tear lines, and the ledger tear above order totals. Clipping follows the container: overflow-hidden on card-like table wrappers and the app shell, with careful inner scroll regions.

### Named Rules

**The Radius Ladder Rule.** Keep radii in four normalized steps: 16px for outer panels/auth (`rounded-2xl`), 12px for dialogs, dashboard panels, and order cards (`rounded-lg`/`rounded-xl`), 10px for cards/menus/standard inputs/select triggers (`rounded-md`), and 8px for buttons, badges, chips, compact order-details fields, notes, and menu items (`rounded-sm`).

## Components

**Buttons** — quiet, evenly weighted, and unmistakably solid versus tinted, except the outlined `advance-blocker` card action. Base buttons use `rounded-sm` (`0.5rem`), `text-sm font-medium`, a 200ms color transition, and explicit disabled tokens: `disabled:bg-disabled disabled:text-disabled-foreground` (never `opacity`). Variants: filled primary (`bg-primary text-primary-foreground`), destructive (solid red), destructive-soft (tinted error action), advance-blocker (transparent fill, `border-border`, `text-link`, hover `bg-link/10`, 36px tall, `text-sm` Inter semibold with a `size-3.5` pencil), outline (`border-input bg-card` with control lip), secondary (`bg-secondary`), ghost (accent hover), link (`text-link underline-offset-4 hover:underline`), plus sidebar account/sheet helpers. Sizes: default (`h-9 px-4 py-2`), sm (`h-8 rounded-sm px-3 text-xs`), lg (`h-10 px-8`), icon (`size-9`), icon-sm (`size-8`), icon-compact (`size-[1.625rem]` with `size-[0.9375rem]` icon and 8px radius), card-action (`h-9 gap-1.5 rounded-sm px-3.5 text-sm font-semibold` with `size-3.5` icons), account (full-width left-aligned). Only one filled-primary CTA per view; the details dialog footer keeps the filled primary next step. Approved order-details overrides: footer payment/outline buttons use `bg-card px-2.5 text-xs`; the primary next step uses `size="sm"`, `gap-1.5 px-3.5 text-xs font-semibold`, `[&_svg]:size-3.5`; the blocker is a `text-xs` inline button with a warning icon. Coarse pointers raise every button, icon button, user-menu trigger, popover trigger, custom select trigger/option, dialog/sheet/toast close control, wrapping and associated radio/checkbox/switch label, nav/menu item, tel/mailto/inline/auth link, link-rendered badge, inline-link button, and toast close control to a 44px minimum target; non-icon buttons grow vertically only; inputs, selects, and textareas share the 44px minimum height (textareas stay at least 72px), and toast close controls stay visible.

**Chips and status badges** — dot-led stamps using Inter `text-xs` (0.75rem, 12px), `rounded-sm` (8px), fixed `h-6` (24px), `px-2 py-0.5`, and a 1px tinted border. Every status chip has a leading dot and tone lives in border, tint, and dot; text stays primary ink except Cancelled (red) and Completed (muted stone). Built-in badge variants map to semantic tokens: default→ember tint with `text-link`, secondary→muted/rail, outline→foreground, stone→stone tint with primary text, destructive→danger, success→green, warning→amber. `OrderStatusBadge` maps pending (filled stone chip, stone dot, primary text), preparing (ember tint/border, ember dot, primary text), ready (green tint/border, green dot, primary text, semibold), completed (transparent outline chip, hollow stone ring dot, muted stone text), and cancelled (red tint/border, red dot, red text); amber is never used for order statuses. `PaymentStatusBadge` shows a green dot for Paid (with method) and an amber dot for Unpaid; labels remain. `OrderSourceBadge` is a secondary chip with icon, and `OrderTypeBadge` an outline chip with map-pin or shopping-bag icon. Card meta lines use quiet `OrderSourceMeta`/`OrderTypeMeta` labels (`text-xs`, `size-3` icon, no border or fill). The dashboard overview's completed/cancelled links render as full-width **status-link tiles** through `Badge asChild` in a two-column grid: the same tinted variants with a `size-3` icon, a separate larger mono count, `min-h-9`, compact `px-1 py-1.5` padding stepping to `sm:px-2`, and a 44px coarse-pointer target.

**Custom Select** — the shared `Select` primitive is a custom combobox/listbox built on the Popover primitive, never a native `<select>` and never an OS blue highlight. The trigger mirrors the input grammar (`h-9`, `rounded-md`, `border-input`, transparent fill, `text-sm`, `shadow-xs`, focus border + 3px ring) and shows the selected label plus a muted chevron. Options render in a paper popover (`p-1`, `rounded-md`, `shadow-md`, minimum width matched to the trigger); the selected option sits on the rail surface (`bg-muted`) with an ember `Check` icon, while the active option uses the accent surface. Full keyboard support: Arrow keys open/navigate, Home/End jump, Enter/Space select, Escape closes and returns focus to the trigger, and `aria-activedescendant`/`aria-selected`/`role="listbox"` keep the ARIA contract. Coarse pointers give triggers and options a 44px height. Disabled triggers use the explicit disabled fill/text tokens.

**Kitchen status stepper** — the order-details orientation rail: a non-interactive inline `<ol>` of `size-4` filled check nodes (done, `bg-foreground/70`, check `size-2.5` with stroke 2.4), a solid tone dot with `ring-2` wash (current, `aria-current="step"`), hollow `size-4` nodes with `border-2` (upcoming), and hairline connectors between adjacent visible slots (`mx-1 sm:mx-2 min-w-2.5`; connectors leaving a done slot use `foreground/40`, the rest use `border`). Labels and tones come from `ORDER_STATUS_PRESENTATION`; a cancelled order replaces the stopping slot with a destructive `Cancelled` node derived from the latest kitchen status in its history and renders no later slots. Labels stay Inter `text-xs` (semibold when current/cancelled, `foreground/80` when done, muted otherwise) and truncate rather than wrap at small widths.

**Cards** — border-first paper (dark charcoal paper) surfaces with a hairline border, `rounded-md` (10px) on the base Card primitive, and a 200ms color transition. Surfaces that explicitly opt into `rounded-xl` (12px) keep that value and typically use `p-3`–`p-5` for tighter density; base Cards pad at `p-6`. Order cards deepen their border on hover to `hover:border-input`; interactive tiles shift to the accent surface, never add lift.

**Order card — ticket stub** — order cards keep their ticket-stub anatomy (identity header, content-sized items/notes ledger, perforated stub footer) while using PR1 tokens, typography, and dot-led chips. The kitchen note uses the rail surface, a 3px warm-gray left rule, a pencil icon, and ink text; the clamped two-line note and expander stay. Overdue ages use destructive red; money/unpaid lines stay amber. Order details is the reference for surfaces that dropped ticket styling.

**Inputs and form controls** — standard `h-9` fields with `rounded-md`, a 1px input-boundary border, `px-3 py-1`, transparent fill in both modes, `shadow-xs`, `text-base` on small screens stepping down to `text-sm` at `md`, and visible `focus-visible` treatments: border shifts to ring color plus a 3px ring halo. Invalid fields switch to destructive border and ring; disabled inputs/textareas use explicit disabled fill/text tokens. Checkboxes are 16px with a 4px radius and primary fill when checked; switches use a pill track; labels and helper text stay `text-sm`/`text-xs` in muted ink. Textareas share the border and focus grammar with a 72px minimum height. Coarse pointers step inputs/selects to the 44px touch height. Money fields use mono text without hardcoded currency symbols. Per the approved order-details draft, delivery setup fields are a documented compact override: `h-8` (32px), `rounded-sm` (8px), `bg-card` surface in both modes, `text-xs` (fee field mono), `px-2.5`, with a `border-primary` dirty outline while unsaved and the same focus grammar; labels, required tags, errors, saved/unsaved helpers, and attention hints use `text-xs`.

**Order details dialog** — the pilot surface for this direction. A `bg-card` `sm:max-w-2xl` paper dialog (full-screen below `sm`) with a compact ruled header: Dialog Title (`text-xl font-bold`) customer name + dot status chip, a quiet `text-xs` meta line (mono `#ID`, clock + mono timestamp, mono elapsed age, inline type and `OrderSourceMeta`), then the inline kitchen status stepper. Below, one scrolling body holds a two-column grid (`sm+`): the open **Ledger** (`px-4 pt-3 pb-3.5 sm:px-5 sm:pt-4 sm:pb-4`; uppercase `ITEMS` heading with a mono semibold `text-xs` unit count, clean `text-xs` item rows with a `w-7` quantity gutter and no row dividers, kitchen notes in the neutral rail note with a 3px warm-gray left rule, pencil icon, and ink text, dashed tear `mt-3 pt-2.5`, compact `text-xs` Food/Delivery/Total math with a `text-2xl leading-none font-extrabold tracking-tight` total and amber provisional totals while the delivery fee is pending, clickable `fee pending` in manage mode, and the `text-xs` dot payment line: paid success dot/text, unpaid amber dot/text) beside the tinted **Handoff rail** (`bg-muted/35` with a hairline left edge, `gap-3.5`, `px-4 pt-3 pb-3.5 sm:px-4 sm:pt-3.5 sm:pb-4`): destination/contact section with `text-xs` medium-weight address, directions copy (`text-xs`), visible-labeled delivery instructions (`text-xs`), icon phone link (`font-mono text-xs text-link`), and inline `text-xs` `Taken by` assignee; stacked delivery fee/driver setup with compact `text-xs` labels, required-for-next-step (fee) / required-to-complete (driver) tags, one dirty-aware Save (fee first, then driver, driver-only retry after partial failure; outline button `bg-card px-2.5 text-xs`), an `text-xs` unsaved-changes helper, a Saved status beside the section heading, early `text-xs` attention hints, and fee-removal confirmation. A full-width **Activity band** below the grid (`px-4 pt-3 pb-3.5 sm:px-5`, `border-t`) carries the full chronological list (uppercase `text-xs` label, compact `text-xs` colored-dot rows: Inter status/payment label, actor, mono time-of-day — no chips, no truncation; unpaid payment activity uses the amber dot). On mobile the setup section surfaces first within the rail. The pinned footer (`px-3.5 py-2.5 sm:pr-4 sm:pl-5`) puts the muted ghost overflow menu (`min-w-44`, no motion) with **Move back** (`Undo` `size-3.5`) for preparing/ready and **Cancel order** (destructive text, destructive-tint hover/focus only) on the left, plus direct outline `bg-card px-2.5 text-xs` Cash/Transfer payment buttons (or Mark unpaid) and the `Mark paid:` prefix (`text-xs`); the right side carries a clickable `text-xs` blocker reason with an alert-triangle icon that focuses its missing field plus the single filled `size="sm"` primary next step (`gap-1.5 px-3.5 text-xs font-semibold`, arrow icon `size-3.5`). Mobile footer rows expand full-width with the primary flexing. Motion: the order-details dialog content, overlay, and kebab menu pass `disableMotion` so their entrance/exit animation utilities are omitted, and kebab menu items use `transition-none`. Dialogs, sheets, and menus carry the only real shadows: default dialogs center on `bg-card` (paper) with `rounded-lg border p-6 shadow-lg` and `max-w-lg`, animating fade plus 95%→100% zoom in 200ms over a `bg-black/50` overlay; order details overrides to `sm:max-w-2xl` and no motion. Sheets slide from a side at `w-3/4 sm:max-w-sm` with `bg-card p-6 shadow-lg`; bottom `Filters` sheets use `inset-x-0 bottom-0` with `border-t`, and the mobile navigation sheet is `w-64 bg-card p-4`. Dropdowns and popovers use `rounded-md border bg-popover shadow-md` with fade/zoom and an 8px direction-aware slide; the order-details kebab menu opts out of motion (`min-w-44`); dropdown submenus use the overlay `shadow-lg`. Dialog headers are `text-xl font-bold` titles with muted `text-sm` descriptions; footers stack in reverse below `sm`.

**Navigation and app chrome** — the sidebar leads with a 36px `rounded-xl bg-primary` brand mark holding a `text-primary-foreground` utensil icon, then the brand name and muted subtitle. Navigation rows are `min-h-9 rounded-lg px-4 py-2 text-sm font-medium`; the active row is `bg-primary/10 text-link`, inactive rows are muted with an accent hover. The desktop rail animates width between `w-56` and `w-16` in 200ms ease-out and shows right-side tooltips when collapsed. The header shows a breadcrumb (`Dashboard / Section`) with an explicit back ghost button on nested routes; below `md`, a fixed outline icon trigger opens the navigation sheet and the user menu moves into the header. Shell chrome uses `bg-card`, `border-b`/`border-r`, and full-height fixed positions.

**Tables, lists, and feedback** — table containers are `rounded-xl border bg-card overflow-hidden`; headers are `h-10 px-2 text-left font-medium text-muted-foreground`; rows are divided by hairlines and hover on `bg-muted/50`. Empty states center a muted icon, message, and CTA inside a `rounded-xl border border-dashed bg-card/50` block. Loading states use `bg-muted animate-pulse rounded-md` skeleton blocks. Errors toast with `toast({ variant: 'destructive' })`, and visible status changes use `aria-live`. Keyboard focus is a 2px outline for general elements and a stronger 3px outline for buttons, links, and inputs; focus never overrides an element's own corner radius; text selection uses the ember primary and `selection`/`caret` follow the palette instead of OS blue.

**The Disabled Token Rule.** Disabled primary buttons use explicit `disabled` fill and `disabled-foreground` text tokens; never fade interactive controls with `opacity` to signal disabled.

## Do's and Don'ts

### Do:

- **Do** use semantic token roles (`card`, `background`, `muted`, `primary`, `link`, `stone`, `warning`, `destructive`, `success`, `border`, `input`) for every color in both light and dark mode.
- **Do** render order status through `OrderStatusBadge` and payment through `PaymentStatusBadge`; every chip has a leading dot and tone lives in border, tint, and dot.
- **Do** use paper and rail only; keep the kitchen note on the rail surface with the 3px warm-gray left rule, pencil icon, and ink text.
- **Do** use the shared custom `Select` (rail selected option, ember check, no native blue) instead of a native `<select>`.
- **Do** keep normalized Tailwind text classes only (`text-xl`, `text-2xl`, `text-sm`, `text-xs`) and a 12px minimum for controls, warnings, and errors.
- **Do** use explicit disabled fill/text tokens on primary buttons instead of opacity.
- **Do** reserve JetBrains Mono strictly for IDs, money, quantities, times, and phone numbers.
- **Do** carry structure with hairline borders and tonal layers; reserve shadows for overlays, inputs, and the outer shell/auth card.
- **Do** use the radius ladder: 16px outer panels, 12px dialogs/panels/order cards, 10px cards/menus/standard inputs, 8px buttons/badges/controls.
- **Do** regenerate this document and `.impeccable/design.json` with Impeccable `document` overwrite after an approved visual change lands in code; never hand-maintain either file.

### Don't:

- **Don't** use raw palette utilities, hex values, or inline color classes instead of semantic token roles.
- **Don't** use amber for order statuses, warnings, or kitchen notes; amber is money and unpaid only.
- **Don't** set body copy, descriptions, labels, status chips, or navigation labels in monospace.
- **Don't** add `text-2xs`, arbitrary `text-[...]` sizes, or a third typeface.
- **Don't** use opacity for disabled primary buttons; use the disabled fill and text tokens.
- **Don't** use a native `<select>` or allow the OS blue focus/selection highlight in primitives.
- **Don't** add drop shadows to ordinary cards, order cards, tables, or stat tiles.
- **Don't** make chips look like buttons or buttons look like chips; only the `advance-blocker` variant uses a transparent outline with the link color (pencil, no arrow).
- **Don't** put payment status into a tinted chip inside order details, give Unpaid a chip background, or merge address directions, delivery instructions, and kitchen notes into one line.
- **Don't** allow nested interactive elements (for example a button inside a link); compose with `asChild` slots.
- **Don't** use `history.back()` for nested-route navigation; render an explicit parent link in the header.
- **Don't** hand-edit `DESIGN.md` or `.impeccable/design.json` to chase code; change the code to the approved design, then regenerate both with Impeccable `document`.
