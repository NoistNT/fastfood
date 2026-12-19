/**
 * Privacy-bounded error logging. Server logs are the only trace we have when
 * the admins report a problem over WhatsApp, so errors must carry enough to
 * debug — but never personal data. Logging goes through this single choke
 * point: only an explicit allowlist of correlation IDs and safe error
 * class/code fields may leave the process; PII, messages, bodies, tokens, and
 * user agents are dropped.
 */

const SAFE_META_KEYS = new Set([
  'orderId',
  'ingredientId',
  'productId',
  'inventoryId',
  'alertId',
  'userId',
  'shortfallCount',
  'requested',
  'available',
  'limiter',
  'errorName',
  'errorCode',
]);

export type LogMeta = Record<string, string | number | boolean | null | undefined>;

/** Keeps only allowlisted safe metadata keys; everything else is dropped. */
export function sanitizeLogMeta(meta?: LogMeta): Record<string, string | number | boolean | null> {
  if (!meta) return {};
  const clean: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (!SAFE_META_KEYS.has(key)) {
      if (process.env.NODE_ENV === 'development') {
        console.warn(`[logError] dropped key outside allowlist: ${key}`);
      }
      continue;
    }
    clean[key] = value ?? null;
  }
  return clean;
}

/** Keeps the legacy helper for callers that need a plain message string. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'non-error thrown';
}

/**
 * Extracts only the safe error class name and narrow code (e.g. PostgreSQL
 * error code) — never the raw message text, which can contain SQL detail or PII.
 */
export function errorMeta(error: unknown, meta: LogMeta = {}): LogMeta {
  const safe: LogMeta = { ...meta };
  if (error instanceof Error) {
    safe.errorName = error.name.slice(0, 80);
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' || typeof code === 'number') {
      safe.errorCode = String(code).slice(0, 40);
    }
  } else {
    safe.errorName = 'NonError';
  }
  return safe;
}

/** Logs a scoped, privacy-bounded error line. */
export function logError(scope: string, message: string, meta?: LogMeta): void {
  console.error(`[${scope}] ${message}`, sanitizeLogMeta(meta));
}
