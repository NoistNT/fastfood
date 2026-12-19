// Compatibility facade: delivery-fee validation shares the money module's
// numeric(10,2) rules.
export { DELIVERY_FEE_PATTERN, isValidDeliveryFee } from '@/lib/money';
