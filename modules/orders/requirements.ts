import { NEXT_STATUS } from '@/modules/orders/helpers';
import {
  ORDER_STATUS,
  ORDER_TYPE,
  type OrderActor,
  type OrderStatus,
  type OrderType,
} from '@/modules/orders/types';

/** Non-terminal kitchen statuses; used by attention filters/counts. */
export const ACTIVE_ORDER_STATUSES = [
  ORDER_STATUS.PENDING,
  ORDER_STATUS.PREPARING,
  ORDER_STATUS.READY,
] as const;

/** Previous in-flight status per status, for Move back actions (order card and details). */
export const PREVIOUS_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  [ORDER_STATUS.PREPARING]: ORDER_STATUS.PENDING,
  [ORDER_STATUS.READY]: ORDER_STATUS.PREPARING,
};

/** Next statuses that require a delivery fee on delivery orders. */
export const DELIVERY_FEE_REQUIRED_NEXT_STATUSES = [
  ORDER_STATUS.READY,
  ORDER_STATUS.COMPLETED,
] as const;

/** Next statuses that require an assigned delivery driver on delivery orders. */
export const DELIVERY_DRIVER_REQUIRED_NEXT_STATUSES = [ORDER_STATUS.COMPLETED] as const;

export function deliveryFeeRequiredForStatus(status: OrderStatus): boolean {
  return (DELIVERY_FEE_REQUIRED_NEXT_STATUSES as readonly OrderStatus[]).includes(status);
}

export function deliveryDriverRequiredForStatus(status: OrderStatus): boolean {
  return (DELIVERY_DRIVER_REQUIRED_NEXT_STATUSES as readonly OrderStatus[]).includes(status);
}

export function isActiveOrderStatus(status: OrderStatus): boolean {
  return (ACTIVE_ORDER_STATUSES as readonly OrderStatus[]).includes(status);
}

export interface OrderRequirementSubject {
  status: OrderStatus;
  orderType: OrderType;
  deliveryFee: string | null;
  deliveredBy: OrderActor | null | undefined;
}

export interface OrderAttention {
  /** Non-terminal delivery order without a delivery fee (explicit `0.00` counts). */
  missingFee: boolean;
  /** Non-terminal delivery order without an assigned driver. */
  missingDriver: boolean;
}

/**
 * Early attention signal for delivery orders: flags missing fee or driver for
 * any non-terminal delivery order, even before the next kitchen step needs it
 * (a pending delivery without a driver still advances to preparing). Powers
 * dashboard attention counts/filters and order-details hints.
 */
export function getOrderAttention(order: OrderRequirementSubject): OrderAttention {
  const activeDelivery =
    order.orderType === ORDER_TYPE.DELIVERY && isActiveOrderStatus(order.status);
  return {
    missingFee: activeDelivery && order.deliveryFee === null,
    missingDriver: activeDelivery && !order.deliveredBy,
  };
}

export interface NextStepBlockers {
  nextStatus: OrderStatus | undefined;
  /** Moving to `nextStatus` is blocked by a missing delivery fee. */
  feeBlocksNextStep: boolean;
  /** Moving to `nextStatus` is blocked by a missing delivery driver. */
  driverBlocksNextStep: boolean;
  /** Any blocker prevents the next kitchen transition. */
  blocked: boolean;
}

/**
 * Transition blockers for the next kitchen status: delivery fee is required
 * to enter ready/completed, and a driver is required to enter completed.
 * Pickup and terminal orders never have blockers.
 */
export function getNextStepBlockers(order: OrderRequirementSubject): NextStepBlockers {
  const nextStatus = NEXT_STATUS[order.status];
  const isDelivery = order.orderType === ORDER_TYPE.DELIVERY;
  const feeBlocksNextStep =
    isDelivery &&
    nextStatus !== undefined &&
    deliveryFeeRequiredForStatus(nextStatus) &&
    order.deliveryFee === null;
  const driverBlocksNextStep =
    isDelivery &&
    nextStatus !== undefined &&
    deliveryDriverRequiredForStatus(nextStatus) &&
    !order.deliveredBy;
  return {
    nextStatus,
    feeBlocksNextStep,
    driverBlocksNextStep,
    blocked: feeBlocksNextStep || driverBlocksNextStep,
  };
}
