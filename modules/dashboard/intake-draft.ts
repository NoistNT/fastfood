export const INTAKE_DRAFT_KEY_PREFIX = 'fastfood.intake.draft.v1.';
const LEGACY_INTAKE_DRAFT_KEY = 'fastfood.intake.draft.v1';

export function intakeDraftKey(userId: string): string {
  return `${INTAKE_DRAFT_KEY_PREFIX}${userId}`;
}

export function clearIntakeDrafts(storage?: Pick<Storage, 'key' | 'removeItem' | 'length'>): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.sessionStorage : undefined);
  if (!target) return;
  try {
    const keys: string[] = [];
    for (let index = 0; index < target.length; index += 1) {
      const key = target.key(index);
      if (key === LEGACY_INTAKE_DRAFT_KEY || key?.startsWith(INTAKE_DRAFT_KEY_PREFIX)) {
        keys.push(key);
      }
    }
    keys.forEach((key) => target.removeItem(key));
  } catch {
    // Storage may be unavailable (private mode).
  }
}
