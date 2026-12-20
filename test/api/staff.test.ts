import type * as StaffModule from '@/modules/staff/staff';

import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('@/lib/auth/guards', () => ({
  requireAdmin: vi.fn(),
}));
vi.mock('@/lib/csrf', () => ({
  getCSRFTokenFromRequest: vi.fn(),
  verifyCSRFToken: vi.fn(),
}));
vi.mock('@/lib/api-response');
vi.mock('@/modules/staff/staff', async (importOriginal) => {
  const actual = await importOriginal<typeof StaffModule>();
  return {
    ...actual,
    createStaff: vi.fn(),
    findStaffAccount: vi.fn(),
    replaceStaffRole: vi.fn(),
    setStaffActive: vi.fn(),
  };
});
vi.mock('@/lib/auth/reset-tokens', () => ({
  createStaffSetupLink: vi.fn(),
}));

import { POST as createStaffRoute } from '@/app/api/staff/route';
import { POST as changeRoleRoute } from '@/app/api/staff/[id]/role/route';
import { POST as changeStatusRoute } from '@/app/api/staff/[id]/status/route';
import { POST as resetLinkRoute } from '@/app/api/staff/[id]/reset-link/route';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { apiSuccess, apiError } from '@/lib/api-response';
import {
  createStaff,
  findStaffAccount,
  replaceStaffRole,
  setStaffActive,
} from '@/modules/staff/staff';
import { createStaffSetupLink } from '@/lib/auth/reset-tokens';

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockGetCSRF = vi.mocked(getCSRFTokenFromRequest);
const mockVerifyCSRF = vi.mocked(verifyCSRFToken);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);
const mockCreateStaff = vi.mocked(createStaff);
const mockFindStaffAccount = vi.mocked(findStaffAccount);
const mockReplaceStaffRole = vi.mocked(replaceStaffRole);
const mockSetStaffActive = vi.mocked(setStaffActive);
const mockSetupLink = vi.mocked(createStaffSetupLink);

const STAFF_ID = '550e8400-e29b-41d4-a716-446655440001';
const ADMIN_ID = '550e8400-e29b-41d4-a716-446655440000';

const adminTarget = {
  id: ADMIN_ID,
  name: 'Admin',
  email: 'admin@example.com',
  role: 'admin',
  active: true,
  lastLoginAt: null,
  createdAt: new Date(),
};
const staffTarget = {
  id: STAFF_ID,
  name: 'Sam',
  email: 'sam@example.com',
  role: 'staff',
  active: true,
  lastLoginAt: null,
  createdAt: new Date(),
};

