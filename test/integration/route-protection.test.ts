import type { UserWithRoles } from '@/types/auth';

import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('@/lib/auth/session', () => ({
  getSession: vi.fn(),
  updateSession: vi.fn(),
}));

import { getSession, updateSession } from '@/lib/auth/session';

import proxy, { config } from '@/proxy';

const getSessionMock = vi.mocked(getSession);
const updateSessionMock = vi.mocked(updateSession);

type Session = UserWithRoles | null;

function sessionWith(...roleNames: string[]): Session {
  return {
    id: 'u1',
    name: 'Sam',
    email: null,
    roles: roleNames.map((name) => ({ name })),
  } as Session;
}

function makeRequest(path: string) {
  const nextUrl = new URL(`http://localhost${path}`) as URL & { clone(): URL };
  nextUrl.clone = () => new URL(nextUrl.toString());
  return { nextUrl } as unknown as Parameters<typeof proxy>[0];
}

async function expectPassThrough(path: string, session: Session) {
  getSessionMock.mockResolvedValue(session);
  const marker = { sentinel: true };
  updateSessionMock.mockResolvedValue(marker as never);

  const request = makeRequest(path);
  await expect(proxy(request)).resolves.toBe(marker);
}

async function expectRedirect(path: string, session: Session, destination: string) {
  getSessionMock.mockResolvedValue(session);

  const response = await proxy(makeRequest(path));
  expect(response.status).toBe(307);
  expect(response.headers.get('location')).toBe(`http://localhost${destination}`);
}

describe('route protection matrix', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('excludes public metadata assets from the proxy matcher', () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);

    for (const path of ['/manifest.webmanifest', '/favicon.ico', '/icon.svg', '/apple-icon.png']) {
      expect(matcher.test(path), path).toBe(false);
    }
    expect(matcher.test('/dashboard')).toBe(true);
    expect(matcher.test('/components-test')).toBe(true);
  });

  it('sends unauthenticated visitors to login on every non-auth route', async () => {
    await expectRedirect('/dashboard', null, '/login');
    await expectRedirect('/', null, '/login');
    await expectRedirect('/products', null, '/login');
    await expectRedirect('/order', null, '/login');
    await expectRedirect('/register', null, '/login');
    await expectRedirect('/profile', null, '/login');
  });

  it('lets anyone through the sign-in and recovery routes', async () => {
    await expectPassThrough('/login', null);
    await expectPassThrough('/forgot-password', null);
    await expectPassThrough('/reset-password', null);
  });

  it('does not query session liveness for public auth routes', async () => {
    getSessionMock.mockResolvedValue(null);
    updateSessionMock.mockResolvedValue({ sentinel: true } as never);

    await proxy(makeRequest('/login'));

    expect(getSessionMock).not.toHaveBeenCalled();
    expect(updateSessionMock).toHaveBeenCalledTimes(1);
  });

  it('fences civilians out of the dashboard', async () => {
    const session = sessionWith('customer');
    await expectRedirect('/dashboard', session, '/forbidden');
    await expectRedirect('/dashboard/orders', session, '/forbidden');
    await expectRedirect('/dashboard/reports', session, '/forbidden');
  });

  it('admits admin and staff to the shared dashboard surfaces', async () => {
    await expectPassThrough('/dashboard', sessionWith('admin'));
    await expectPassThrough('/dashboard', sessionWith('staff'));
    await expectPassThrough('/dashboard/orders', sessionWith('staff'));
    await expectPassThrough('/dashboard/orders/new', sessionWith('staff'));
    await expectPassThrough('/dashboard/products', sessionWith('staff'));
    await expectPassThrough('/dashboard/inventory', sessionWith('staff'));
  });

  it('reserves order history for admin', async () => {
    await expectPassThrough('/dashboard/orders/history', sessionWith('admin'));
    await expectRedirect('/dashboard/orders/history', sessionWith('staff'), '/forbidden');
    await expectRedirect('/dashboard/orders/history', sessionWith('delivery'), '/forbidden');
  });

  it('scopes delivery accounts to the driver dashboard only', async () => {
    await expectPassThrough('/dashboard', sessionWith('delivery'));
    await expectRedirect('/dashboard/orders', sessionWith('delivery'), '/forbidden');
    await expectRedirect('/dashboard/orders/new', sessionWith('delivery'), '/forbidden');
    await expectRedirect('/dashboard/products', sessionWith('delivery'), '/forbidden');
    await expectRedirect('/dashboard/inventory', sessionWith('delivery'), '/forbidden');
    await expectRedirect('/dashboard/reports', sessionWith('delivery'), '/forbidden');
    await expectRedirect('/dashboard/customers', sessionWith('delivery'), '/forbidden');
    await expectRedirect('/dashboard/staff', sessionWith('delivery'), '/forbidden');
  });

  it('reserves reports, customers, and staff for admin', async () => {
    await expectPassThrough('/dashboard/reports', sessionWith('admin'));
    await expectPassThrough('/dashboard/customers', sessionWith('admin'));
    await expectPassThrough('/dashboard/customers/abc', sessionWith('admin'));
    await expectPassThrough('/dashboard/staff', sessionWith('admin'));
    await expectRedirect('/dashboard/reports', sessionWith('staff'), '/forbidden');
    await expectRedirect('/dashboard/customers', sessionWith('staff'), '/forbidden');
    await expectRedirect('/dashboard/customers/abc', sessionWith('staff'), '/forbidden');
    await expectRedirect('/dashboard/staff', sessionWith('staff'), '/forbidden');
  });

  it('refreshes the cookie from the verified fresh session projection', async () => {
    const session = sessionWith('staff');
    getSessionMock.mockResolvedValue(session);
    const marker = { sentinel: true };
    updateSessionMock.mockResolvedValue(marker as never);

    const request = makeRequest('/dashboard/orders');
    await expect(proxy(request)).resolves.toBe(marker);
    expect(updateSessionMock).toHaveBeenCalledWith(request, session);
  });

  it('redirects deactivated/stale sessions that resolve to null to login', async () => {
    getSessionMock.mockResolvedValue(null);
    await expectRedirect('/dashboard', null, '/login');
    expect(updateSessionMock).not.toHaveBeenCalled();
  });
});
