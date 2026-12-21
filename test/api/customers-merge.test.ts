import type * as CustomersModule from '@/modules/customers/customers';
import type { CustomerMergePreview, CustomerMergeResult } from '@/modules/customers/types';

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('@/lib/auth/guards', () => ({
  requireAdmin: vi.fn(),
}));
vi.mock('@/lib/csrf', () => ({
  getCSRFTokenFromRequest: vi.fn(),
  verifyCSRFToken: vi.fn(),
}));
vi.mock('@/lib/api-response');
vi.mock('@/modules/customers/customers', async (importOriginal) => {
  const actual = await importOriginal<typeof CustomersModule>();
  return {
    ...actual,
    previewCustomerMerge: vi.fn(),
    mergeCustomers: vi.fn(),
  };
});

import { GET as previewMerge, POST as executeMerge } from '@/app/api/customers/merge/route';
import { requireAdmin } from '@/lib/auth/guards';
import { getCSRFTokenFromRequest, verifyCSRFToken } from '@/lib/csrf';
import { apiSuccess, apiError } from '@/lib/api-response';
import {
  CustomerMergeSelfError,
  mergeCustomers,
  previewCustomerMerge,
} from '@/modules/customers/customers';

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockGetCSRFToken = vi.mocked(getCSRFTokenFromRequest);
const mockVerifyCSRFToken = vi.mocked(verifyCSRFToken);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);
const mockPreviewCustomerMerge = vi.mocked(previewCustomerMerge);
const mockMergeCustomers = vi.mocked(mergeCustomers);

const WINNER_ID = '550e8400-e29b-41d4-a716-446655440001';
const LOSER_ID = '550e8400-e29b-41d4-a716-446655440002';

function previewRequest(winnerId: string, loserId: string) {
  return new NextRequest(
    `http://localhost:3000/api/customers/merge?winnerId=${winnerId}&loserId=${loserId}`
  );
}

