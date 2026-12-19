/**
 * Shared request validation helpers: money strings bounded to PostgreSQL
 * numeric(10,2), strict positive integer ids, and safe JSON parsing.
 */

// Money validation/arithmetic lives in the money module; re-exported here for
// existing API/validation callers.
export { isValidMoney, isValidPositiveMoney, MONEY_PATTERN, moneyToCents } from '@/lib/money';

/** Largest value PostgreSQL's serial/int4 columns can hold. */
export const MAX_INT4 = 2_147_483_647;

/** Maximum absolute manual stock adjustment per request (API + UI share this bound). */
export const MAX_INVENTORY_ADJUSTMENT = 1_000_000;

/** Strict path-param id parsing: positive integer within int4 range, no prefix/garbage. */
export function parsePositiveIntId(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id <= MAX_INT4 ? id : null;
}

export type JsonBodyResult = { ok: true; body: unknown } | { ok: false };

/** Parses a JSON body without collapsing valid JSON `null` into malformed. */
export async function tryParseJsonBody(request: Request): Promise<JsonBodyResult> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false };
  }
}

/** Returns the parsed JSON body, or null when malformed or JSON `null`. */
export async function parseJsonBody(request: Request): Promise<unknown | null> {
  const result = await tryParseJsonBody(request);
  return result.ok ? result.body : null;
}
