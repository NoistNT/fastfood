// @vitest-environment node

import type { SafeUser, UserWithRoles } from '@/types/auth';

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  process.env.SESSION_SECRET = 'test-session-secret-that-is-long-enough-32';
  const cookieStore = { get: vi.fn() };
  // Fresh request-store object identities per simulated request; a Server
  // Action -> render handoff swaps only the cookies() store.
  let requestCookieStore = { get: cookieStore.get };
  let requestHeaders = {};
  return {
    cookieStore,
    cookies: vi.fn(async () => requestCookieStore),
    headers: vi.fn(async () => requestHeaders),
    newRequest() {
      requestCookieStore = { get: cookieStore.get };
      requestHeaders = {};
    },
    rotateCookieStore() {
      requestCookieStore = { get: cookieStore.get };
    },
    dbSelect: vi.fn(),
  };
});

vi.mock('next/headers', () => ({
  cookies: mocks.cookies,
  headers: mocks.headers,
}));

vi.mock('@/db/drizzle', () => ({
  db: { select: mocks.dbSelect },
}));

import { encrypt } from '@/lib/auth/session';
import { requireAdmin, requireDeliveryRole, requireOperationalRole } from '@/lib/auth/guards';
import { findActiveUserWithRoles } from '@/lib/auth/liveness';
import { generateCSRFToken, verifyCSRFToken } from '@/lib/csrf';

const safeUser: SafeUser = {
  id: 'u1',
  name: 'Sam',
  email: 'sam@example.com',
  lastLoginAt: null,
  deletedAt: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

function staleTokenUser(...roleNames: string[]): UserWithRoles {
  return {
    ...safeUser,
    roles: roleNames.map((name, index) => ({ id: index + 1, name, description: null })),
  };
}

async function signInWithToken(...roleNames: string[]) {
  mocks.newRequest();
  const token = await encrypt({
    user: staleTokenUser(...roleNames),
    expires: new Date(Date.now() + 60_000),
  });
  mocks.cookieStore.get.mockReturnValue({ value: token });
}

function mockDbUser(active: boolean, roleNames: string[] = []) {
  const rows = active
    ? roleNames.length > 0
      ? roleNames.map((roleName, index) => ({
          ...safeUser,
          roleId: index + 1,
          roleName,
          roleDescription: null,
        }))
      : [{ ...safeUser, roleId: null, roleName: null, roleDescription: null }]
    : [];
  const where = vi.fn().mockResolvedValue(rows);
  const leftJoin2 = vi.fn().mockReturnValue({ where });
  const leftJoin1 = vi.fn().mockReturnValue({ leftJoin: leftJoin2 });
  const from = vi.fn().mockReturnValue({ leftJoin: leftJoin1 });
  mocks.dbSelect.mockReturnValue({ from });
  return where;
}

function collectSqlText(node: unknown): string[] {
  const out: string[] = [];
  const seen = new Set<unknown>();
  const walk = (value: unknown) => {
    if (typeof value === 'string') {
      out.push(value);
      return;
    }
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }
    const record = value as Record<string, unknown>;
    if (Array.isArray(record.queryChunks)) walk(record.queryChunks);
    if ('value' in record) walk(record.value);
    if (typeof record.name === 'string') out.push(record.name);
  };
  walk(node);
  return out;
}

describe('findActiveUserWithRoles', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filters deactivated accounts and keeps passwordHash out of the projection', async () => {
    const where = mockDbUser(true, ['admin', 'staff']);

    const result = await findActiveUserWithRoles('u1');

    const selection = mocks.dbSelect.mock.calls[0][0] as Record<string, unknown>;
    expect(selection).not.toHaveProperty('passwordHash');
    expect(selection).toMatchObject({ id: expect.anything(), roleName: expect.anything() });

    const sqlText = collectSqlText(where.mock.calls[0][0]);
    expect(sqlText).toContain('deleted_at');
    expect(sqlText.some((chunk) => chunk.includes('is null'))).toBe(true);

    expect(result).toEqual({
      ...safeUser,
      roles: [
        { id: 1, name: 'admin', description: null },
        { id: 2, name: 'staff', description: null },
      ],
    });
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('returns null when the active-user query matches nothing', async () => {
    mockDbUser(false);
    await expect(findActiveUserWithRoles('u1')).resolves.toBeNull();
  });

  it('returns an active user with no roles as an empty role array', async () => {
    mockDbUser(true, []);
    const result = await findActiveUserWithRoles('u1');
    expect(result).toEqual({ ...safeUser, roles: [] });
  });
});

