/**
 * Shared request validation helpers: int4/inventory bounds, strict positive
 * integer ids, and safe JSON parsing.
 */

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

type JsonBodyResult = { ok: true; body: unknown } | { ok: false };

/** Parses a JSON body without collapsing valid JSON `null` into malformed. */
export async function tryParseJsonBody(request: Request): Promise<JsonBodyResult> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false };
  }
}
