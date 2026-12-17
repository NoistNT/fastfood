import type { DashboardOrderView, OrderStatus } from '@/modules/orders/types';

interface OrderHistoryRow {
  id: string;
  orderId: string;
  status: OrderStatus;
  createdAt: Date;
  updatedAt: Date;
}

interface OrderItemRow {
  quantity: number;
  product: { id: number; name: string; price: string };
}

interface MappableOrder {
  id: string;
  status: OrderStatus;
  createdAt: Date;
  updatedAt: Date;
  takenBy?: { id: string; name: string } | null;
  statusHistory: OrderHistoryRow[];
  orderItems: OrderItemRow[];
}

/**
 * Shapes a persisted order for the dashboard. `orders.status` is the single
 * source of truth for the current state; status history is only the timeline
 * (multiple rows can share a timestamp when written in one transaction).
 */
export function mapOrder(order: MappableOrder): DashboardOrderView {
  const { orderItems, statusHistory: rawHistory, takenBy, ...orderFields } = order;
  let statusHistory: OrderHistoryRow[] = [...rawHistory].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  if (statusHistory.length === 0) {
    statusHistory = [
      {
        status: order.status,
        createdAt: order.createdAt,
        id: '',
        orderId: order.id,
        updatedAt: order.updatedAt,
      },
    ];
  }

  return {
    order: {
      ...orderFields,
      status: order.status,
      statusHistory,
      takenBy: takenBy ?? null,
    } as unknown as DashboardOrderView['order'],
    items: orderItems.map(({ product: { id, name, price }, quantity }) => ({
      id,
      name,
      quantity,
      subtotal: ((Math.round(parseFloat(price) * 100) * quantity) / 100).toFixed(2),
    })),
  };
}
