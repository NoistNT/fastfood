'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';
import type {
  OrderDetailsPatch,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '@/modules/orders/types';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { toast } from '@/modules/core/hooks/use-toast';
import {
  assignDeliveryDriver,
  markOrderDelivered,
  updateDeliveryFee,
  updatePaymentStatus,
  updateStatus,
} from '@/modules/orders/actions/actions';
import { normalizePaymentMethodForStatus } from '@/modules/orders/helpers';

export interface UseOrderMutationsOptions {
  drivers?: DeliveryDriverOption[];
  onUpdated?: (id: string, patch: OrderDetailsPatch) => void;
}

export interface DeliveryFeeResult {
  deliveryFee: string | null;
  total: string;
}

/**
 * Shared client lifecycle for order mutations: calls the server action,
 * builds the optimistic board patch, refreshes server data, tracks busy state,
 * and surfaces destructive error toasts. Callers own only their local UI
 * (toasts on success, dialog opening, fee input state).
 */
export function useOrderMutations({ drivers = [], onUpdated }: UseOrderMutationsOptions = {}) {
  const router = useRouter();
  const [isUpdating, setIsUpdating] = useState(false);
  const [isFeeSaving, setIsFeeSaving] = useState(false);
  const [isDriverSaving, setIsDriverSaving] = useState(false);
  const [deliveringId, setDeliveringId] = useState<string | null>(null);

  const runMutation = async <T>(
    begin: () => void,
    end: () => void,
    action: () => Promise<T>,
    onSuccess: (result: T) => void,
    errorTitle: string
  ): Promise<T | null> => {
    try {
      begin();
      const result = await action();
      onSuccess(result);
      router.refresh();
      return result;
    } catch {
      toast({
        title: errorTitle,
        variant: 'destructive',
      });
      return null;
    } finally {
      end();
    }
  };

  const changeStatus = async (
    orderId: string,
    newStatus: OrderStatus,
    errorTitle: string
  ): Promise<boolean> =>
    (await runMutation(
      () => setIsUpdating(true),
      () => setIsUpdating(false),
      () => updateStatus(orderId, newStatus),
      () => onUpdated?.(orderId, { status: newStatus }),
      errorTitle
    )) !== null;

  const changePayment = async (
    orderId: string,
    paymentStatus: PaymentStatus,
    paymentMethod: PaymentMethod | null,
    errorTitle: string
  ): Promise<boolean> => {
    const normalizedMethod = normalizePaymentMethodForStatus(paymentStatus, paymentMethod);
    return (
      (await runMutation(
        () => setIsUpdating(true),
        () => setIsUpdating(false),
        () => updatePaymentStatus(orderId, paymentStatus, normalizedMethod),
        () => onUpdated?.(orderId, { paymentStatus, paymentMethod: normalizedMethod }),
        errorTitle
      )) !== null
    );
  };

  const saveDeliveryFee = async (
    orderId: string,
    feeInput: string,
    errorTitle: string
  ): Promise<DeliveryFeeResult | null> => {
    const result = await runMutation(
      () => setIsFeeSaving(true),
      () => setIsFeeSaving(false),
      () => updateDeliveryFee(orderId, feeInput.trim() || null),
      (saved) => onUpdated?.(orderId, { deliveryFee: saved.deliveryFee, total: saved.total }),
      errorTitle
    );
    return result ? { deliveryFee: result.deliveryFee, total: result.total } : null;
  };

  const changeDriver = async (
    orderId: string,
    driverId: string,
    errorTitle: string
  ): Promise<boolean> =>
    (await runMutation(
      () => setIsDriverSaving(true),
      () => setIsDriverSaving(false),
      () => assignDeliveryDriver(orderId, driverId || null),
      () => {
        const driver = drivers.find((candidate) => candidate.id === driverId) ?? null;
        onUpdated?.(orderId, { deliveredBy: driver ? { id: driver.id, name: driver.name } : null });
      },
      errorTitle
    )) !== null;

  const markDelivered = async (orderId: string, errorTitle: string): Promise<boolean> =>
    (await runMutation(
      () => setDeliveringId(orderId),
      () => setDeliveringId(null),
      () => markOrderDelivered(orderId),
      () => undefined,
      errorTitle
    )) !== null;

  return {
    isUpdating,
    isFeeSaving,
    isDriverSaving,
    busy: isUpdating || isFeeSaving || isDriverSaving,
    deliveringId,
    changeStatus,
    changePayment,
    saveDeliveryFee,
    changeDriver,
    markDelivered,
  };
}
