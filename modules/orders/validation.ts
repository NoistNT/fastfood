import { ORDER_SOURCE, ORDER_TYPE, type OrderSource, type OrderType } from '@/modules/orders/types';

/** Phone/text orders and all deliveries require a contact phone number. */
export function requiresPhone(source: OrderSource, orderType: OrderType): boolean {
  return (
    source === ORDER_SOURCE.PHONE ||
    source === ORDER_SOURCE.TEXT ||
    orderType === ORDER_TYPE.DELIVERY
  );
}
