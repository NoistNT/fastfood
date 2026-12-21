import { describe, expect, it } from 'vitest';

import { clearIntakeDrafts, intakeDraftKey } from '@/modules/dashboard/intake-draft';

function fakeStorage(initial: Record<string, string>) {
  const entries = new Map(Object.entries(initial));
  return {
    get length() {
      return entries.size;
    },
    key(index: number) {
      return [...entries.keys()][index] ?? null;
    },
    removeItem(key: string) {
      entries.delete(key);
    },
    has(key: string) {
      return entries.has(key);
    },
  };
}

describe('intake draft storage', () => {
  it('builds a per-user draft key', () => {
    expect(intakeDraftKey('u1')).toBe('fastfood.intake.draft.v1.u1');
    expect(intakeDraftKey('u2')).not.toBe(intakeDraftKey('u1'));
  });

  it('clears current per-user drafts and legacy unscoped drafts without touching other storage', () => {
    const storage = fakeStorage({
      'fastfood.intake.draft.v1': '{"legacy":true}',
      'fastfood.intake.draft.v1.u1': '{"values":{}}',
      'fastfood.intake.draft.v1.u2': '{"values":{}}',
      'other.key': 'keep',
    });

    clearIntakeDrafts(storage);

    expect(storage.has('fastfood.intake.draft.v1')).toBe(false);
    expect(storage.has('fastfood.intake.draft.v1.u1')).toBe(false);
    expect(storage.has('fastfood.intake.draft.v1.u2')).toBe(false);
    expect(storage.has('other.key')).toBe(true);
  });
});
