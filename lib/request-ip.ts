/**
 * Resolves the caller IP from request headers in a spoof-resistant way:
 * prefers the platform-provided `x-real-ip`, falls back to the first entry
 * of `x-forwarded-for`, then `x-vercel-forwarded-for`, and finally `127.0.0.1`.
 * On Vercel the ingress overwrites these headers so a client-supplied value
 * cannot bypass the counter key used by rate limiters.
 */
function firstNonEmptyEntry(value: string | null): string | null {
  if (!value) return null;
  for (const entry of value.split(',')) {
    const trimmed = entry.trim();
    if (trimmed) return trimmed;
  }
  return null;
}

export function getClientIp(request: { headers: { get(name: string): string | null } }): string {
  return (
    firstNonEmptyEntry(request.headers.get('x-real-ip')) ??
    firstNonEmptyEntry(request.headers.get('x-forwarded-for')) ??
    firstNonEmptyEntry(request.headers.get('x-vercel-forwarded-for')) ??
    '127.0.0.1'
  );
}
