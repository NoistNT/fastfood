import type { Role, SafeUser, User, UserWithRoles } from '@/types/auth';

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
  findActiveIdentityById,
  findActiveIdentityByEmail,
  findIdentityById,
  isEmailTaken,
  normalizeEmail,
  toSafeUser,
} from '@/lib/auth/identity';
import { sqlWalk } from '@/test/utils/sql-helpers';

const mockVerifyPassword = vi.mocked(verifyPassword);

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const updatedAt = new Date('2026-01-02T00:00:00.000Z');
const baseUser: User = {
  id: 'u1',
  name: 'Sam',
  email: 'sam@example.com',
  passwordHash: 'stored-hash',
  lastLoginAt: null,
  deletedAt: null,
  createdAt,
  updatedAt,
};
const safeUser: SafeUser = {
  id: 'u1',
  name: 'Sam',
  email: 'sam@example.com',
  lastLoginAt: null,
  deletedAt: null,
  createdAt,
  updatedAt,
};

function row(overrides: Partial<typeof baseUser> = {}, role: Partial<Role> | null = null) {
  return {
    ...baseUser,
    ...overrides,
    roleId: role?.id ?? null,
    roleName: role?.name ?? null,
    roleDescription: role?.description ?? null,
  };
}

describe('active identity lookup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbState.rows = [];
    dbState.calls.length = 0;
  });

  it('resolves an active account with fresh roles and a session-safe projection', async () => {
    dbState.rows = [
      row({}, { id: 1, name: 'admin', description: 'Administrator' }),
      row({}, { id: 2, name: 'staff', description: null }),
    ];

    const identity = await findActiveIdentityById('u1');

    expect(identity?.user).toEqual({
      ...safeUser,
      roles: [
        { id: 1, name: 'admin', description: 'Administrator' },
        { id: 2, name: 'staff', description: null },
      ],
    });
    expect(identity?.active).toBe(true);
    expect(identity?.user).not.toHaveProperty('passwordHash');
    expect(identity).not.toHaveProperty('passwordHash');
    const where = sqlWalk(dbState.calls[0].where);
    expect(where.text).toContain('deleted_at');
    expect(where.values).toContain('u1');
  });

  it('returns an active user with no roles as an empty role array', async () => {
    dbState.rows = [row()];

    const identity = await findActiveIdentityById('u1');

    expect(identity?.user).toEqual({ ...safeUser, roles: [] });
  });

  it('returns null when the active-account lookup matches nothing', async () => {
    await expect(findActiveIdentityById('u1')).resolves.toBeNull();
  });

  it('verifies passwords against the stored credential without exposing it', async () => {
    dbState.rows = [row()];
    mockVerifyPassword.mockResolvedValue(true);

    const identity = await findActiveIdentityById('u1');

    await expect(identity?.verifyPassword('secret')).resolves.toBe(true);
    expect(mockVerifyPassword).toHaveBeenCalledWith('secret', 'stored-hash');
  });

  it('rejects every password for record-only accounts without calling the hash verifier', async () => {
    dbState.rows = [row({ passwordHash: null })];

    const identity = await findActiveIdentityById('u1');

    await expect(identity?.verifyPassword('secret')).resolves.toBe(false);
    expect(mockVerifyPassword).not.toHaveBeenCalled();
  });
});

describe('account email lookup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbState.rows = [];
    dbState.calls.length = 0;
  });

  it('matches active accounts case-insensitively with one normalized lower(email) predicate', async () => {
    dbState.rows = [row({}, { id: 1, name: 'admin', description: null })];

    const identity = await findActiveIdentityByEmail('  Sam@Example.COM ');

    expect(identity?.user).toEqual({
      ...safeUser,
      roles: [{ id: 1, name: 'admin', description: null }],
    });
    const where = sqlWalk(dbState.calls[0].where);
    expect(where.text).toMatch(/lower/i);
    expect(where.text).toContain('email');
    expect(where.text).toContain('deleted_at');
    expect(where.values).toContain('sam@example.com');
  });

  it('returns null when no active account owns the email', async () => {
    await expect(findActiveIdentityByEmail('missing@example.com')).resolves.toBeNull();
  });

  it('projects only the matched account roles if duplicate email rows exist', async () => {
    dbState.rows = [
      row({ id: 'u1' }, { id: 1, name: 'admin', description: null }),
      row({ id: 'u2', name: 'Other' }, { id: 2, name: 'staff', description: null }),
    ];

    const identity = await findActiveIdentityByEmail('sam@example.com');

    expect(identity?.user.id).toBe('u1');
    expect(identity?.user.roles).toEqual([{ id: 1, name: 'admin', description: null }]);
  });
});

describe('account status and email uniqueness', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbState.rows = [];
    dbState.calls.length = 0;
  });

  it('resolves deactivated accounts by id so setup links can distinguish them from missing', async () => {
    dbState.rows = [row({ deletedAt: new Date('2026-01-03T00:00:00.000Z') })];

    const identity = await findIdentityById('u1');

    expect(identity?.active).toBe(false);
    expect(identity?.user.id).toBe('u1');
    const where = sqlWalk(dbState.calls[0].where);
    expect(where.text).not.toContain('deleted_at');
    expect(where.values).toContain('u1');
  });

  it('returns null when the account does not exist', async () => {
    await expect(findIdentityById('missing')).resolves.toBeNull();
  });

  it('checks email uniqueness case-insensitively across deactivated accounts', async () => {
    dbState.rows = [{ id: 'u1' }];

    await expect(isEmailTaken('  Sam@Example.COM ')).resolves.toBe(true);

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
