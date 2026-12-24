import type { Order, OrderStatusHistory, Product, NewOrder, NewOrderItem } from '@/types/db';
export type { Order, OrderStatusHistory, Product, NewOrder, NewOrderItem };

export const ORDER_STATUS = {
  PENDING: 'pending',
  PREPARING: 'preparing',
  READY: 'ready',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
} as const;

export const ORDER_TYPE = {
  PICKUP: 'pickup',
  DELIVERY: 'delivery',
} as const;

// Payments are collected in person: cash at handover or bank transfer to
// the business account. Online processing is intentionally not part of the app.
export const PAYMENT_METHOD = {
  CASH: 'cash',
  TRANSFER: 'transfer',
} as const;

export const PAYMENT_STATUS = {
  UNPAID: 'unpaid',
  PAID: 'paid',
} as const;

export const ORDER_SOURCE = {
  PHONE: 'phone',
  TEXT: 'text',
  WALK_IN: 'walk_in',
  OTHER: 'other',
} as const;

export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];
export type OrderType = (typeof ORDER_TYPE)[keyof typeof ORDER_TYPE];
export type PaymentMethod = (typeof PAYMENT_METHOD)[keyof typeof PAYMENT_METHOD];
export type PaymentStatus = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];
export type OrderSource = (typeof ORDER_SOURCE)[keyof typeof ORDER_SOURCE];

// View model for a product in an order context
export interface OrderProductView {
  id: Product['id'];
  name: Product['name'];
  quantity: number;
  unitPrice: string;
  subtotal: string;
}

export interface OrderActor {
  id: string;
  name: string;
}

export interface OrderStatusHistoryView extends OrderStatusHistory {
  changedBy: OrderActor | null;
}

export interface OrderPaymentHistoryView {
  id: string;
  orderId: string;
  paymentStatus: PaymentStatus;
  createdAt: Date;
  changedBy: OrderActor | null;
}

// View model for an order
export interface OrderView extends Order {
  statusHistory: OrderStatusHistoryView[];
  paymentHistory: OrderPaymentHistoryView[];
  takenBy: OrderActor | null;
  deliveredBy: OrderActor | null;
}

// View model for an order with its items (products)
export interface OrderWithProductsView {
  order: OrderView;
  items: OrderProductView[];
}

export type OrderNextStatus = OrderStatus | undefined;

// Type for the dashboard, which might have some extra properties
export type DashboardOrderView = OrderWithProductsView;

// Projection consumed by the order details dialog
export interface OrderDetailsData {
  id: string;
  subtotal: string;
  deliveryFee: string | null;
  total: string;
  status: OrderStatus;
  source: OrderSource;
  orderType: OrderType;
  paymentMethod: PaymentMethod | null;
  paymentStatus: PaymentStatus;
  contactName: string;
  contactPhone: string;
  deliveryAddress: string;
  deliveryDirections: string;
  deliveryNotes: string;
  notes: string;
  createdAt: Date;
  takenBy: OrderActor | null;
  deliveredBy: OrderActor | null;
}

export type OrderDetailsPatch = Partial<
  Pick<
    OrderDetailsData,
    | 'status'
    | 'paymentStatus'
    | 'paymentMethod'
    | 'deliveryFee'
    | 'deliveredBy'
    | 'subtotal'
    | 'total'
  >
>;

// Types for creating new orders
export interface NewOrderRequestItem {
  productId: NewOrderItem['productId'];
  quantity: NewOrderItem['quantity'];
}
