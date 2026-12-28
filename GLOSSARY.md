# Glossary

Canonical domain vocabulary for this repo. Use these terms in code, UI copy, tests, and docs.

## Scope

- **Operations app** — internal console for a food shop. Public storefront, cart, customer self-registration, and online payments are intentionally out of scope.
- **Tenant / fork** — one shop deployment: its own database branch, env vars, and domain.

## People

- **Staff account** — row in `users` with a role (`admin`, `staff`, or `delivery`) and optional login credentials. Can be deactivated via `deleted_at`; never hard-deleted so order history survives.
  - **Admin** — full access, including Customers, Staff, and Reports.
  - **Staff** — operational access: Overview, Orders, Products, Inventory.
  - **Delivery driver** — `delivery` role scoped to its own assigned orders on the `/dashboard` deliveries board; read-only except marking its own assigned `ready` delivery orders delivered (`completed`). Never offered as a driver once deactivated.
- **Customer** — contact record in `customers` (`name`, optional normalized digits-only `phone_number`). `name` is stored lowercase (trimmed, whitespace collapsed) via `normalizeCustomerName` on every write, and rendered Title Case per word via `formatCustomerName` at display time. Not a login account; never lives in `users`. Saved addresses and their How to find it notes live in `customer_addresses`.
  - **Live customer** — `deleted_at IS NULL`; phone is unique among live customers.
  - **Saved address** — one delivery place stored on a customer (`customer_addresses`), holding an address and optional **How to find it** (`directions`). A customer may have several; addresses are identified by their canonical normalized address text (unique per customer), with no assumed labels (no `Home`/`Work`). One saved address may be the **usual address**.
  - **Usual address** — the customer's default saved address (`is_default`), offered first and preselected for delivery intake; at most one per customer.
  - **How to find it** — optional driver-facing access note (e.g. gate code or landmark) stored on a **saved address** (`customer_addresses.directions`) and snapshotted onto delivery orders (`orders.delivery_directions`); UI copy uses "How to find it" for both. Distinct from **kitchen notes**.
  - **Contact snapshot** — contact name/phone copied onto an order at intake, and the chosen delivery address plus its **How to find it** copied onto delivery orders, so later edits to the customer or a saved address do not rewrite history.
  - **Similar-address prompt** — when saving an address to a customer, a non-blocking compare against that customer's saved addresses; staff choose **use saved address** or **save as separate**. Never auto-merges.

## Orders

- **Source** — how the order arrived: `phone`, `text`, `walk_in`, `other`.
- **Order type** — `pickup` or `delivery`.
- **Payment method** — `cash` or `transfer`; recorded manually only when the order is paid. Unpaid orders have no payment method (`orders.payment_method` is `NULL`).
- **Payment status** — `unpaid` or `paid`; marking an order paid requires choosing `cash` or `transfer`, and marking it unpaid clears the method.
- **Kitchen status** — `pending → preparing → ready → completed`; in-flight orders may also move back one step (`preparing → pending`, `ready → preparing`), and `cancelled` is reachable from any non-terminal status. `orders.status` is authoritative; `order_status_history` is the timeline only, and each entry records its `changed_by_id` actor.
- **Payment history** — `order_payment_history` records every `payment_status` change with its actor and timestamp.
- **Taken by** — `orders.taken_by_id`, the staff account that transcribed the order.
- **Delivered by** — `orders.delivered_by_id`, the active `delivery`-role account assigned to deliver the order; required before a delivery order can be marked `completed`.
- **Delivery fee** — order-specific delivery cost (`orders.delivery_fee`); `NULL` means not detailed yet, `0.00` is explicit free delivery, pickup orders are always `0.00`. Must be set before a delivery order moves to `ready` or `completed`, editable while non-terminal, and locked once terminal.
- **Order attention** — early warning for non-terminal delivery orders missing a delivery fee or assigned driver, even before the next kitchen step needs them (a `pending` delivery without a driver still advances to `preparing`). Drives dashboard attention counts/filters and order-details hints (`getOrderAttention`, with SQL mirrors for summary queries).
- **Next-step blockers** — requirements that actually block the next kitchen transition: a missing delivery fee blocks moving to `ready` or `completed`, and a missing delivery driver blocks moving to `completed` on delivery orders; pickup and terminal orders are never blocked. Drives card/dialog next actions and delivery-board controls (`getNextStepBlockers`), with server guards using the same named status constants.
- **Unit price snapshot** — `order_item.unit_price` copied from `products.price` at intake; line subtotals derive from it in integer cents, so later product price edits never rewrite order history.
- **Food subtotal / total** — `orders.subtotal` is the server-computed food snapshot equal to the sum of its order-item subtotals (`unit_price × quantity`) for snapshot-era orders; `orders.total = subtotal + delivery_fee`.
- **Driver earnings** — sum of `delivery_fee` across orders where `delivered_by_id` is the driver and status is `completed` (regardless of payment status; cancelled/unassigned orders never count).
- **Activity timeline** — chronological merge of status and payment history events, each carrying its actor and timestamp; shown in order details (read-only in history).
- **Order history** — admin-only `/dashboard/orders/history` view: server-side filters/pagination over all orders, per-driver completed delivery earnings totals, and read-only details with the combined activity timeline.
- **Delivery destination** — where a delivery order goes: a selected **saved address** or a one-off address (with optional saving as a new saved address, checked by default). The order snapshots the address and its **How to find it**.
- **Delivery address** — the order-specific destination snapshot; selecting a saved address copies its address, or staff enter a one-off address, without changing the customer's saved addresses.
- **Legacy delivery notes** — `orders.delivery_notes` remains on stored orders for historical data; the intake, order-details, and delivery UI no longer collect or display order-level delivery instructions. Delivery access details live in **How to find it**.
- **Kitchen notes** — optional order-specific food/preparation note (`orders.notes`), separate from **How to find it**.
- **Phone requirement** — phone is required for `phone`/`text` orders and all `delivery` orders; optional for a walk-in pickup; enforced from one shared predicate across intake UI, schema, order action, and route.
- **Dashboard today counts** — today's non-cancelled orders (`pending + preparing + ready + completed`); cancelled orders are reported separately so the overview counters reconcile with the orders board.

