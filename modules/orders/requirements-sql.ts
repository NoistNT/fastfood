import { sql, type SQL } from 'drizzle-orm';

import { orders } from '@/db/schema';
import { ACTIVE_ORDER_STATUSES } from '@/modules/orders/requirements';
import { ORDER_TYPE, type OrderStatus } from '@/modules/orders/types';

/**
 * SQL mirror of the order requirement predicates in
 * `modules/orders/requirements.ts`. Summary attention counts and atomic order
 * write guards share these named status/type constants so client rules, counts,
 * and write-time predicates cannot drift apart.
 */
export function orderStatusListSql(statuses: readonly OrderStatus[]): SQL {
  return sql.join(
    statuses.map((status) => sql`CAST(${status} AS order_status)`),
    sql`, `
  );
}

/** SQL condition that a delivery fee has been set on the order. */
export function deliveryFeePresentSql(): SQL {
  return sql`${orders.deliveryFee} IS NOT NULL`;
}

export function activeOrderStatusSql(): SQL {
  return orderStatusListSql(ACTIVE_ORDER_STATUSES);
}

/** Non-terminal delivery orders whose fee is still missing (attention). */
export function missingDeliveryFeeAttentionSql(): SQL {
  return sql`(${orders.orderType} = ${ORDER_TYPE.DELIVERY} AND ${orders.status} IN (${activeOrderStatusSql()}) AND ${orders.deliveryFee} IS NULL)`;
}

/** Non-terminal delivery orders without an assigned driver (attention). */
export function missingDeliveryDriverAttentionSql(): SQL {
  return sql`(${orders.orderType} = ${ORDER_TYPE.DELIVERY} AND ${orders.status} IN (${activeOrderStatusSql()}) AND ${orders.deliveredById} IS NULL)`;
}
