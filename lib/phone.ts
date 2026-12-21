/**
 * Canonical phone normalization for person deduplication.
 * Strips every non-digit character so '+54 9 11 2345-6789' and
 * '549112345 6789' collapse to the same identity key.
 */
export function normalizePhoneNumber(value: string | null | undefined): string {
  if (!value) return '';
  return value.replace(/\D+/g, '');
}

/**
 * Fork-neutral display formatter: groups digits in threes with spaces without
 * assuming a country code or national pattern. Unknown/short values pass through.
 */
export function formatPhoneNumber(value: string | null | undefined): string {
  if (!value) return '';
  const digits = value.replace(/\D+/g, '');
  if (digits.length <= 4) return value.trim();
  const groups: string[] = [];
  for (let end = digits.length; end > 0; end -= 3) {
    groups.unshift(digits.slice(Math.max(0, end - 3), end));
  }
  return groups.join(' ');
}
