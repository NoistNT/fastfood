// @vitest-environment node

import type { AccountIdentity } from '@/lib/auth/identity';
import type { UserWithRoles } from '@/types/auth';

import { SignJWT } from 'jose';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => {
  process.env.SESSION_SECRET = 'test-session-secret-that-is-long-enough-32';
  const cookieStore = {
    get: vi.fn(),
    set: vi.fn(),
  };
  // Each simulated HTTP request gets its own request-store object identities,
  // mirroring Next's request-scoped cookies()/headers() stores. A Server Action
  // -> render handoff swaps only the cookies() store.
  let requestCookieStore = { get: cookieStore.get, set: cookieStore.set };
  let requestHeaders = {};
  return {
    cookieStore,
    get requestCookieStore() {
      return requestCookieStore;
    },
    get requestHeaders() {
      return requestHeaders;
    },
    newRequest() {
      requestCookieStore = { get: cookieStore.get, set: cookieStore.set };
      requestHeaders = {};
    },
    rotateCookieStore() {
      requestCookieStore = { get: cookieStore.get, set: cookieStore.set };
    },
  };
});

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => harness.requestCookieStore),
  headers: vi.fn(async () => harness.requestHeaders),
}));

vi.mock('@/lib/auth/identity', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    findActiveIdentityById: vi.fn(),
  };
});

import { decrypt, encrypt, getSession, login, logout, updateSession } from '@/lib/auth/session';
import { findActiveIdentityById } from '@/lib/auth/identity';

const findActiveMock = vi.mocked(findActiveIdentityById);
const cookieStore = harness.cookieStore;

const user: UserWithRoles = {
  id: 'u1',
  name: 'Sam',
  email: 'sam@example.com',
  lastLoginAt: null,
  deletedAt: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  roles: [{ id: 1, name: 'admin', description: 'Administrator' }],
};

const freshStaffUser: UserWithRoles = {
  ...user,
  roles: [{ id: 2, name: 'staff', description: 'Staff' }],
};

function identityFor(sessionUser: UserWithRoles): AccountIdentity {
  return {
    user: sessionUser,
    active: true,
    verifyPassword: async () => true,
  };
}

