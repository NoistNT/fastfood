/**
 * Server clock seam. Production uses the real wall clock; visual regression
 * runs pin `VISUAL_FIXED_NOW` so seeded relative timestamps and "today"
 * queries always render the same calendar day and times.
 */
const FIXED_NOW_ENV_KEY = 'VISUAL_FIXED_NOW';

export function getNow(): Date {
  const fixed = process.env[FIXED_NOW_ENV_KEY]?.trim();
  if (fixed) {
    const parsed = new Date(fixed);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}
