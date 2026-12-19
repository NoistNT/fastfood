import {
  ORDER_STATUS,
  ORDER_TYPE,
  type DashboardOrderView,
  type OrderActor,
  type OrderDetailsData,
  type OrderPaymentHistoryView,
  type OrderStatus,
  type OrderStatusHistoryView,
  type OrderType,
  type PaymentStatus,
} from '@/modules/orders/types';

const statusTransitions: Record<OrderStatus, OrderStatus[]> = {
  [ORDER_STATUS.PENDING]: [ORDER_STATUS.PREPARING, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PREPARING]: [ORDER_STATUS.READY, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.READY]: [ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.COMPLETED]: [],
  [ORDER_STATUS.CANCELLED]: [],
};

export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  [ORDER_STATUS.PENDING]: ORDER_STATUS.PREPARING,
  [ORDER_STATUS.PREPARING]: ORDER_STATUS.READY,
  [ORDER_STATUS.READY]: ORDER_STATUS.COMPLETED,
};

export const canTransition = (currentStatus: OrderStatus, newStatus: OrderStatus) =>
  statusTransitions[currentStatus].includes(newStatus);

export const canCancel = (status: OrderStatus) => canTransition(status, ORDER_STATUS.CANCELLED);

export const isTerminalStatus = (status: OrderStatus) =>
  status === ORDER_STATUS.COMPLETED || status === ORDER_STATUS.CANCELLED;

interface NextStatusOrder {
  status: OrderStatus;
  orderType: OrderType;
  deliveryFee: string | null;
  deliveredBy: OrderActor | null | undefined;
}

export interface NextStatusRequirements {
  nextStatus: OrderStatus | undefined;
  needsFee: boolean;
  needsDriver: boolean;
}

export function getNextStatusRequirements(order: NextStatusOrder): NextStatusRequirements {
  const nextStatus = NEXT_STATUS[order.status];
  const isDelivery = order.orderType === ORDER_TYPE.DELIVERY;
  const needsFee =
    isDelivery &&
    order.deliveryFee === null &&
    (nextStatus === ORDER_STATUS.READY || nextStatus === ORDER_STATUS.COMPLETED);
  const needsDriver = isDelivery && nextStatus === ORDER_STATUS.COMPLETED && !order.deliveredBy;
  return { nextStatus, needsFee, needsDriver };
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

export const validateData = <T>(
  schema: {
    safeParse: (data: unknown) => {
      data?: T;
      error?: { issues: { message: string }[] };
      success: boolean;
    };
  },
  data: unknown
): T => {
  const { data: validatedData, error, success } = schema.safeParse(data);

  if (!success) throw new Error(error?.issues[0].message ?? 'Invalid data', { cause: error });

  return validatedData as T;
};
