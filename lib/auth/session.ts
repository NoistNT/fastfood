import type { NextRequest } from 'next/server';
import type { UserWithRoles } from '@/types/auth';

import { SignJWT, jwtVerify } from 'jose';
import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { cache } from 'react';

import { findActiveUserWithRoles } from '@/lib/auth/liveness';

const SESSION_COOKIE_NAME = 'session';
const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const secretKey = process.env.SESSION_SECRET;
const key = new TextEncoder().encode(secretKey);

function sessionCookieOptions(expires: Date) {
  return {
    expires,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
  };
}

export async function encrypt(payload: { user: UserWithRoles; expires: Date }) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1d')
    .sign(key);
}

export async function decrypt(
  input: string
): Promise<{ user: UserWithRoles; expires: Date } | null> {
  try {
    const { payload } = await jwtVerify(input, key, {
      algorithms: ['HS256'],
    });
    const session = payload as { user: UserWithRoles; expires: Date };
    // Legacy cookies issued before the safe projection may still carry the
    // hash; strip it on read so it never reaches clients or refreshed tokens.
    if (session.user && 'passwordHash' in session.user) {
      const { passwordHash: _passwordHash, ...safeUser } = session.user as UserWithRoles & {
        passwordHash?: string;
      };
      return { ...session, user: safeUser };
    }
    return session;
  } catch {
    return null;
  }
}

export async function login(user: UserWithRoles) {
  const expires = new Date(Date.now() + SESSION_MAX_AGE_MS);
  const session = await encrypt({ user, expires });

  (await cookies()).set(SESSION_COOKIE_NAME, session, sessionCookieOptions(expires));
}

export async function logout() {
  (await cookies()).set(SESSION_COOKIE_NAME, '', sessionCookieOptions(new Date(0)));
}

type RequestHeaders = Awaited<ReturnType<typeof headers>>;

/**
 * Uncached session loader: verifies the JWT and runs one DB liveness query
 * for fresh roles. `getSession()` memoizes this per request.
 */
async function loadSession(token: string | null): Promise<UserWithRoles | null> {
  if (!token) return null;
  const decrypted = await decrypt(token);
  if (!decrypted?.user) return null;
  return await findActiveUserWithRoles(decrypted.user.id);
}

// React.cache() deduplicates within a React render pass (layouts/pages), but
// Server Actions and Route Handlers are not render passes, so it is a no-op
// there. Keying a WeakMap by Next's per-request headers() store extends the
// same memoization to guards and CSRF verification in those contexts, and
// survives the Server Action -> render phase handoff where cookies() swaps to a
// new store object (`synchronizeMutableCookies`). The cached cookie value also
// invalidates when login()/logout() changes it mid-request. Keys are request
// objects (never tokens/user ids), so entries die with the request and
// deactivated accounts/stale roles cannot leak across requests.
const sessionByRequest = new WeakMap<
  RequestHeaders,
  { token: string | null; pending: Promise<UserWithRoles | null> }
>();

async function resolveRequestSession(): Promise<UserWithRoles | null> {
  const [headerStore, cookieStore] = await Promise.all([headers(), cookies()]);
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  const cached = sessionByRequest.get(headerStore);
  if (cached?.token === token) return await cached.pending;

  const pending = loadSession(token);
  sessionByRequest.set(headerStore, { token, pending });
  return await pending;
}

/**
 * Returns the signed-in user only when the token still maps to an active
 * account with fresh roles from the database. Deactivated accounts and stale
 * JWT roles never authorize a request. The interface stays unchanged; the
 * resolution is memoized once per request behind it.
 */
export const getSession = cache(async (): Promise<UserWithRoles | null> => {
  return await resolveRequestSession();
});

export async function updateSession(request: NextRequest, freshUser?: UserWithRoles) {
  const session = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!session) return NextResponse.next();

  const parsed = freshUser ? { user: freshUser } : await decrypt(session);
  if (!parsed) return NextResponse.next();
  const expires = new Date(Date.now() + SESSION_MAX_AGE_MS);
  const res = NextResponse.next();
  res.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: await encrypt({ user: parsed.user, expires }),
    ...sessionCookieOptions(expires),
  });
  return res;
}
