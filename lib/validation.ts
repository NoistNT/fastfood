/**
 * Shared request validation helpers: money strings bounded to PostgreSQL
 * numeric(10,2), strict positive integer ids, and safe JSON parsing.
 */

/** numeric(10,2): at most 8 integer digits and 2 decimal places (99,999,999.99). */
export const MONEY_PATTERN = /^\d{1,8}(\.\d{1,2})?$/;

/** Largest value PostgreSQL's serial/int4 columns can hold. */
export const MAX_INT4 = 2_147_483_647;

/** Maximum absolute manual stock adjustment per request (API + UI share this bound). */
export const MAX_INVENTORY_ADJUSTMENT = 1_000_000;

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

/** Strict path-param id parsing: positive integer within int4 range, no prefix/garbage. */
export function parsePositiveIntId(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id <= MAX_INT4 ? id : null;
}

/** Returns the parsed JSON body, or null when the request body is malformed. */
export async function parseJsonBody(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
