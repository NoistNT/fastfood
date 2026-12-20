import type { SafeUser, UserWithRoles } from '@/types/auth';

import { beforeEach, describe, expect, it, vi } from 'vitest';

const dbState = vi.hoisted(() => ({
  rows: [] as unknown[],
  calls: [] as { selection?: unknown; where?: unknown; limit?: number }[],
}));

vi.mock('@/db/drizzle', () => ({
  db: {
    select: (selection?: unknown) => {
      const call: { selection?: unknown; where?: unknown; limit?: number } = { selection };
      dbState.calls.push(call);
      const builder: Record<string, unknown> = {};
      builder.from = () => builder;
      builder.leftJoin = () => builder;
      builder.innerJoin = () => builder;
      builder.where = (where: unknown) => {
        call.where = where;
        return builder;
      };
      builder.limit = (limit: number) => {
        call.limit = limit;
        return builder;
      };
      builder.then = (
        resolve: (rows: unknown[]) => unknown,
        reject: (reason: unknown) => unknown
      ) => Promise.resolve(dbState.rows).then(resolve, reject);
      return builder;
    },
  },
}));

vi.mock('@/lib/auth/password', () => ({
  verifyPassword: vi.fn(),
}));

import { verifyPassword } from '@/lib/auth/password';
import {
  findAccountStatusById,
  findActiveAccountIdByEmail,
  findActiveLoginAccountByEmail,
  findActiveUserWithRoles,
  isEmailTaken,
  normalizeEmail,
  toSafeUser,
} from '@/lib/auth/identity';
import { identityRow } from '@/test/utils/identity-fixtures';
import { sqlWalk } from '@/test/utils/sql-helpers';

const mockVerifyPassword = vi.mocked(verifyPassword);

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const updatedAt = new Date('2026-01-01T00:00:00.000Z');
const safeUser: SafeUser = {
  id: 'u1',
  name: 'Sam',
  email: 'sam@example.com',
  lastLoginAt: null,
  deletedAt: null,
  createdAt,
  updatedAt,
};

beforeEach(() => {
  vi.clearAllMocks();
  dbState.rows = [];
  dbState.calls.length = 0;
});

describe('findActiveUserWithRoles', () => {
  it('resolves an active account with fresh roles and a session-safe projection', async () => {
    dbState.rows = [
      identityRow({ id: 'u1' }, { id: 1, name: 'admin', description: 'Administrator' }),
      identityRow({ id: 'u1' }, { id: 2, name: 'staff', description: null }),
    ];

    const result = await findActiveUserWithRoles('u1');

    expect(result).toEqual({
      ...safeUser,
      roles: [
        { id: 1, name: 'admin', description: 'Administrator' },
        { id: 2, name: 'staff', description: null },
      ],
    });
    expect(result).not.toHaveProperty('passwordHash');
    expect(dbState.calls[0].selection).not.toHaveProperty('passwordHash');
    const where = sqlWalk(dbState.calls[0].where);
    expect(where.text).toContain('deleted_at');
    expect(where.values).toContain('u1');
  });

  it('returns an active user with no roles as an empty role array', async () => {
    dbState.rows = [identityRow({ id: 'u1' })];

    const result = await findActiveUserWithRoles('u1');

    expect(result).toEqual({ ...safeUser, roles: [] });
  });

  it('returns null when the active-account lookup matches nothing', async () => {
    await expect(findActiveUserWithRoles('u1')).resolves.toBeNull();
  });
});

