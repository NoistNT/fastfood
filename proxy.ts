import { type NextRequest, NextResponse } from 'next/server';

import { USER_ROLES } from '@/types/auth';
import { OPERATIONAL_ROLES } from '@/lib/auth/roles';
import { getSession, updateSession } from '@/lib/auth/session';

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico).*)', // All paths except for the ones starting with api, _next/static, _next/image, and favicon.ico
  ],
};

// Auth-only operations app: the sign-in/recovery pages are the only public
// surfaces. Everything else requires a staff or owner session.
const publicRoutes = ['/login', '/forgot-password', '/reset-password'];

// Roles encode powers only. Every non-public route requires a session;
// /dashboard additionally requires an operational role, except the
// owners-only surfaces below which require ADMIN. Longest prefix wins.
const authorizedRoutes: { path: string; roles: USER_ROLES[] }[] = [
  { path: '/dashboard/reports', roles: [USER_ROLES.ADMIN] },
  { path: '/dashboard/customers', roles: [USER_ROLES.ADMIN] },
  { path: '/dashboard/staff', roles: [USER_ROLES.ADMIN] },
  { path: '/dashboard/orders/history', roles: [USER_ROLES.ADMIN] },
  { path: '/dashboard/orders', roles: [...OPERATIONAL_ROLES] },
  { path: '/dashboard/products', roles: [...OPERATIONAL_ROLES] },
  { path: '/dashboard/inventory', roles: [...OPERATIONAL_ROLES] },
  { path: '/dashboard', roles: [...OPERATIONAL_ROLES, USER_ROLES.DELIVERY] },
];

export default async function proxy(request: NextRequest) {
  const session = await getSession();
  const { pathname } = request.nextUrl;
  const isPublicRoute = publicRoutes.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );

  if (isPublicRoute) return await updateSession(request);

  if (!session) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  const userRoles = session.roles.map((role) => role.name);
  const sortedAuthorizedRoutes = [...authorizedRoutes].sort(
    (a, b) => b.path.length - a.path.length
  );
  const requiredRoles = sortedAuthorizedRoutes.find(
    (route) => pathname === route.path || pathname.startsWith(`${route.path}/`)
  )?.roles;

  if (requiredRoles && !requiredRoles.some((role) => userRoles.includes(role))) {
    const url = request.nextUrl.clone();
    url.pathname = '/forbidden';
    return NextResponse.redirect(url);
  }

  // Delivery accounts only own the driver board at /dashboard; every other
  // dashboard surface belongs to operational roles or admins.
  const isDeliveryOnly =
    userRoles.includes(USER_ROLES.DELIVERY) &&
    !OPERATIONAL_ROLES.some((role) => userRoles.includes(role));
  if (isDeliveryOnly && pathname !== '/dashboard' && pathname.startsWith('/dashboard')) {
    const url = request.nextUrl.clone();
    url.pathname = '/forbidden';
    return NextResponse.redirect(url);
  }

  return await updateSession(request);
}
