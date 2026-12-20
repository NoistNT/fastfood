import { isValidDeliveryFee } from '@/lib/money';
import { normalizePhoneNumber } from '@/lib/phone';
import { ORDER_SOURCE, ORDER_TYPE, type OrderSource, type OrderType } from '@/modules/orders/types';

/** Field, quantity, and item limits shared by the intake form and server schemas. */
export const INTAKE_LIMITS = {
  customerName: 120,
  customerPhone: 40,
  text: 500,
  minQuantity: 1,
  maxQuantity: 99,
  maxItems: 50,
} as const;

export type CustomerMode = 'search' | 'create';
export type IntakeCustomerSelection = 'existing' | 'new' | 'missing' | 'conflict';

export function isCustomerMode(value: unknown): value is CustomerMode {
  return value === 'search' || value === 'create';
}

/**
 * Customer selection rule shared by the form's search/create mode and the
 * route's selected-customer/inline-customer payload pair.
 */
export function classifyIntakeCustomerSelection({
  hasSelectedCustomer,
  hasNewCustomer,
}: {
  hasSelectedCustomer: boolean;
  hasNewCustomer: boolean;
}): IntakeCustomerSelection {
  if (hasSelectedCustomer && hasNewCustomer) return 'conflict';
  if (!hasSelectedCustomer && !hasNewCustomer) return 'missing';
  return hasSelectedCustomer ? 'existing' : 'new';
}

/** Inline new-customer fields are active only in create mode without a selection. */
export function isNewCustomerSelection(
  customerMode: CustomerMode,
  hasSelectedCustomer: boolean
): boolean {
  return customerMode === 'create' && !hasSelectedCustomer;
}

/** Phone/text orders and all deliveries require a contact phone number. */
export function requiresPhone(source: OrderSource, orderType: OrderType): boolean {
  return (
    source === ORDER_SOURCE.PHONE ||
    source === ORDER_SOURCE.TEXT ||
    orderType === ORDER_TYPE.DELIVERY
  );
}

/** Normalized phone presence for inline/new customer contact details. */
export function hasPhoneNumber(value: string | null | undefined): boolean {
  return normalizePhoneNumber(value).length > 0;
}

export function isValidIntakeQuantity(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= INTAKE_LIMITS.minQuantity &&
    value <= INTAKE_LIMITS.maxQuantity
  );
}

export function isDeliveryOrder(orderType: OrderType): boolean {
  return orderType === ORDER_TYPE.DELIVERY;
}

/** Delivery orders always require a non-blank delivery address. */
export function isDeliveryAddressMissing(
  orderType: OrderType,
  deliveryAddress: string | null | undefined
): boolean {
  return isDeliveryOrder(orderType) && !deliveryAddress?.trim();
}

/** Delivery fee syntax shared by the form preview/schema and the server schema. */
export function isValidIntakeDeliveryFee(value: string): boolean {
  return isValidDeliveryFee(value.trim());
}
