/**
 * Canonical phone normalization for person deduplication.
 * Strips every non-digit character so '+54 9 11 2345-6789' and
 * '549112345 6789' collapse to the same identity key.
 */
export function normalizePhoneNumber(value: string | null | undefined): string {
  if (!value) return '';
  return value.replace(/\D+/g, '');
}

/** Display formatter for known Argentine mobile numbers; unknown shapes pass through. */
export function formatPhoneNumber(value: string | null | undefined): string {
  if (!value) return '';
  const digits = value.replace(/\D+/g, '');
  if (digits.length === 13 && digits.startsWith('549')) {
    return `+54 9 ${digits.slice(3, 5)} ${digits.slice(5, 9)}-${digits.slice(9)}`;
  }
  if (digits.length === 11 && digits.startsWith('54')) {
    return `+54 ${digits.slice(2, 4)} ${digits.slice(4, 8)}-${digits.slice(8)}`;
  }
  return value;
}
