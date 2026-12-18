/** Validates a delivery fee against the numeric(10,2) column (max 99,999,999.99). */
export const DELIVERY_FEE_PATTERN = /^\d{1,8}(\.\d{1,2})?$/;

export function isValidDeliveryFee(value: string): boolean {
  return DELIVERY_FEE_PATTERN.test(value.trim());
}
