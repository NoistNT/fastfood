'use server';

import { getTranslations } from 'next-intl/server';

import { requireDeliveryRole } from '@/lib/auth/guards';
import { assertDemoActionLimit } from '@/lib/demo-guard';
import { isValidStatus } from '@/modules/orders/helpers';
import { assertOperationalOrderAccess } from '@/modules/orders/operational-guard';
import {
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from '@/modules/orders/types';
import {
  assignOrderDeliveryDriver,
  changeDeliveryFee,
  changeOrderStatus,
  changePaymentStatus,
  completeDelivery,
  type OrderWriteFailure,
} from '@/modules/orders/writes';

async function writeFailureError(
  reason: OrderWriteFailure,
  orderId: string,
  writeErrorKey: 'updateStatusError' | 'updatePaymentError'
): Promise<Error> {
  const t = await getTranslations('Features.orders.errors');
  if (reason === 'writeFailed') {
    return new Error(t(writeErrorKey, { orderId }));
  }
  return new Error(t(reason));
}

export const updateStatus = async (orderId: string, newStatus: OrderStatus) => {
  const user = await assertOperationalOrderAccess();
  await assertDemoActionLimit();
  const t = await getTranslations('Features.orders.errors');
  if (!isValidStatus(newStatus)) throw new Error(t('invalidStatus'));

  const result = await changeOrderStatus({ orderId, newStatus, actorId: user.id });
  if (!result.ok) throw await writeFailureError(result.reason, orderId, 'updateStatusError');
  return { success: true };
};

export const assignDeliveryDriver = async (orderId: string, driverId: string | null) => {
  await assertOperationalOrderAccess();
  await assertDemoActionLimit();

  const result = await assignOrderDeliveryDriver({ orderId, driverId });
  if (!result.ok) throw await writeFailureError(result.reason, orderId, 'updateStatusError');
  return { success: true };
};

export const markOrderDelivered = async (orderId: string) => {
  const guard = await requireDeliveryRole();
  const t = await getTranslations('Features.orders.errors');
  if (!guard.ok) throw new Error(t('unauthorized'));
  await assertDemoActionLimit();

  const result = await completeDelivery({ orderId, driverId: guard.user.id });
  if (!result.ok) throw await writeFailureError(result.reason, orderId, 'updateStatusError');
  return { success: true };
};

export const updatePaymentStatus = async (
  orderId: string,
  paymentStatus: PaymentStatus,
  paymentMethod?: PaymentMethod | null
) => {
  const user = await assertOperationalOrderAccess();
  await assertDemoActionLimit();
  const t = await getTranslations('Features.orders.errors');
  if (!Object.values(PAYMENT_STATUS).includes(paymentStatus)) {
    throw new Error(t('invalidPaymentStatus'));
  }
  if (
    paymentStatus === PAYMENT_STATUS.PAID &&
    !Object.values(PAYMENT_METHOD).includes(paymentMethod as PaymentMethod)
  ) {
    throw new Error(t('paymentMethodRequired'));
  }

  const result = await changePaymentStatus({
    orderId,
    paymentStatus,
    paymentMethod: paymentStatus === PAYMENT_STATUS.PAID ? (paymentMethod ?? null) : null,
    actorId: user.id,
  });
  if (!result.ok) throw await writeFailureError(result.reason, orderId, 'updatePaymentError');
  return { success: true };
};

export const updateDeliveryFee = async (orderId: string, deliveryFee: string | null) => {
  await assertOperationalOrderAccess();
  await assertDemoActionLimit();

  const result = await changeDeliveryFee({ orderId, deliveryFee });
  if (!result.ok) throw await writeFailureError(result.reason, orderId, 'updateStatusError');
  return { success: true, deliveryFee: result.deliveryFee, total: result.total };
};