describe('findActiveLoginAccountByEmail', () => {
  it('matches active accounts case-insensitively and verifies credentials privately', async () => {
    dbState.rows = [
      identityRow({ id: 'u1' }, { id: 1, name: 'admin', description: 'Administrator' }),
    ];
    mockVerifyPassword.mockResolvedValue(true);

    const account = await findActiveLoginAccountByEmail('  Sam@Example.COM ');

    expect(account?.user).toEqual(safeUser);
    expect(account?.user).not.toHaveProperty('passwordHash');
    expect(account).not.toHaveProperty('passwordHash');
    const selection = dbState.calls[0].selection as Record<string, unknown>;
    expect(selection).not.toHaveProperty('roleId');
    expect(selection).not.toHaveProperty('roleName');
    const where = sqlWalk(dbState.calls[0].where);
    expect(where.text).toMatch(/lower/i);
    expect(where.text).toContain('email');
    expect(where.text).toContain('deleted_at');
    expect(where.values).toContain('sam@example.com');
    expect(dbState.calls[0].limit).toBe(1);

    await expect(account?.verifyPassword('secret')).resolves.toBe(true);
    expect(mockVerifyPassword).toHaveBeenCalledWith('secret', 'stored-hash');
  });

  it('loads fresh roles after credentials pass and returns the session-safe projection', async () => {
    dbState.rows = [identityRow({ id: 'u1' })];
    const account = await findActiveLoginAccountByEmail('sam@example.com');
    dbState.rows = [{ roleId: 1, roleName: 'admin', roleDescription: 'Administrator' }];

    const result = await account?.loadUserWithRoles();

    expect(result).toEqual({
      ...safeUser,
      roles: [{ id: 1, name: 'admin', description: 'Administrator' }],
    });
    expect(result).not.toHaveProperty('passwordHash');
    expect(dbState.calls).toHaveLength(2);
    expect(dbState.calls[1].selection).not.toHaveProperty('passwordHash');
    const where = sqlWalk(dbState.calls[1].where);
    expect(where.values).toContain('u1');
  });

  it('returns null when no active account owns the email', async () => {
    await expect(findActiveLoginAccountByEmail('missing@example.com')).resolves.toBeNull();
  });

  it('rejects every password for record-only accounts without calling the hash verifier', async () => {
    dbState.rows = [identityRow({ id: 'u1', passwordHash: null })];

    const account = await findActiveLoginAccountByEmail('sam@example.com');

    await expect(account?.verifyPassword('secret')).resolves.toBe(false);
    expect(mockVerifyPassword).not.toHaveBeenCalled();
  });
});

describe('findActiveAccountIdByEmail', () => {
  it('matches active accounts case-insensitively with an id-only projection', async () => {
    dbState.rows = [{ id: 'user-1' }];

    await expect(findActiveAccountIdByEmail('  Sam@Example.COM ')).resolves.toBe('user-1');

    expect(Object.keys(dbState.calls[0].selection as object)).toEqual(['id']);
    const where = sqlWalk(dbState.calls[0].where);
    expect(where.text).toMatch(/lower/i);
    expect(where.text).toContain('email');
    expect(where.text).toContain('deleted_at');
    expect(where.values).toContain('sam@example.com');
    expect(dbState.calls[0].limit).toBe(1);
  });

  it('returns null when no active account owns the email', async () => {
    await expect(findActiveAccountIdByEmail('missing@example.com')).resolves.toBeNull();
  });
});

describe('findAccountStatusById', () => {
  it('resolves active account status and email without credential or role columns', async () => {
    dbState.rows = [identityRow({ id: 'staff-1', email: 'sam@example.com', deletedAt: null })];

    await expect(findAccountStatusById('staff-1')).resolves.toEqual({
      id: 'staff-1',
      email: 'sam@example.com',
      active: true,
    });

    const selection = dbState.calls[0].selection as Record<string, unknown>;
    expect(selection).not.toHaveProperty('passwordHash');
    expect(selection).not.toHaveProperty('roleId');
    const where = sqlWalk(dbState.calls[0].where);
    expect(where.text).not.toContain('deleted_at');
    expect(where.values).toContain('staff-1');
    expect(dbState.calls[0].limit).toBe(1);
  });

  it('reports deactivated accounts so callers can distinguish them from missing', async () => {
    dbState.rows = [
      identityRow({ id: 'staff-1', deletedAt: new Date('2026-01-03T00:00:00.000Z') }),
    ];

    await expect(findAccountStatusById('staff-1')).resolves.toMatchObject({ active: false });
  });

  it('returns null when the account does not exist', async () => {
    await expect(findAccountStatusById('missing')).resolves.toBeNull();
  });
});

describe('isEmailTaken', () => {
  it('checks email uniqueness case-insensitively across deactivated accounts', async () => {
    dbState.rows = [{ id: 'u1' }];

    await expect(isEmailTaken('  Sam@Example.COM ')).resolves.toBe(true);

    expect(Object.keys(dbState.calls[0].selection as object)).toEqual(['id']);
    const where = sqlWalk(dbState.calls[0].where);
    expect(where.text).toMatch(/lower/i);
    expect(where.text).toContain('email');
    expect(where.text).not.toContain('deleted_at');
    expect(where.values).toContain('sam@example.com');
    expect(dbState.calls[0].limit).toBe(1);

    dbState.rows = [];
    await expect(isEmailTaken('other@example.com')).resolves.toBe(false);
  });
});

describe('normalizeEmail', () => {
  it('trims and lowercases account emails', () => {
    expect(normalizeEmail('  Sam@Example.COM ')).toBe('sam@example.com');
  });
});

describe('toSafeUser', () => {
  it('returns only the session-safe fields and strips credential material', () => {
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
