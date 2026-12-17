# Glossary

Canonical domain vocabulary for this repo. Use these terms in code, UI copy, tests, and docs.

## Scope

- **Operations app** — internal console for a food shop. Public storefront, cart, customer self-registration, and online payments are intentionally out of scope.
- **Tenant / fork** — one shop deployment: its own database branch, env vars, and domain.

## People

- **Staff account** — row in `users` with an operational role (`admin` or `staff`) and optional login credentials. Can be deactivated via `deleted_at`; never hard-deleted so order history survives.
  - **Admin** — full access, including Customers, Staff, and Reports.
  - **Staff** — operational access: Overview, Orders, Products, Inventory.
- **Customer** — contact record in `customers` (`name`, optional normalized digits-only `phone_number`, optional `address`, `notes`). Not a login account; never lives in `users`.
  - **Live customer** — `deleted_at IS NULL`; phone is unique among live customers.
  - **Contact snapshot** — contact name/phone/address/notes copied onto an order at intake time so later edits to the customer do not rewrite history.

## Orders

- **Source** — how the order arrived: `phone`, `text`, `walk_in`, `other`.
- **Order type** — `pickup` or `delivery`.
- **Payment method** — `cash` or `transfer`; recorded manually, never processed online.
- **Payment status** — `unpaid` or `paid`.
- **Kitchen status** — `pending → preparing → ready → completed`; `cancelled` is reachable from any non-terminal status. `orders.status` is authoritative; `order_status_history` is the timeline only.
- **Taken by** — `orders.taken_by_id`, the staff account that transcribed the order.
- **Delivery address** — order-specific address; prefilled from the selected customer for that order only and editable without changing the customer's saved address.
- **Phone requirement** — phone is required for `phone`/`text` orders and all `delivery` orders; optional for a walk-in pickup.

## Customers & staff UI

- **Duplicate phone** — creating/editing a customer with an already-used live phone is rejected with the existing customer shown for editing; never silently merged.
- **Merge** — explicitly move a duplicate customer's orders into a surviving customer and retire the duplicate.
- **Soft delete** — sets `deleted_at`; preserves order history.
- **Setup link** — one-time link (`/reset-password?token=…`) generated when adding staff or resending access; copyable fallback when email is not sent.
- **Self guards** — admins cannot demote or deactivate themselves, and the last active admin cannot be removed.

## Inventory & products

- **Inventory item** — stock row for an ingredient: `quantity`, `min_threshold`, `unit`, `last_updated`.
  - **Status** — `out` when quantity is 0, `low` when at/below threshold, otherwise normal.
- **Movement** — stock change recorded in `inventory_movements`: `in`, `out`, or `adjustment`, with optional reason.
- **Stock value** — `quantity × ingredient.price` (recorded unit price), summed across inventory rows.
- **Product** — menu item with name, description, price, availability, and ingredient links.
- **Orderable product** — product with `available !== false`; shown in order intake.

## Money & time

- **Money** — stored as `numeric(10,2)` strings end-to-end; display with `formatMoney`; totals computed server-side with `computeOrderTotal`.
- **Business day** — day bucket in `NEXT_PUBLIC_BUSINESS_TIMEZONE` (default UTC) used for today's counters, order day filters, and report buckets.
- **Forecast** — revenue projection from the last two real 30-day periods; no assumed growth rate, and no baseline state when the prior period is zero.