describe('lib/auth/session', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    harness.newRequest();
    cookieStore.get.mockReturnValue(undefined);
    cookieStore.set.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe('encrypt/decrypt', () => {
    it('round-trips the session user', async () => {
      const expires = new Date(Date.now() + 60_000);
      const token = await encrypt({ user, expires });
      const parsed = await decrypt(token);

      expect(parsed).not.toBeNull();
      // JWT payloads serialize dates to ISO strings.
      expect(parsed?.user).toEqual(JSON.parse(JSON.stringify(user)));
      expect(new Date(parsed?.expires as unknown as string).getTime()).toBe(expires.getTime());
    });

    it('returns null for tampered or malformed tokens', async () => {
      const token = await encrypt({ user, expires: new Date(Date.now() + 60_000) });

      await expect(decrypt(`${token}tampered`)).resolves.toBeNull();
      await expect(decrypt('not-a-jwt')).resolves.toBeNull();
    });

    it('writes only the SafeUser projection into tokens', async () => {
      const unsafeUser = { ...user, passwordHash: 'secret-hash' } as UserWithRoles;
      const token = await encrypt({ user: unsafeUser, expires: new Date(Date.now() + 60_000) });
      const parsed = await decrypt(token);

      expect(parsed?.user).toEqual(JSON.parse(JSON.stringify(user)));
      expect(parsed?.user).not.toHaveProperty('passwordHash');
    });

    it('returns null for tokens signed with another secret or expired', async () => {
      const wrongKey = new TextEncoder().encode('another-secret-that-is-long-enough-32');
      const foreignToken = await new SignJWT({ user, expires: new Date() })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setExpirationTime('1d')
        .sign(wrongKey);
      await expect(decrypt(foreignToken)).resolves.toBeNull();

      const expiredToken = await new SignJWT({ user, expires: new Date() })
        .setProtectedHeader({ alg: 'HS256' })
        .setExpirationTime('-1s')
        .sign(new TextEncoder().encode(process.env.SESSION_SECRET));
      await expect(decrypt(expiredToken)).resolves.toBeNull();
    });
  });

  describe('login/logout cookie flags', () => {
    it('sets the login cookie with secure attributes and a 24h expiry', async () => {
      const before = Date.now();
      await login(user);
      const after = Date.now();

      expect(cookieStore.set).toHaveBeenCalledTimes(1);
      const [name, token, options] = cookieStore.set.mock.calls[0];
      expect(name).toBe('session');
      expect(typeof token).toBe('string');

      const parsed = await decrypt(token);
      expect(parsed?.user).toEqual(JSON.parse(JSON.stringify(user)));

      expect(options).toMatchObject({
        httpOnly: true,
        secure: false,
        sameSite: 'strict',
        path: '/',
      });
      const expiresAt = options.expires.getTime();
      expect(expiresAt).toBeGreaterThanOrEqual(before + 24 * 60 * 60 * 1000);
      expect(expiresAt).toBeLessThanOrEqual(after + 24 * 60 * 60 * 1000);
    });

    it('marks the cookie secure in production', async () => {
      vi.stubEnv('NODE_ENV', 'production');
      await login(user);

      const [, , options] = cookieStore.set.mock.calls[0];
      expect(options.secure).toBe(true);
    });

    it('clears the cookie on logout with the same attributes and epoch expiry', async () => {
      await logout();

      expect(cookieStore.set).toHaveBeenCalledWith(
        'session',
        '',
        expect.objectContaining({
          httpOnly: true,
          secure: false,
          sameSite: 'strict',
          path: '/',
        })
      );
      const [, , options] = cookieStore.set.mock.calls[0];
      expect(options.expires.getTime()).toBe(0);
    });
  });

  describe('getSession', () => {
    it('returns null without a cookie and skips the DB lookup', async () => {
      await expect(getSession()).resolves.toBeNull();
      expect(findActiveMock).not.toHaveBeenCalled();
    });

    it('returns null for an unreadable token', async () => {
      cookieStore.get.mockReturnValue({ value: 'garbage' });
      await expect(getSession()).resolves.toBeNull();
      expect(findActiveMock).not.toHaveBeenCalled();
    });

    it('returns the fresh DB projection rather than stale JWT roles', async () => {
      const token = await encrypt({ user, expires: new Date(Date.now() + 60_000) });
      cookieStore.get.mockReturnValue({ value: token });
      findActiveMock.mockResolvedValue(identityFor(freshStaffUser));

      await expect(getSession()).resolves.toEqual(freshStaffUser);
      expect(findActiveMock).toHaveBeenCalledWith(user.id);
    });

    it('returns null when the account is deactivated or missing in the DB', async () => {
      const token = await encrypt({ user, expires: new Date(Date.now() + 60_000) });
      cookieStore.get.mockReturnValue({ value: token });
      findActiveMock.mockResolvedValue(null);

      await expect(getSession()).resolves.toBeNull();
    });

    it('resolves the session once across repeated calls in the same request', async () => {
      const token = await encrypt({ user, expires: new Date(Date.now() + 60_000) });
      cookieStore.get.mockReturnValue({ value: token });
      findActiveMock.mockResolvedValue(identityFor(freshStaffUser));

      const concurrent = await Promise.all([getSession(), getSession(), getSession()]);
      const sequential = await getSession();

      expect(concurrent).toEqual([freshStaffUser, freshStaffUser, freshStaffUser]);
      expect(sequential).toEqual(freshStaffUser);
      expect(findActiveMock).toHaveBeenCalledTimes(1);
      expect(findActiveMock).toHaveBeenCalledWith(user.id);
    });

    it('re-resolves liveness for each request and fails deactivated accounts', async () => {
      const token = await encrypt({ user, expires: new Date(Date.now() + 60_000) });
      cookieStore.get.mockReturnValue({ value: token });
      findActiveMock.mockResolvedValueOnce(identityFor(freshStaffUser));

      await expect(getSession()).resolves.toEqual(freshStaffUser);
      expect(findActiveMock).toHaveBeenCalledTimes(1);

      // Next request with the same cookie after the account was deactivated.
      harness.newRequest();
      cookieStore.get.mockReturnValue({ value: token });
      findActiveMock.mockResolvedValueOnce(null);

      await expect(getSession()).resolves.toBeNull();
      expect(findActiveMock).toHaveBeenCalledTimes(2);
    });

    it('does not cache an anonymous resolution across requests', async () => {
      await expect(getSession()).resolves.toBeNull();

      harness.newRequest();
      const token = await encrypt({ user, expires: new Date(Date.now() + 60_000) });
      cookieStore.get.mockReturnValue({ value: token });
      findActiveMock.mockResolvedValue(identityFor(freshStaffUser));

      await expect(getSession()).resolves.toEqual(freshStaffUser);
      expect(findActiveMock).toHaveBeenCalledTimes(1);
    });

    it('shares one resolution across a Server Action to render phase cookie-store swap', async () => {
      const token = await encrypt({ user, expires: new Date(Date.now() + 60_000) });
      cookieStore.get.mockReturnValue({ value: token });
      findActiveMock.mockResolvedValue(identityFor(freshStaffUser));

      await expect(getSession()).resolves.toEqual(freshStaffUser);
      // Next swaps cookies() to the immutable store when the action renders.
      harness.rotateCookieStore();
      await expect(getSession()).resolves.toEqual(freshStaffUser);

      expect(findActiveMock).toHaveBeenCalledTimes(1);
    });

    it('re-resolves when login/logout changes the session cookie mid-request', async () => {
      const firstToken = await encrypt({ user, expires: new Date(Date.now() + 60_000) });
      cookieStore.get.mockReturnValue({ value: firstToken });
      findActiveMock.mockResolvedValueOnce(identityFor(freshStaffUser));

      await expect(getSession()).resolves.toEqual(freshStaffUser);

      cookieStore.get.mockReturnValue(undefined);
      await expect(getSession()).resolves.toBeNull();

      const nextToken = await encrypt({
        user: freshStaffUser,
        expires: new Date(Date.now() + 60_000),
      });
      cookieStore.get.mockReturnValue({ value: nextToken });
      findActiveMock.mockResolvedValueOnce(identityFor(user));
      await expect(getSession()).resolves.toEqual(user);

      expect(findActiveMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('updateSession', () => {
    function requestWithCookie(value?: string) {
      return new NextRequest('http://localhost/dashboard', {
        headers: value ? { cookie: `session=${value}` } : undefined,
      });
    }

    it('reissues the session cookie with full attributes and a fresh expiry', async () => {
      const staleToken = await encrypt({
        user,
        expires: new Date('2020-01-01T00:00:00.000Z'),
      });
      const before = Date.now();
      const response = await updateSession(requestWithCookie(staleToken));
      const after = Date.now();

      const cookie = response.cookies.get('session');
      if (!cookie) throw new Error('expected session cookie');
      expect(cookie.value).toBeTruthy();
      expect(cookie.value).not.toBe(staleToken);
      expect(cookie.httpOnly).toBe(true);
      expect(cookie.secure).toBe(false);
      expect(cookie.sameSite).toBe('strict');
      expect(cookie.path).toBe('/');

      const parsed = await decrypt(cookie.value);
      if (!parsed) throw new Error('expected decryptable refreshed cookie');
      expect(parsed.user).toEqual(JSON.parse(JSON.stringify(user)));
      const refreshedExpiry = new Date(parsed.expires).getTime();
      expect(refreshedExpiry).toBeGreaterThanOrEqual(before + 24 * 60 * 60 * 1000);
      expect(refreshedExpiry).toBeLessThanOrEqual(after + 24 * 60 * 60 * 1000);
    });

    it('reissues with the supplied fresh user projection when provided', async () => {
      const staleToken = await encrypt({ user, expires: new Date(Date.now() + 60_000) });
      const response = await updateSession(requestWithCookie(staleToken), freshStaffUser);
      const cookie = response.cookies.get('session');
      if (!cookie) throw new Error('expected session cookie');

      const parsed = await decrypt(cookie.value);
      if (!parsed) throw new Error('expected decryptable refreshed cookie');
      expect(parsed.user).toEqual(JSON.parse(JSON.stringify(freshStaffUser)));
      expect(parsed.user.roles.map((role) => role.name)).toEqual(['staff']);
    });

    it('leaves the response untouched when there is no/invalid cookie', async () => {
      const noCookie = await updateSession(requestWithCookie());
      expect(noCookie.cookies.get('session')).toBeUndefined();

      const invalid = await updateSession(requestWithCookie('garbage'));
      expect(invalid.cookies.get('session')).toBeUndefined();
    });
  });
});
