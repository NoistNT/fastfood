const FORMATTER_CACHE_LIMIT = 100;
const currencyFormatterCache = new Map<string, Intl.NumberFormat>();

/** numeric(10,2): at most 8 integer digits and 2 decimal places (99,999,999.99). */
export const MONEY_PATTERN = /^\d{1,8}(\.\d{1,2})?$/;

/** Thrown when a money amount is malformed or would exceed numeric(10,2). */
export class InvalidMoneyError extends Error {
  readonly value: string;

  constructor(value: string) {
    super(`Invalid money amount: ${value}`);
    this.name = 'InvalidMoneyError';
    this.value = value;
  }
}

/** Validates a numeric(10,2) money string (leading/trailing whitespace ignored). */
export function isValidMoney(value: string): boolean {
  return MONEY_PATTERN.test(value.trim());
}

/** Money string that is strictly greater than zero (catalog prices). */
export function isValidPositiveMoney(value: string): boolean {
  const cents = moneyToCents(value);
  return cents !== null && cents > 0;
}

/** Parses a valid numeric(10,2) string into integer cents, or null if invalid. */
export function moneyToCents(value: string): number | null {
  const trimmed = value.trim();
  if (!MONEY_PATTERN.test(trimmed)) return null;
  const [whole, fraction = ''] = trimmed.split('.');
  return Number(whole) * 100 + Number(`${fraction}00`.slice(0, 2));
}

const AGGREGATE_MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

/** Parses a column-bound or aggregate money string into safe integer cents. */
function aggregateMoneyToCents(value: string): number | null {
  const trimmed = value.trim();
  if (!AGGREGATE_MONEY_PATTERN.test(trimmed)) return null;
  const [whole, fraction = ''] = trimmed.split('.');
  const cents = Number(whole) * 100 + Number(`${fraction}00`.slice(0, 2));
  return Number.isSafeInteger(cents) ? cents : null;
}

/**
 * Strict cents parser for arithmetic: malformed or out-of-range amounts throw
 * rather than falling back to a float guess.
 */
export function requireMoneyToCents(value: string): number {
  const cents = moneyToCents(value);
  if (cents === null) throw new InvalidMoneyError(value);
  return cents;
}

/**
 * Formats non-negative integer cents as a canonical two-decimal string.
 * Aggregates may exceed the numeric(10,2) column bound and are still
 * representable in display strings; persisted order totals validate the bound
 * with `isValidMoney`.
 */
export function centsToMoney(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new InvalidMoneyError(String(cents));
  }
  const whole = Math.floor(cents / 100);
  const fraction = String(cents % 100).padStart(2, '0');
  return `${whole}.${fraction}`;
}

/** Normalizes a valid numeric(10,2) money string to two decimals (e.g. "10.5" -> "10.50"). */
export function normalizeMoney(value: string): string {
  return centsToMoney(requireMoneyToCents(value));
}

/** Computes a line subtotal (unit price × quantity) in integer cents. */
export function lineSubtotal(unitPrice: string, quantity: number): string {
  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new RangeError(`Invalid line item quantity: ${quantity}`);
  }
  return centsToMoney(requireMoneyToCents(unitPrice) * quantity);
}

/**
 * Sums money strings in integer cents. `null`/`undefined` represent an unset
 * optional amount (e.g. a delivery fee not detailed yet) and count as 0.00;
 * aggregate sums may exceed the numeric(10,2) column bound, while any present
 * malformed string throws instead of being silently coerced.
 */
export function sumMoney(values: ReadonlyArray<string | null | undefined>): string {
  let total = 0;
  for (const value of values) {
    if (value === null || value === undefined) continue;
    const cents = aggregateMoneyToCents(value);
    if (cents === null) throw new InvalidMoneyError(value);
    total += cents;
    if (!Number.isSafeInteger(total)) throw new InvalidMoneyError(value);
  }
  return centsToMoney(total);
}

/** Computes an order total from food subtotal + optional delivery fee. */
export function orderTotal(subtotal: string, deliveryFee: string | null): string {
  const total = sumMoney([subtotal, deliveryFee]);
  if (!isValidMoney(total)) throw new InvalidMoneyError(total);
  return total;
}

/** Delivery fee shares the numeric(10,2) money bound. */
export const DELIVERY_FEE_PATTERN = MONEY_PATTERN;

export function isValidDeliveryFee(value: string): boolean {
  return isValidMoney(value);
}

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
 * Display policy: malformed/non-finite values render as 0.00; arithmetic uses
 * the strict helpers above instead.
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
