---
name: FastFood Operations
description: A calm, warm, border-first operations console on paper and tinted rail surfaces, with warm ink, ember action, and five-hue dot-led status chips.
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
  amber: 'hsl(36 88% 32%)'
  info: 'hsl(214 72% 40%)'
  danger: 'hsl(4.2 76.5% 40%)'
  success: 'hsl(150 55.1% 27.1%)'
  completed: 'hsl(270 42% 45%)'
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
  dark-amber: 'hsl(38 85% 65%)'
  dark-info: 'hsl(211 78% 72%)'
  dark-danger: 'hsl(6.4 100% 72.4%)'
  dark-success: 'hsl(150.6 52.9% 60%)'
  dark-completed: 'hsl(270 68% 76%)'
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
    backgroundColor: 'hsl(var(--pending) / 0.15)'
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

<!-- impeccable:design-map -->

Name: FastFood Operations
Colors: primary: ember hsl(12.1 81.9% 39%); neutral: paper hsl(36 45.5% 97.8%); pending: amber hsl(36 88% 32%); info: info hsl(214 72% 40%); destructive: danger hsl(4.2 76.5% 40%) (+27 more in the sidecar)
Fonts: Inter (display, headline, dialog-title, card-title, title, body, label); JetBrains Mono (mono-label, mono-price)
Type sizes: display 1.875rem, headline 1.5rem, dialog-title 1.25rem, card-title 1.125rem, title 1rem, body 0.875rem, label 0.75rem, mono-label 0.75rem, mono-price 1.5rem
Spacing: 1 0.25rem, 2 0.5rem, 3 0.75rem, 4 1rem, 6 1.5rem, 8 2rem
Radius: sm 0.5rem, md 0.625rem, lg 0.75rem, xl 0.75rem, 2xl 1rem, full 9999px
North Star: "The Open Counter Ticket"
Rules:

- The Restraint Rule. `primary` (ember) is reserved for filled CTAs, active states, focus rings, dirty-field borders, and key highlights.
- (+12 more)
  Elevation:
- Shell hairline: 0 1px 2px rgba(0, 0, 0, 0.04)
- (+3 more)
  Don't:
- Don't use raw palette utilities, hex values, or inline color classes instead of semantic token roles.
- Don't use amber for money/unpaid or kitchen notes; amber is Pending-only, ember/link is the money-attention ink, and status hues never fill the primary CTA.
- Don't render the demo banner as a solid saturated bar or warning/error-style alert.
- Don't set body copy, descriptions, labels, status chips, or navigation labels in monospace.
- Don't add `text-2xs`, arbitrary `text-[...]` sizes, or a third typeface.
- Don't use opacity for disabled primary buttons; use the disabled fill and text tokens.
- Don't use a native `<select>` or allow the OS blue focus/selection highlight in primitives.
- Don't add drop shadows to ordinary cards, order cards, tables, or stat tiles.
- Don't make chips look like buttons or buttons look like chips; only the `advance-blocker` variant uses a transparent outline with the link color (pencil, no arrow).
- Don't put payment status into a tinted chip inside the order-details header or ledger, give Unpaid a chip background, or merge address directions, delivery instructions, and kitchen notes into one line (only the transient post-payment footer success chip is allowed).
- Don't allow nested interactive elements (for example a button inside a link); compose with `asChild` slots.
- (+2 more)
  Components (15): Primary Button, Secondary Button, Outline Button, Advance Blocker Button, Destructive Soft Button, Status Chip (Pending), Status Chip (Ready), Status Chip (Preparing), Status Chip (Completed), Status Chip (Cancelled), Custom Select, Text Input, Card, Order Card, Kitchen Note
  Map: app/globals.css
  Map: .impeccable/design.json
  Map: DESIGN.md
  Full: .impeccable/design-full.md (read a section when you need its detail)
