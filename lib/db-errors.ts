function hasPgErrorCode(error: unknown, code: string): boolean {
  let current: unknown = error;
  for (let depth = 0; current && depth < 4; depth += 1) {
    if ((current as { code?: string }).code === code) return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/** Detects PostgreSQL unique-violation errors across driver wrapper layers. */
export function isUniqueViolation(error: unknown): boolean {
  return hasPgErrorCode(error, '23505');
}

/** Detects PostgreSQL foreign-key-violation errors across driver wrapper layers. */
export function isForeignKeyViolation(error: unknown): boolean {
  return hasPgErrorCode(error, '23503');
}
