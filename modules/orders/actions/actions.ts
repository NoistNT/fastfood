'use server';

import { getTranslations } from 'next-intl/server';

import { requireDeliveryRole, requireOperationalRole } from '@/lib/auth/guards';
import { assertDemoActionLimit } from '@/lib/demo-guard';
import { isValidStatus } from '@/modules/orders/helpers';
import { PAYMENT_STATUS, type OrderStatus, type PaymentStatus } from '@/modules/orders/types';
import {
  assignDeliveryDriver as assignOrderDeliveryDriver,
  changeDeliveryFee,
  changeOrderStatus,
  changePaymentStatus,
  completeDelivery,
} from '@/modules/orders/writes';

async function assertOperational() {
  const guard = await requireOperationalRole();
  if (!guard.ok) {
    const t = await getTranslations('Features.orders.errors');
    throw new Error(t('unauthorized'));
  }
  return guard.user;
}

export const updateStatus = async (orderId: string, newStatus: OrderStatus) => {
  const user = await assertOperational();
  await assertDemoActionLimit();
  const t = await getTranslations('Features.orders.errors');
  if (!isValidStatus(newStatus)) throw new Error(t('invalidStatus'));

  const result = await changeOrderStatus({ orderId, newStatus, actorId: user.id });
  if (!result.ok) {
    switch (result.reason) {
      case 'orderNotFound':
        throw new Error(t('orderNotFound'));
      case 'invalidTransition':
        throw new Error(t('invalidTransition'));
      case 'deliveryFeeRequired':
        throw new Error(t('deliveryFeeRequired'));
      case 'deliveryDriverRequired':
        throw new Error(t('deliveryDriverRequired'));
      case 'deliveryDriverInvalid':
        throw new Error(t('deliveryDriverInvalid'));
      default:
        throw new Error(t('updateStatusError', { orderId }));
    }
  }
  return { success: true };
};

export const assignDeliveryDriver = async (orderId: string, driverId: string | null) => {
  await assertOperational();
  await assertDemoActionLimit();
  const t = await getTranslations('Features.orders.errors');

  const result = await assignOrderDeliveryDriver({ orderId, driverId });
  if (!result.ok) {
    switch (result.reason) {
      case 'orderNotFound':
        throw new Error(t('orderNotFound'));
      case 'assignmentNotDelivery':
        throw new Error(t('assignmentNotDelivery'));
      case 'assignmentLocked':
        throw new Error(t('assignmentLocked'));
      case 'deliveryDriverInvalid':
        throw new Error(t('deliveryDriverInvalid'));
      default:
        throw new Error(t('updateStatusError', { orderId }));
    }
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
    switch (result.reason) {
      case 'unauthorized':
        throw new Error(t('unauthorized'));
      case 'orderNotFound':
        throw new Error(t('orderNotFound'));
      case 'notAssignedToDriver':
        throw new Error(t('notAssignedToDriver'));
      case 'assignmentNotDelivery':
        throw new Error(t('assignmentNotDelivery'));
      case 'deliveryFeeRequired':
        throw new Error(t('deliveryFeeRequired'));
      case 'invalidTransition':
        throw new Error(t('invalidTransition'));
      default:
        throw new Error(t('updateStatusError', { orderId }));
    }
  }
  return { success: true };
};

export const updatePaymentStatus = async (orderId: string, paymentStatus: PaymentStatus) => {
  const user = await assertOperational();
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
    switch (result.reason) {
      case 'orderNotFound':
        throw new Error(t('orderNotFound'));
      default:
        throw new Error(t('updatePaymentError', { orderId }));
    }
  }
  return { success: true };
};

export const updateDeliveryFee = async (orderId: string, deliveryFee: string | null) => {
  await assertOperational();
  await assertDemoActionLimit();
  const t = await getTranslations('Features.orders.errors');

  const result = await changeDeliveryFee({ orderId, deliveryFee });
  if (!result.ok) {
    switch (result.reason) {
      case 'orderNotFound':
        throw new Error(t('orderNotFound'));
      case 'invalidDeliveryFee':
        throw new Error(t('invalidDeliveryFee'));
      case 'deliveryFeeLocked':
        throw new Error(t('deliveryFeeLocked'));
      case 'deliveryFeeRequired':
        throw new Error(t('deliveryFeeRequired'));
      default:
        throw new Error(t('updateStatusError', { orderId }));
    }
  }
  return { success: true, deliveryFee: result.deliveryFee, total: result.total };
};
