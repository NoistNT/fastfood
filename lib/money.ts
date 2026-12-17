/**
 * Formats a money string/number with the fork-level currency (defaults USD).
 * Money columns stay numeric strings end-to-end; this is display-only.
 */
export function formatMoney(value: string | number): string {
  const amount = typeof value === 'number' ? value : parseFloat(value);
  const safe = Number.isFinite(amount) ? amount : 0;
  const currency = process.env.NEXT_PUBLIC_CURRENCY ?? 'USD';
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(safe);
  } catch {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(safe);
  }
}