## Customers & staff UI

- **Duplicate phone** — creating/editing a customer with an already-used live phone is rejected with the existing customer shown for editing; never silently merged.
- **Merge** — explicitly move a duplicate customer's orders into a surviving customer, combine and dedupe saved addresses (keeping one usual address), and retire the duplicate.
- **Soft delete** — sets `deleted_at`; preserves order history.
- **Setup link** — one-time link (`/reset-password?token=…`) generated when adding staff or resending access; copyable fallback when email is not sent.
- **Self guards** — admins cannot demote or deactivate themselves, and the last active admin cannot be removed.

## Inventory & products

- **Inventory item** — stock row for an ingredient: `quantity`, `min_threshold`, `unit`, `last_updated`.
  - **Status** — `out` when quantity is 0, `low` when at/below threshold, otherwise normal. Low-stock alerts and dashboard attention count both `out` and `low`; inventory stats report them separately.
- **Movement** — stock change recorded in `inventory_movements`: `in`, `out`, `adjustment`, or `order`, with optional reason and reference. Manual adjustments record the actually applied (clamped) delta; order intake records one negative `order` movement per ingredient for the total units deducted — an ingredient whose total requirement exceeds stock is left untouched and reported as a shortfall.
- **Stock value** — `quantity × ingredient.price` (recorded unit price), summed across inventory rows.
- **Product** — menu item with name, description, price, availability, and ingredient links.
- **Orderable product** — product with `available !== false`; shown in order intake.

## Money & time

- **Money** — stored as `numeric(10,2)` strings end-to-end; parsing/validation, order integer-cent arithmetic (`lineSubtotal`, `sumMoney`, `orderTotal`, `normalizeMoney`), and display (`formatMoney`) live in `lib/money.ts`; malformed order arithmetic inputs throw instead of falling back to float guesses. Subtotals are computed server-side from catalog price snapshots (`priceOrderItems`), totals with `orderTotal`; display passes the viewer locale (client `useLocale()` / server `getLocale()`), and invalid display locales/currencies fall back to `en-US`/`USD`.
- **Business day** — day bucket in `NEXT_PUBLIC_BUSINESS_TIMEZONE` (default UTC) used for today's counters, order day filters, and report buckets.
- **Forecast** — revenue projection from the last two real 30-day business-day windows (`FORECAST_REPORT_PERIOD`, `FORECAST_WINDOW_DAYS`, independent of the report period selector). Its card labels the fixed "Next 30 days (fixed window)" scope with adjacent 30-calendar-day current/prior/next date ranges; no assumed growth rate, and no baseline state when the prior period is zero.
