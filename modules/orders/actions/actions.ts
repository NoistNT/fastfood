'use server';

import { getTranslations } from 'next-intl/server';

import { requireDeliveryRole } from '@/lib/auth/guards';
import { assertDemoActionLimit } from '@/lib/demo-guard';
import { isValidStatus } from '@/modules/orders/helpers';
import { assertOperationalOrderAccess } from '@/modules/orders/operational-guard';
import { PAYMENT_STATUS, type OrderStatus, type PaymentStatus } from '@/modules/orders/types';
import {
  assignDeliveryDriver as assignOrderDeliveryDriver,
  changeDeliveryFee,
  changeOrderStatus,
  changePaymentStatus,
  completeDelivery,
  type OrderWriteFailure,
} from '@/modules/orders/writes';

type OrderErrorMessageKey =
  | 'orderNotFound'
  | 'invalidTransition'
  | 'deliveryFeeRequired'
  | 'deliveryDriverRequired'
  | 'deliveryDriverInvalid'
  | 'assignmentNotDelivery'
  | 'assignmentLocked'
  | 'notAssignedToDriver'
  | 'unauthorized'
  | 'invalidDeliveryFee'
  | 'deliveryFeeLocked';

const FAILURE_MESSAGE_KEYS: Record<
  Exclude<OrderWriteFailure, 'writeFailed'>,
  OrderErrorMessageKey
> = {
  orderNotFound: 'orderNotFound',
  invalidTransition: 'invalidTransition',
  deliveryFeeRequired: 'deliveryFeeRequired',
  deliveryDriverRequired: 'deliveryDriverRequired',
  deliveryDriverInvalid: 'deliveryDriverInvalid',
  assignmentNotDelivery: 'assignmentNotDelivery',
  assignmentLocked: 'assignmentLocked',
  notAssignedToDriver: 'notAssignedToDriver',
  unauthorized: 'unauthorized',
  invalidDeliveryFee: 'invalidDeliveryFee',
  deliveryFeeLocked: 'deliveryFeeLocked',
};

export const updateStatus = async (orderId: string, newStatus: OrderStatus) => {
  const user = await assertOperationalOrderAccess();
  await assertDemoActionLimit();
  const t = await getTranslations('Features.orders.errors');
  if (!isValidStatus(newStatus)) throw new Error(t('invalidStatus'));

  const result = await changeOrderStatus({ orderId, newStatus, actorId: user.id });
  if (!result.ok) {
    if (result.reason === 'writeFailed') {
      throw new Error(t('updateStatusError', { orderId }));
    }
    throw new Error(t(FAILURE_MESSAGE_KEYS[result.reason]));
  }
  return { success: true };
};

export const assignDeliveryDriver = async (orderId: string, driverId: string | null) => {
  await assertOperationalOrderAccess();
  await assertDemoActionLimit();
  const t = await getTranslations('Features.orders.errors');

  const result = await assignOrderDeliveryDriver({ orderId, driverId });
  if (!result.ok) {
    if (result.reason === 'writeFailed') {
      throw new Error(t('updateStatusError', { orderId }));
    }
    throw new Error(t(FAILURE_MESSAGE_KEYS[result.reason]));
  }
  return { success: true };
};

export const markOrderDelivered = async (orderId: string) => {
  const guard = await requireDeliveryRole();
  const t = await getTranslations('Features.orders.errors');
  if (!guard.ok) throw new Error(t('unauthorized'));
  await assertDemoActionLimit();

  const result = await completeDelivery({ orderId, driverId: guard.user.id });
  if (!result.ok) {
    if (result.reason === 'writeFailed') {
      throw new Error(t('updateStatusError', { orderId }));
    }
    throw new Error(t(FAILURE_MESSAGE_KEYS[result.reason]));
  }
  return { success: true };
};

export const updatePaymentStatus = async (orderId: string, paymentStatus: PaymentStatus) => {
  const user = await assertOperationalOrderAccess();
  await assertDemoActionLimit();
  const t = await getTranslations('Features.orders.errors');
  if (!Object.values(PAYMENT_STATUS).includes(paymentStatus)) {
    throw new Error(t('invalidPaymentStatus'));
  }

  const result = await changePaymentStatus({
    orderId,
    paymentStatus,
    actorId: user.id,
  });
  if (!result.ok) {
    if (result.reason === 'writeFailed') {
      throw new Error(t('updatePaymentError', { orderId }));
    }
    throw new Error(t(FAILURE_MESSAGE_KEYS[result.reason]));
  }
  return { success: true };
};

export const updateDeliveryFee = async (orderId: string, deliveryFee: string | null) => {
  await assertOperationalOrderAccess();
  await assertDemoActionLimit();
  const t = await getTranslations('Features.orders.errors');

  const result = await changeDeliveryFee({ orderId, deliveryFee });
  if (!result.ok) {
    if (result.reason === 'writeFailed') {
      throw new Error(t('updateStatusError', { orderId }));
    }
    throw new Error(t(FAILURE_MESSAGE_KEYS[result.reason]));
  }
  return { success: true, deliveryFee: result.deliveryFee, total: result.total };
};
