'use client';

import type { DeliveryDriverOption } from '@/modules/orders/queries';
import type { OrderDetailsPatch, OrderStatus, PaymentStatus } from '@/modules/orders/types';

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
import { PAYMENT_STATUS } from '@/modules/orders/types';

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

  const reportError = (title: string, error: unknown) => {
    toast({
      title,
      description: error instanceof Error ? error.message : String(error),
      variant: 'destructive',
    });
  };

  const changeStatus = async (
    orderId: string,
    newStatus: OrderStatus,
    errorTitle: string
  ): Promise<boolean> => {
    try {
      setIsUpdating(true);
      await updateStatus(orderId, newStatus);
      onUpdated?.(orderId, { status: newStatus });
      router.refresh();
      return true;
    } catch (error) {
      reportError(errorTitle, error);
      return false;
    } finally {
      setIsUpdating(false);
    }
  };

  const togglePayment = async (
    orderId: string,
    currentPaymentStatus: PaymentStatus,
    errorTitle: string
  ): Promise<boolean> => {
    const nextPayment =
      currentPaymentStatus === PAYMENT_STATUS.PAID ? PAYMENT_STATUS.UNPAID : PAYMENT_STATUS.PAID;
    try {
      setIsUpdating(true);
      await updatePaymentStatus(orderId, nextPayment);
      onUpdated?.(orderId, { paymentStatus: nextPayment });
      router.refresh();
      return true;
    } catch (error) {
      reportError(errorTitle, error);
      return false;
    } finally {
      setIsUpdating(false);
    }
  };

  const saveDeliveryFee = async (
    orderId: string,
    feeInput: string,
    errorTitle: string
  ): Promise<DeliveryFeeResult | null> => {
    try {
      setIsFeeSaving(true);
      const result = await updateDeliveryFee(orderId, feeInput.trim() || null);
      onUpdated?.(orderId, { deliveryFee: result.deliveryFee, total: result.total });
      router.refresh();
      return { deliveryFee: result.deliveryFee, total: result.total };
    } catch (error) {
      reportError(errorTitle, error);
      return null;
    } finally {
      setIsFeeSaving(false);
    }
  };

  const changeDriver = async (
    orderId: string,
    driverId: string,
    errorTitle: string
  ): Promise<boolean> => {
    try {
      setIsDriverSaving(true);
      await assignDeliveryDriver(orderId, driverId || null);
      const driver = drivers.find((candidate) => candidate.id === driverId) ?? null;
      onUpdated?.(orderId, { deliveredBy: driver ? { id: driver.id, name: driver.name } : null });
      router.refresh();
      return true;
    } catch (error) {
      reportError(errorTitle, error);
      return false;
    } finally {
      setIsDriverSaving(false);
    }
  };

  const markDelivered = async (orderId: string, errorTitle: string): Promise<boolean> => {
    try {
      setDeliveringId(orderId);
      await markOrderDelivered(orderId);
      router.refresh();
      return true;
    } catch (error) {
      reportError(errorTitle, error);
      return false;
    } finally {
      setDeliveringId(null);
    }
  };

  return {
    isUpdating,
    isFeeSaving,
    isDriverSaving,
    busy: isUpdating || isFeeSaving || isDriverSaving,
    deliveringId,
    changeStatus,
    togglePayment,
    saveDeliveryFee,
    changeDriver,
    markDelivered,
  };
}
