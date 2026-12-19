export type StockStatus = 'out' | 'low' | 'normal';

/**
 * Single stock-status classifier: `out` at zero, `low` at/below threshold,
 * otherwise `normal` (see GLOSSARY.md § Inventory). Pure and client-safe so UI
 * surfaces can share the same classification without pulling server modules.
 */
export function getStockStatus(quantity: number, minThreshold: number): StockStatus {
  if (quantity === 0) return 'out';
  if (quantity <= minThreshold) return 'low';
  return 'normal';
}
