/** Detects a PostgreSQL error code across driver wrapper layers. */
function isPgErrorCode(error: unknown, code: string): boolean {
  let current: unknown = error;
  for (let depth = 0; current && depth < 4; depth += 1) {
    if ((current as { code?: string }).code === code) return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/** Detects PostgreSQL unique-violation errors across driver wrapper layers. */
export function isUniqueViolation(error: unknown): boolean {
  return isPgErrorCode(error, '23505');
}

/** Detects PostgreSQL foreign-key-violation errors across driver wrapper layers. */
export function isForeignKeyViolation(error: unknown): boolean {
  return isPgErrorCode(error, '23503');
}

/**
 * Detects the guard failure used to abort and roll back a guarded
 * `db.batch()` transaction when a locked row no longer matches the snapshot.
 * Only the customer write-guard SQL (`modules/customers/write-guards.ts`)
 * divides by a verified-row count, so SQLSTATE 22012 identifies its abort.
 */
export function isWriteConflictAbort(error: unknown): boolean {
  return isPgErrorCode(error, '22012');
}