function mergeRequest(body: unknown) {
  return new NextRequest('http://localhost:3000/api/customers/merge', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('/api/customers/merge', () => {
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
        { success: false, error: { code, message }, meta: { timestamp: new Date().toISOString() } },
        { status: options?.status ?? 500 }
      )
    );
    mockRequireAdmin.mockResolvedValue({ ok: true, user: { id: 'admin-1' } } as never);
    mockGetCSRFToken.mockResolvedValue('token');
    mockVerifyCSRFToken.mockResolvedValue(true);
  });

  describe('GET preview', () => {
    it('requires admin', async () => {
      mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'forbidden' });
      const response = await previewMerge(previewRequest(WINNER_ID, LOSER_ID));
      expect(response.status).toBe(403);
      expect(mockPreviewCustomerMerge).not.toHaveBeenCalled();
    });

    it('rejects malformed ids', async () => {
      const response = await previewMerge(previewRequest('bad', LOSER_ID));
      expect(response.status).toBe(400);
      expect(mockPreviewCustomerMerge).not.toHaveBeenCalled();
    });

    it('maps a self-merge validation error to 400', async () => {
      mockPreviewCustomerMerge.mockRejectedValue(new CustomerMergeSelfError());
      const response = await previewMerge(previewRequest(WINNER_ID, WINNER_ID));
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.message).toBe('Cannot merge a customer into themselves');
    });

    it('returns 404 when a customer is not live', async () => {
      mockPreviewCustomerMerge.mockResolvedValue(null);
      const response = await previewMerge(previewRequest(WINNER_ID, LOSER_ID));
      expect(response.status).toBe(404);
      expect(mockPreviewCustomerMerge).toHaveBeenCalledWith(WINNER_ID, LOSER_ID);
    });

    it('returns a generic 500 when the preview fails', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockPreviewCustomerMerge.mockRejectedValue(new Error('db down'));

      const response = await previewMerge(previewRequest(WINNER_ID, LOSER_ID));
      const body = await response.json();

      expect(response.status).toBe(500);
      expect(body.error.code).toBe('INTERNAL_ERROR');
      expect(body.error.message).toBe('Failed to preview merge');
      expect(errorSpy).toHaveBeenCalledWith('[customers] Merge preview failed', expect.anything());
      errorSpy.mockRestore();
    });

    it('previews orders moving and empty contact fields being filled', async () => {
      const preview: CustomerMergePreview = {
        winner: { id: WINNER_ID, name: 'Ana Real' },
        loser: { id: LOSER_ID, name: 'Ana Dupe' },
        ordersMoving: 2,
        fieldsFilling: ['phoneNumber', 'addresses'],
      };
      mockPreviewCustomerMerge.mockResolvedValue(preview);

      const response = await previewMerge(previewRequest(WINNER_ID, LOSER_ID));
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(mockPreviewCustomerMerge).toHaveBeenCalledWith(WINNER_ID, LOSER_ID);
      expect(body.data).toEqual(preview);
    });
  });

  describe('POST execute', () => {
    it('requires admin', async () => {
      mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'unauthorized' });
      const response = await executeMerge(mergeRequest({ winnerId: WINNER_ID, loserId: LOSER_ID }));
      expect(response.status).toBe(401);
      expect(mockMergeCustomers).not.toHaveBeenCalled();
    });

    it('requires a valid CSRF token', async () => {
      mockVerifyCSRFToken.mockResolvedValue(false);
      const response = await executeMerge(mergeRequest({ winnerId: WINNER_ID, loserId: LOSER_ID }));
      expect(response.status).toBe(403);
      expect(mockMergeCustomers).not.toHaveBeenCalled();
    });

    it('rejects malformed JSON bodies', async () => {
      const response = await executeMerge(
        new NextRequest('http://localhost:3000/api/customers/merge', {
          method: 'POST',
          body: 'not-json',
        })
      );
      expect(response.status).toBe(400);
      expect(mockMergeCustomers).not.toHaveBeenCalled();
    });

    it('rejects malformed ids', async () => {
      const response = await executeMerge(mergeRequest({ winnerId: 'bad', loserId: LOSER_ID }));
      expect(response.status).toBe(400);
      expect(mockMergeCustomers).not.toHaveBeenCalled();
    });

    it('maps a self-merge validation error to 400', async () => {
      mockMergeCustomers.mockRejectedValue(new CustomerMergeSelfError());
      const response = await executeMerge(
        mergeRequest({ winnerId: WINNER_ID, loserId: WINNER_ID })
      );
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.message).toBe('Cannot merge a customer into themselves');
    });

    it('moves orders, fills contact fields, and retires the loser', async () => {
      const merged: CustomerMergeResult = {
        winnerId: WINNER_ID,
        loserId: LOSER_ID,
        ordersMoved: 2,
        fieldsFilled: ['phoneNumber', 'addresses'],
      };
      mockMergeCustomers.mockResolvedValue(merged);

      const response = await executeMerge(mergeRequest({ winnerId: WINNER_ID, loserId: LOSER_ID }));
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(mockMergeCustomers).toHaveBeenCalledWith({ winnerId: WINNER_ID, loserId: LOSER_ID });
      expect(body.data.merged).toEqual(merged);
    });

    it('returns 404 when a concurrent merge retires the loser before the batch', async () => {
      mockMergeCustomers.mockResolvedValue(null);
      const response = await executeMerge(mergeRequest({ winnerId: WINNER_ID, loserId: LOSER_ID }));
      expect(response.status).toBe(404);
    });

    it('returns a generic 500 when the merge fails', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockMergeCustomers.mockRejectedValue(new Error('db down'));

      const response = await executeMerge(mergeRequest({ winnerId: WINNER_ID, loserId: LOSER_ID }));
      const body = await response.json();

      expect(response.status).toBe(500);
      expect(body.error.code).toBe('INTERNAL_ERROR');
      expect(body.error.message).toBe('Failed to merge customers');
      expect(errorSpy).toHaveBeenCalledWith('[customers] Customer merge failed', expect.anything());
      errorSpy.mockRestore();
    });
  });
});
