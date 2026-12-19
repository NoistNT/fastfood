import type {
  DashboardOrderView,
  OrderActor,
  OrderPaymentHistoryView,
  OrderStatus,
  OrderStatusHistoryView,
  PaymentStatus,
} from '@/modules/orders/types';

import { lineSubtotal } from '@/lib/money';

interface OrderHistoryRow {
  id: string;
  orderId: string;
  status: OrderStatus;
  changedById?: string;
  createdAt: Date;
  updatedAt: Date;
  changedBy?: OrderActor | null;
}

interface OrderPaymentHistoryRow {
  id: string;
  orderId: string;
  paymentStatus: PaymentStatus;
  createdAt: Date;
  changedBy?: OrderActor | null;
}

interface OrderItemRow {
  quantity: number;
  unitPrice: string;
  product: { id: number; name: string };
}

interface MappableOrder {
  id: string;
  status: OrderStatus;
  createdAt: Date;
  updatedAt: Date;
  takenBy?: OrderActor | null;
  deliveredBy?: OrderActor | null;
  statusHistory: OrderHistoryRow[];
  paymentHistory?: OrderPaymentHistoryRow[];
  orderItems: OrderItemRow[];
}

/**
 * Shapes a persisted order for the dashboard. `orders.status` is the single
 * source of truth for the current state; status history is only the timeline
 * (multiple rows can share a timestamp when written in one transaction).
 */
export function mapOrder(order: MappableOrder): DashboardOrderView {
  const {
    orderItems,
    statusHistory: rawHistory,
    paymentHistory: rawPaymentHistory,
    takenBy,
    deliveredBy,
    ...orderFields
  } = order;
  let statusHistory: OrderStatusHistoryView[] = [...rawHistory]
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map((row) => ({
      ...row,
      changedById: row.changedById ?? row.changedBy?.id ?? '',
      changedBy: row.changedBy ?? null,
    }));
  if (statusHistory.length === 0) {
    statusHistory = [
      {
        status: order.status,
        createdAt: order.createdAt,
        id: '',
        orderId: order.id,
        changedById: '',
        updatedAt: order.updatedAt,
        changedBy: null,
      },
    ];
  }
  const paymentHistory: OrderPaymentHistoryView[] = [...(rawPaymentHistory ?? [])]
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map((row) => ({
      ...row,
      changedBy: row.changedBy ?? null,
    }));

  return {
    order: {
      ...orderFields,
      status: order.status,
      statusHistory,
      paymentHistory,
      takenBy: takenBy ?? null,
      deliveredBy: deliveredBy ?? null,
    } as unknown as DashboardOrderView['order'],
    items: orderItems.map(({ product: { id, name }, quantity, unitPrice }) => ({
      id,
      name,
      quantity,
      subtotal: lineSubtotal(unitPrice, quantity),
    })),
  };
}
