# Customer saved addresses live in their own table; orders snapshot delivery destinations

Customers regularly order to more than one place, and directions (gate codes, landmarks) belong to a place rather than to the customer. We store each place as a row in `customer_addresses` (address, directions, single default flagged `is_default`) instead of a JSON array/object on `customers` or fixed `address1`/`address2` columns, so the one-usual-address rule is a database constraint and rows can be added, edited, merged, and deduped independently. Orders never display a live saved address: they snapshot the delivery address and its address directions, plus order-specific delivery instructions, so later edits or deletion of a saved address do not rewrite order history. There are no assumed labels (`Home`/`Work`); addresses are identified by their text. Similar-address detection is a non-blocking application-side prompt because maps/geocoding are out of scope.

## Considered Options

- JSON array/object on `customers`: rejected because default uniqueness, concurrent edits, customer merge, and querying would all be application-enforced.
- `address1`/`address2` columns: rejected because it caps saved places and makes per-address directions awkward.
- Map/geocoding canonicalization: rejected for now due to cost and vendor/privacy scope; saved-address list selection and a similarity prompt cover the common case.
