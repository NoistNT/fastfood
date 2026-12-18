import type * as HistoryModule from '@/modules/orders/history';

import { NextRequest, NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/guards', () => ({
  requireAdmin: vi.fn(),
}));
vi.mock('@/lib/api-response');
vi.mock('@/modules/orders/history', async (importOriginal) => {
  const actual = await importOriginal<typeof HistoryModule>();
  return { ...actual, findOrderHistory: vi.fn() };
});

import { POST as historyRoute } from '@/app/api/orders/history/route';
import { apiError, apiSuccess } from '@/lib/api-response';
import { requireAdmin } from '@/lib/auth/guards';
import { findOrderHistory } from '@/modules/orders/history';

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockFindOrderHistory = vi.mocked(findOrderHistory);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);

const emptyResult = {
  orders: [],
  total: 0,
  page: 1,
  pageSize: 20,
  totalPages: 1,
  drivers: [],
  driverTotals: [],
};

function post(body: unknown) {
  return new NextRequest('http://localhost:3000/api/orders/history', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('POST /api/orders/history', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiSuccess.mockImplementation((data, options) =>
      NextResponse.json(
        { success: true, data },
        {
          status: options?.status ?? 200,
        }
      )
    );
    mockApiError.mockImplementation((code, message, options) =>
      NextResponse.json(
        { success: false, error: { code, message } },
        {
          status: options?.status ?? 500,
        }
      )
    );
    mockRequireAdmin.mockResolvedValue({ ok: true, user: { id: 'admin-1' } } as never);
    mockFindOrderHistory.mockResolvedValue(emptyResult);
  });

  it('requires an authenticated admin', async () => {
    mockRequireAdmin.mockResolvedValueOnce({ ok: false, reason: 'unauthorized' });
    const response = await historyRoute(post({}));
    expect(response.status).toBe(401);

    mockRequireAdmin.mockResolvedValueOnce({ ok: false, reason: 'forbidden' });
    const forbidden = await historyRoute(post({}));
    expect(forbidden.status).toBe(403);
    expect(mockFindOrderHistory).not.toHaveBeenCalled();
  });

  it('rejects malformed or non-object bodies', async () => {
    const malformed = new NextRequest('http://localhost:3000/api/orders/history', {
      method: 'POST',
      body: 'not-json',
    });
    expect((await historyRoute(malformed)).status).toBe(400);
    expect((await historyRoute(post([]))).status).toBe(400);
    expect(mockFindOrderHistory).not.toHaveBeenCalled();
  });

  it('passes sanitized POSTed filters to the history query', async () => {
    const response = await historyRoute(
      post({
        q: '  Alice  ',
        status: 'completed',
        paymentStatus: 'paid',
        page: '3abc',
        unknown: 'ignored',
      })
    );

    expect(response.status).toBe(200);
    expect(mockFindOrderHistory).toHaveBeenCalledWith({
      q: 'Alice',
      status: 'completed',
      source: undefined,
      paymentStatus: 'paid',
      driverId: undefined,
      from: undefined,
      to: undefined,
      page: 1,
    });
  });
});
