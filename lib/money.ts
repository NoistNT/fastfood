const FORMATTER_CACHE_LIMIT = 100;
const currencyFormatterCache = new Map<string, Intl.NumberFormat>();

function getCurrencyFormatter(
  currency: string,
  fractionDigits: number | undefined
): Intl.NumberFormat {
  const key = JSON.stringify([currency, fractionDigits ?? null]);
  const cached = currencyFormatterCache.get(key);
  if (cached) return cached;

  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    ...(fractionDigits === undefined
      ? {}
      : {
          minimumFractionDigits: fractionDigits,
          maximumFractionDigits: fractionDigits,
        }),
  });
  if (currencyFormatterCache.size >= FORMATTER_CACHE_LIMIT) {
    currencyFormatterCache.clear();
  }
  currencyFormatterCache.set(key, formatter);
  return formatter;
}

/**
 * Formats a money string/number with the fork-level currency (defaults USD).
 * Money columns stay numeric strings end-to-end; this is display-only.
 */
export function formatMoney(
  value: string | number,
  options: { fractionDigits?: number } = {}
): string {
  const amount = typeof value === 'number' ? value : parseFloat(value);
  const safe = Number.isFinite(amount) ? amount : 0;
  const currency = process.env.NEXT_PUBLIC_CURRENCY ?? 'USD';
  try {
    return getCurrencyFormatter(currency, options.fractionDigits).format(safe);
  } catch {
    return getCurrencyFormatter('USD', options.fractionDigits).format(safe);
  }
}
