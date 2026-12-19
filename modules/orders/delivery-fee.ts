import { isValidMoney, MONEY_PATTERN } from '@/lib/validation';

/** Validates a delivery fee against the numeric(10,2) column (max 99,999,999.99). */
export const DELIVERY_FEE_PATTERN = MONEY_PATTERN;

export function isValidDeliveryFee(value: string): boolean {
  return isValidMoney(value);
}