describe('requireOperationalRole', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.newRequest();
    mocks.cookieStore.get.mockReturnValue(undefined);
  });

  it('rejects anonymous callers as unauthorized without querying the DB', async () => {
    mocks.cookieStore.get.mockReturnValue(undefined);
    await expect(requireOperationalRole()).resolves.toEqual({ ok: false, reason: 'unauthorized' });
    expect(mocks.dbSelect).not.toHaveBeenCalled();
  });

  it('rejects a deactivated account even with a valid stale JWT', async () => {
    await signInWithToken('admin');
    mockDbUser(false);

    await expect(requireAdmin()).resolves.toEqual({ ok: false, reason: 'unauthorized' });
    await expect(requireOperationalRole()).resolves.toEqual({
      ok: false,
      reason: 'unauthorized',
    });
    await expect(requireDeliveryRole()).resolves.toEqual({ ok: false, reason: 'unauthorized' });
  });

  it('rejects civilians as forbidden', async () => {
    await signInWithToken('customer');
    mockDbUser(true, ['customer']);
    await expect(requireOperationalRole()).resolves.toEqual({ ok: false, reason: 'forbidden' });
  });

  it('admits staff and admin from fresh DB roles', async () => {
    await signInWithToken('staff');
    mockDbUser(true, ['staff']);
    const staffResult = await requireOperationalRole();
    expect(staffResult.ok).toBe(true);
    if (staffResult.ok) {
      expect(staffResult.user).toEqual({
        ...safeUser,
        roles: [{ id: 1, name: 'staff', description: null }],
      });
      expect(staffResult.user).not.toHaveProperty('passwordHash');
    }

    await signInWithToken('admin');
    mockDbUser(true, ['admin']);
    expect((await requireAdmin()).ok).toBe(true);
    expect((await requireOperationalRole()).ok).toBe(true);
  });

  it('keeps requireAdmin stricter than the operational guard', async () => {
    await signInWithToken('staff');
    mockDbUser(true, ['staff']);
    expect((await requireAdmin()).ok).toBe(false);
    expect((await requireOperationalRole()).ok).toBe(true);
  });

  it('rejects a demoted admin whose JWT still claims admin', async () => {
    await signInWithToken('admin');
    mockDbUser(true, ['staff']);

    await expect(requireAdmin()).resolves.toEqual({ ok: false, reason: 'forbidden' });
    const operational = await requireOperationalRole();
    expect(operational.ok).toBe(true);
    if (operational.ok) {
      expect(operational.user.roles.map((role) => role.name)).toEqual(['staff']);
    }
  });

  it('admits a newly promoted admin whose JWT only claims staff', async () => {
    await signInWithToken('staff');
    mockDbUser(true, ['admin']);

    expect((await requireAdmin()).ok).toBe(true);
  });

  it('fails closed when the account has no roles', async () => {
    await signInWithToken('admin');
    mockDbUser(true, []);

    await expect(requireAdmin()).resolves.toEqual({ ok: false, reason: 'forbidden' });
  });

  it('shares one liveness query across guards and CSRF verification in one request', async () => {
    await signInWithToken('admin');
    mockDbUser(true, ['admin']);

    const csrfToken = await generateCSRFToken();
    expect((await requireAdmin()).ok).toBe(true);
    expect((await requireOperationalRole()).ok).toBe(true);
    await expect(verifyCSRFToken(csrfToken)).resolves.toBe(true);

    expect(mocks.dbSelect).toHaveBeenCalledTimes(1);
  });

  it('verifies CSRF against a resolved user id without rereading the session', async () => {
    await signInWithToken('admin');
    mockDbUser(true, ['admin']);

    const csrfToken = await generateCSRFToken();
    expect(mocks.dbSelect).toHaveBeenCalledTimes(1);

    mocks.newRequest();
    mocks.cookieStore.get.mockReturnValue(undefined);
    await expect(verifyCSRFToken(csrfToken, safeUser.id)).resolves.toBe(true);
    expect(mocks.dbSelect).toHaveBeenCalledTimes(1);
  });

  it('shares one liveness query across an action guard and its follow-up render', async () => {
    await signInWithToken('admin');
    mockDbUser(true, ['admin']);

    expect((await requireAdmin()).ok).toBe(true);
    mocks.rotateCookieStore();
    expect((await requireOperationalRole()).ok).toBe(true);

    expect(mocks.dbSelect).toHaveBeenCalledTimes(1);
  });

  it('re-checks liveness on the next request after a role change', async () => {
    await signInWithToken('admin');
    mockDbUser(true, ['admin']);
    expect((await requireAdmin()).ok).toBe(true);
    expect((await requireOperationalRole()).ok).toBe(true);
    expect(mocks.dbSelect).toHaveBeenCalledTimes(1);

    mocks.newRequest();
    mockDbUser(true, ['staff']);

    await expect(requireAdmin()).resolves.toEqual({ ok: false, reason: 'forbidden' });
    expect(mocks.dbSelect).toHaveBeenCalledTimes(2);
  });
});

describe('requireDeliveryRole', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.newRequest();
    mocks.cookieStore.get.mockReturnValue(undefined);
  });

  it('rejects anonymous callers as unauthorized', async () => {
    mocks.cookieStore.get.mockReturnValue(undefined);
    await expect(requireDeliveryRole()).resolves.toEqual({ ok: false, reason: 'unauthorized' });
  });

  it('admits delivery accounts and rejects operational-only accounts here', async () => {
    await signInWithToken('delivery');
    mockDbUser(true, ['delivery']);
    expect((await requireDeliveryRole()).ok).toBe(true);

    await signInWithToken('staff');
    mockDbUser(true, ['staff']);
    await expect(requireDeliveryRole()).resolves.toEqual({ ok: false, reason: 'forbidden' });
  });

  it('rejects a stale delivery JWT when the fresh role was removed', async () => {
    await signInWithToken('delivery');
    mockDbUser(true, ['staff']);

    await expect(requireDeliveryRole()).resolves.toEqual({ ok: false, reason: 'forbidden' });
  });
});
