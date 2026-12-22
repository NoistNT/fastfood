import {
  ORDER_STATUS,
  ORDER_TYPE,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  type DashboardOrderView,
  type OrderActor,
  type OrderDetailsData,
  type OrderPaymentHistoryView,
  type OrderStatus,
  type OrderStatusHistoryView,
  type OrderType,
  type PaymentMethod,
  type PaymentStatus,
} from '@/modules/orders/types';

const statusTransitions: Record<OrderStatus, OrderStatus[]> = {
  [ORDER_STATUS.PENDING]: [ORDER_STATUS.PREPARING, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PREPARING]: [ORDER_STATUS.READY, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.READY]: [ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.COMPLETED]: [],
  [ORDER_STATUS.CANCELLED]: [],
};

/** Paid orders keep their chosen method; unpaid orders never carry one. */
export function normalizePaymentMethodForStatus(
  paymentStatus: PaymentStatus,
  paymentMethod: PaymentMethod | null | undefined
): PaymentMethod | null {
  if (paymentStatus !== PAYMENT_STATUS.PAID) return null;
  return paymentMethod === PAYMENT_METHOD.CASH || paymentMethod === PAYMENT_METHOD.TRANSFER
    ? paymentMethod
    : null;
}

/** True when a paid order lacks a valid Cash/Transfer method. */
export function isPaymentMethodMissingForStatus(
  paymentStatus: PaymentStatus,
  paymentMethod: unknown
): boolean {
  return (
    paymentStatus === PAYMENT_STATUS.PAID &&
    normalizePaymentMethodForStatus(paymentStatus, paymentMethod as PaymentMethod | null) === null
  );
}

export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  [ORDER_STATUS.PENDING]: ORDER_STATUS.PREPARING,
  [ORDER_STATUS.PREPARING]: ORDER_STATUS.READY,
  [ORDER_STATUS.READY]: ORDER_STATUS.COMPLETED,
};

export const canTransition = (currentStatus: OrderStatus, newStatus: OrderStatus) =>
  statusTransitions[currentStatus].includes(newStatus);

export const canCancel = (status: OrderStatus) => canTransition(status, ORDER_STATUS.CANCELLED);

export const TERMINAL_ORDER_STATUSES = [ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED] as const;

export const isTerminalStatus = (status: OrderStatus) =>
  (TERMINAL_ORDER_STATUSES as readonly OrderStatus[]).includes(status);

export interface DeliveryFeeBreakdown {
  showDelivery: boolean;
  /** Non-terminal orders still accept a fee edit. */
  deliveryFeePending: boolean;
  /** A visible delivery order that is missing its fee and can still receive one. */
  feePending: boolean;
}

/**
 * A non-cancelled delivery order that is still missing its fee. Completed
 * records remain visible as missing rather than fabricating a zero fee.
 */
export function isDeliveryFeePending(order: {
  orderType: OrderType;
  deliveryFee: string | null;
  status: OrderStatus;
}): boolean {
  return (
    order.orderType === ORDER_TYPE.DELIVERY &&
    order.deliveryFee === null &&
    order.status !== ORDER_STATUS.CANCELLED
  );
}

/** Shared visibility and pending-state rules for delivery fees across board and details. */
export function getDeliveryFeeBreakdown(order: {
  orderType: OrderType;
  deliveryFee: string | null;
  status: OrderStatus;
}): DeliveryFeeBreakdown {
  const terminal = isTerminalStatus(order.status);
  const showDelivery =
    order.orderType === ORDER_TYPE.DELIVERY && (order.deliveryFee !== null || !terminal);
  return {
    showDelivery,
    deliveryFeePending: !terminal,
    feePending: showDelivery && isDeliveryFeePending(order),
  };
}

export type OrderAgeKey = 'ageMinutes' | 'ageHours' | 'ageHoursMinutes';

/** Board cards flag orders waiting longer than this since they were placed. */
const STALE_ORDER_AGE_MINUTES = 120;

/** True when an order has been waiting past the stale-age threshold. */
export function isOrderAgeStale(createdAt: Date | string, nowMs: number): boolean {
  return nowMs - new Date(createdAt).getTime() > STALE_ORDER_AGE_MINUTES * 60_000;
}

export type OrderCardTier = 'small' | 'mediumItems' | 'mediumNote' | 'large';

/**
 * Snap-height tier for a board card from its collapsed ledger content:
 * small = at most two items without a note, mediumItems = three visible
 * items without a note (overflow optional), mediumNote = a note with at
 * most two visible items, large = a note with the full three-row ledger.
 */
export function getOrderCardTier(itemCount: number, hasNote: boolean): OrderCardTier {
  const visibleItems = Math.min(3, Math.max(0, itemCount));
  if (!hasNote) return visibleItems <= 2 ? 'small' : 'mediumItems';
  return visibleItems <= 2 ? 'mediumNote' : 'large';
}

/** Shared elapsed-age label for board cards and the details dialog. */
export function formatOrderAge(
  createdAt: Date | string,
  nowMs: number,
  t: (key: OrderAgeKey, values: Record<string, number>) => string
): string {
  const minutes = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 60_000));
  if (minutes < 60) return t('ageMinutes', { minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? t('ageHoursMinutes', { hours, minutes: rest }) : t('ageHours', { hours });
}

/** Latest recorded timestamp for a status transition, or null when absent. */
export function getLatestStatusTimestamp(
  statusHistory: OrderStatusHistoryView[],
  status: OrderStatus
): Date | null {
  let latest: Date | null = null;
  for (const entry of statusHistory) {
    if (entry.status !== status) continue;
    const timestamp = new Date(entry.createdAt);
    if (!latest || timestamp.getTime() > latest.getTime()) latest = timestamp;
  }
  return latest;
}

export function toOrderDetailsData(view: DashboardOrderView): OrderDetailsData {
  const { order } = view;
  return {
    id: order.id,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    status: order.status,
    source: order.source,
    orderType: order.orderType,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    contactName: order.contactName,
    contactPhone: order.contactPhone,
    deliveryAddress: order.deliveryAddress,
    deliveryDirections: order.deliveryDirections,
    deliveryNotes: order.deliveryNotes,
    notes: order.notes,
    createdAt: order.createdAt,
    takenBy: order.takenBy,
    deliveredBy: order.deliveredBy ?? null,
  };
}

export type OrderActivityEvent =
  | {
      kind: 'status';
      id: string;
      createdAt: Date;
      actor: OrderActor | null;
      status: OrderStatus;
    }
  | {
      kind: 'payment';
      id: string;
      createdAt: Date;
      actor: OrderActor | null;
      paymentStatus: PaymentStatus;
    };

export function mergeOrderActivity(
  statusHistory: OrderStatusHistoryView[],
  paymentHistory: OrderPaymentHistoryView[]
): OrderActivityEvent[] {
  return [
    ...statusHistory.map((entry) => ({
      kind: 'status' as const,
      id: entry.id || `${entry.status}-${new Date(entry.createdAt).getTime()}`,
      createdAt: new Date(entry.createdAt),
      actor: entry.changedBy,
      status: entry.status,
    })),
    ...paymentHistory.map((entry) => ({
      kind: 'payment' as const,
      id: entry.id,
      createdAt: new Date(entry.createdAt),
      actor: entry.changedBy,
      paymentStatus: entry.paymentStatus,
    })),
  ].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
}

export const isValidStatus = (status: string): status is OrderStatus => {
  return Object.values(ORDER_STATUS).includes(status as OrderStatus);
};
