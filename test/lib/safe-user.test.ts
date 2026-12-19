import type { UserWithRoles } from '@/types/auth';

import { describe, expect, it } from 'vitest';

import { toSafeUser } from '@/lib/auth/safe-user';

describe('toSafeUser', () => {
  it('returns only the session-safe fields and strips credential material', () => {
    const createdAt = new Date('2026-01-01T00:00:00Z');
    const updatedAt = new Date('2026-01-02T00:00:00Z');
    const sessionUser = {
      id: 'user-1',
      name: 'Admin User',
      email: 'admin@example.com',
      passwordHash: 'secret-hash-must-not-leak',
      lastLoginAt: null,
      deletedAt: null,
      createdAt,
      updatedAt,
      roles: [{ id: 1, name: 'admin', description: 'Administrator' }],
    } as UserWithRoles & { passwordHash: string };

    const safe = toSafeUser(sessionUser);

    expect(safe).toEqual({
      id: 'user-1',
      name: 'Admin User',
      email: 'admin@example.com',
      lastLoginAt: null,
      deletedAt: null,
      createdAt,
      updatedAt,
      roles: [{ id: 1, name: 'admin', description: 'Administrator' }],
    });
    expect('passwordHash' in safe).toBe(false);
  });
});
