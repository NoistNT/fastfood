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
 * Display formatter for UI phone labels. Argentine mobile numbers stored as
 * `54 9 <area> <number>` render as `+54 9 383 427-1234` (Buenos Aires `11`
 * uses its two-digit area code, e.g. `+54 9 11 5555-0001`); other values fall
 * back to neutral groups of three without assuming a country pattern.
 */
export function formatPhoneNumber(value: string | null | undefined): string {
  if (!value) return '';
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D+/g, '');
  if (digits.length === 13 && digits.startsWith('549')) {
    const national = digits.slice(3);
    const areaLength = national.startsWith('11') ? 2 : 3;
    const area = national.slice(0, areaLength);
    const local = national.slice(areaLength);
    const localDisplay = `${local.slice(0, areaLength === 2 ? 4 : 3)}-${local.slice(areaLength === 2 ? 4 : 3)}`;
    return `+54 9 ${area} ${localDisplay}`;
  }
  if (digits.length <= 4) return trimmed;
  const groups: string[] = [];
  for (let end = digits.length; end > 0; end -= 3) {
    groups.unshift(digits.slice(Math.max(0, end - 3), end));
  }
  return groups.join(' ');
}
