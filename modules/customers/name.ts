/**
 * Customer names are stored lowercase: trim, collapse whitespace, NFC
 * normalize, and lowercase. Display code wraps them in `formatCustomerName`.
 */
export function normalizeCustomerName(value: string): string {
  return value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Display form for a stored customer name: Title Case each word (first letter
 * of every letter/digit run uppercase, the rest lowercase). Hyphens,
 * apostrophes, and punctuation act as word boundaries.
 */
export function formatCustomerName(value: string): string {
  return normalizeCustomerName(value).replace(/[\p{L}\p{N}]+/gu, (word) => {
    const [first = '', ...rest] = Array.from(word);
    return `${first.toUpperCase()}${rest.join('')}`;
  });
}