function post(url: string, body: unknown) {
  return new NextRequest(`http://localhost:3000${url}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('/api/staff', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiSuccess.mockImplementation((data, options) =>
      NextResponse.json(
        { success: true, data, meta: { timestamp: new Date().toISOString() } },
        { status: options?.status ?? 200 }
      )
    );
    mockApiError.mockImplementation((code, message, options) =>
      NextResponse.json(
        { success: false, error: { code, message } },
        { status: options?.status ?? 500 }
      )
    );
    mockRequireAdmin.mockResolvedValue({ ok: true, user: { id: ADMIN_ID } } as never);
    mockGetCSRF.mockResolvedValue('token');
    mockVerifyCSRF.mockResolvedValue(true);
    mockReplaceStaffRole.mockResolvedValue({ ok: true });
    mockSetStaffActive.mockResolvedValue({ ok: true });
    mockSetupLink.mockResolvedValue({
      ok: true,
      url: 'http://localhost:3000/reset-password?token=t',
      emailSent: false,
    });
  });

  it('requires admin for all staff endpoints', async () => {
    mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'unauthorized' });
    const response = await createStaffRoute(post('/api/staff', {}));
    expect(response.status).toBe(401);
  });

  it('requires csrf for mutations', async () => {
    mockVerifyCSRF.mockResolvedValue(false);
    const response = await createStaffRoute(post('/api/staff', {}));
    expect(response.status).toBe(403);
  });

  it('creates a staff account and returns its setup link', async () => {
    mockCreateStaff.mockResolvedValue(staffTarget);
    const response = await createStaffRoute(
      post('/api/staff', { name: 'Sam', email: 'sam@example.com', roleName: 'staff' })
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data.setupUrl).toContain('/reset-password?token=');
    expect(mockCreateStaff).toHaveBeenCalledWith({
      name: 'Sam',
      email: 'sam@example.com',
      roleName: 'staff',
    });
  });

  it('creates a delivery driver account', async () => {
    mockCreateStaff.mockResolvedValue({ ...staffTarget, role: 'delivery' });
    const response = await createStaffRoute(
      post('/api/staff', { name: 'Dana', email: 'dana@example.com', roleName: 'delivery' })
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data.staff.role).toBe('delivery');
    expect(mockCreateStaff).toHaveBeenCalledWith({
      name: 'Dana',
      email: 'dana@example.com',
      roleName: 'delivery',
    });
  });

  it('maps the write-time self-demotion guard to 400', async () => {
    mockFindStaffAccount.mockResolvedValue(adminTarget);
    mockReplaceStaffRole.mockResolvedValue({ ok: false, reason: 'self_demotion' });
    const response = await changeRoleRoute(
      post(`/api/staff/${ADMIN_ID}/role`, { roleName: 'staff' }),
      {
        params: Promise.resolve({ id: ADMIN_ID }),
      }
    );
    expect(response.status).toBe(400);
    expect(mockReplaceStaffRole).toHaveBeenCalledWith({
      staffId: ADMIN_ID,
      roleName: 'staff',
      actorId: ADMIN_ID,
    });
  });

  it('maps the write-time last-admin guard to 400', async () => {
    mockFindStaffAccount.mockResolvedValue({ ...adminTarget, id: STAFF_ID });
    mockReplaceStaffRole.mockResolvedValue({ ok: false, reason: 'last_admin' });
    const response = await changeRoleRoute(
      post(`/api/staff/${STAFF_ID}/role`, { roleName: 'staff' }),
      { params: Promise.resolve({ id: STAFF_ID }) }
    );
    expect(response.status).toBe(400);
    expect(mockReplaceStaffRole).toHaveBeenCalledWith({
      staffId: STAFF_ID,
      roleName: 'staff',
      actorId: ADMIN_ID,
    });
  });

  it('changes roles and promotes staff to admin', async () => {
    mockFindStaffAccount.mockResolvedValue(staffTarget);
    const response = await changeRoleRoute(
      post(`/api/staff/${STAFF_ID}/role`, { roleName: 'admin' }),
      { params: Promise.resolve({ id: STAFF_ID }) }
    );
    expect(response.status).toBe(200);
    expect(mockReplaceStaffRole).toHaveBeenCalledWith({
      staffId: STAFF_ID,
      roleName: 'admin',
      actorId: ADMIN_ID,
    });
  });

  it('maps write-time self-deactivation and last-admin guards to 400', async () => {
    mockFindStaffAccount.mockResolvedValue(adminTarget);
    mockSetStaffActive.mockResolvedValue({ ok: false, reason: 'self_deactivation' });
    const selfResponse = await changeStatusRoute(
      post(`/api/staff/${ADMIN_ID}/status`, { active: false }),
      { params: Promise.resolve({ id: ADMIN_ID }) }
    );
    expect(selfResponse.status).toBe(400);

    mockFindStaffAccount.mockResolvedValue({ ...adminTarget, id: STAFF_ID });
    mockSetStaffActive.mockResolvedValue({ ok: false, reason: 'last_admin' });
    const lastAdminResponse = await changeStatusRoute(
      post(`/api/staff/${STAFF_ID}/status`, { active: false }),
      { params: Promise.resolve({ id: STAFF_ID }) }
    );
    expect(lastAdminResponse.status).toBe(400);
    expect(mockSetStaffActive).toHaveBeenCalledWith({
      staffId: STAFF_ID,
      active: false,
      actorId: ADMIN_ID,
    });
  });

  it('deactivates and reactivates other staff', async () => {
    mockFindStaffAccount.mockResolvedValue(staffTarget);
    const response = await changeStatusRoute(
      post(`/api/staff/${STAFF_ID}/status`, { active: false }),
      { params: Promise.resolve({ id: STAFF_ID }) }
    );
    expect(response.status).toBe(200);
    expect(mockSetStaffActive).toHaveBeenCalledWith({
      staffId: STAFF_ID,
      active: false,
      actorId: ADMIN_ID,
    });

    mockFindStaffAccount.mockResolvedValue({ ...staffTarget, active: false });
    const reactivate = await changeStatusRoute(
      post(`/api/staff/${STAFF_ID}/status`, { active: true }),
      { params: Promise.resolve({ id: STAFF_ID }) }
    );
    expect(reactivate.status).toBe(200);
    expect(mockSetStaffActive).toHaveBeenCalledWith({
      staffId: STAFF_ID,
      active: true,
      actorId: ADMIN_ID,
    });
  });

  it('returns a setup link and maps missing or inactive accounts', async () => {
    const response = await resetLinkRoute(post(`/api/staff/${STAFF_ID}/reset-link`, {}), {
      params: Promise.resolve({ id: STAFF_ID }),
    });
    expect(response.status).toBe(200);
    expect((await response.json()).data.url).toContain('/reset-password?token=');
    expect(mockSetupLink).toHaveBeenCalledWith(STAFF_ID, { sendEmail: true });

    mockSetupLink.mockResolvedValue({ ok: false, reason: 'inactive' });
    const inactive = await resetLinkRoute(post(`/api/staff/${STAFF_ID}/reset-link`, {}), {
      params: Promise.resolve({ id: STAFF_ID }),
    });
    expect(inactive.status).toBe(400);
    expect((await inactive.json()).error.message).toBe('Staff account is inactive');

    mockSetupLink.mockResolvedValue({ ok: false, reason: 'not_found' });
    const missing = await resetLinkRoute(post(`/api/staff/${STAFF_ID}/reset-link`, {}), {
      params: Promise.resolve({ id: STAFF_ID }),
    });
    expect(missing.status).toBe(404);
    expect((await missing.json()).error.message).toBe('Staff account not found');
  });
});
