// Mock dependencies before imports
vi.mock('@/lib/auth/guards');
vi.mock('@/lib/csrf');
vi.mock('@/lib/api-response');
vi.mock('@/modules/products/catalog', () => ({
  listProducts: vi.fn(),
  listIngredientOptions: vi.fn(),
  getProductById: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  archiveProduct: vi.fn(),
}));
vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(() => Promise.resolve(vi.fn((key: string) => key))),
}));

import type { UserWithRoles } from '@/types/auth';

import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

// Import the API functions
import { GET as getProducts, POST as createProductRoute } from '@/app/api/products/route';
import { GET as getProduct, PATCH as updateProductRoute } from '@/app/api/products/[id]/route';
import { DELETE as deleteProduct } from '@/app/api/products/[id]/delete/route';
import { requireAdmin, requireOperationalRole } from '@/lib/auth/guards';
import { verifyCSRFToken, getCSRFTokenFromRequest } from '@/lib/csrf';
import { apiSuccess, apiError } from '@/lib/api-response';
import {
  archiveProduct,
  createProduct,
  getProductById,
  listProducts,
  updateProduct,
} from '@/modules/products/catalog';

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockRequireOperationalRole = vi.mocked(requireOperationalRole);
const mockVerifyCSRFToken = vi.mocked(verifyCSRFToken);
const mockGetCSRFTokenFromRequest = vi.mocked(getCSRFTokenFromRequest);
const mockApiSuccess = vi.mocked(apiSuccess);
const mockApiError = vi.mocked(apiError);
const mockListProducts = vi.mocked(listProducts);
const mockGetProductById = vi.mocked(getProductById);
const mockCreateProduct = vi.mocked(createProduct);
const mockUpdateProduct = vi.mocked(updateProduct);
const mockArchiveProduct = vi.mocked(archiveProduct);

const adminUser: UserWithRoles = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  email: 'admin@example.com',
  name: 'Admin User',
  lastLoginAt: null,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  roles: [{ id: 1, name: 'admin', description: 'Administrator' }],
};

function jsonResponse<T>(data: T, status = 200) {
  return NextResponse.json(
    { success: true, data, meta: { timestamp: new Date().toISOString() } },
    { status }
  );
}

function jsonError(code: string, message: string, status = 500) {
  return NextResponse.json(
    { success: false, error: { code, message }, meta: { timestamp: new Date().toISOString() } },
    { status }
  );
}

function mockApiEnvelope() {
  mockApiSuccess.mockImplementation((data, options) => jsonResponse(data, options?.status ?? 200));
  mockApiError.mockImplementation((code, message, options) =>
    jsonError(code, message, options?.status ?? 500)
  );
}

const baseProduct = {
  id: 1,
  name: 'Test Product',
  description: 'Test description',
  price: '10.99',
  available: true,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-02T00:00:00Z'),
  ingredients: ['Ingredient 1', 'Ingredient 2'],
  ingredientIds: [1, 2],
};

const productDetail = {
  id: 1,
  name: 'Test Product',
  description: 'Test description',
  price: '10.99',
  available: true,
  ingredients: [{ id: 1, name: 'Ingredient 1' }],
};

describe('/api/products', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiEnvelope();

    // Default: authenticated admin with a valid CSRF token
    mockRequireAdmin.mockResolvedValue({ ok: true, user: adminUser });
    mockRequireOperationalRole.mockResolvedValue({ ok: true, user: adminUser });
    mockVerifyCSRFToken.mockResolvedValue(true);
    mockGetCSRFTokenFromRequest.mockResolvedValue('test-token');
    mockListProducts.mockResolvedValue([baseProduct]);
    mockGetProductById.mockResolvedValue(productDetail);
    mockCreateProduct.mockResolvedValue({ ok: true, product: { id: 7 } });
    mockUpdateProduct.mockResolvedValue({ ok: true });
    mockArchiveProduct.mockResolvedValue({ ok: true });
  });

  describe('GET /api/products', () => {
    it('requires an operational role', async () => {
      mockRequireOperationalRole.mockResolvedValue({ ok: false, reason: 'unauthorized' });
      const unauthorized = await getProducts();
      expect(unauthorized.status).toBe(401);

      mockRequireOperationalRole.mockResolvedValue({ ok: false, reason: 'forbidden' });
      const forbidden = await getProducts();
      expect(forbidden.status).toBe(403);
    });

    it('returns the shared product catalog projection', async () => {
      const response = await getProducts();
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data).toEqual([
        {
          ...baseProduct,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-02T00:00:00.000Z',
        },
      ]);
      expect(mockListProducts).toHaveBeenCalledTimes(1);
    });

    it('returns a generic 500 without leaking database errors on catalog outage', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockListProducts.mockRejectedValue(new Error('db down'));

      const response = await getProducts();
      const result = await response.json();

      expect(response.status).toBe(500);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('INTERNAL_ERROR');
      expect(result.error.message).toBe('Failed to fetch products');
      expect(errorSpy).toHaveBeenCalledWith('[products] Product catalog fetch failed', {
        errorName: 'Error',
      });
      expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('db down');
      errorSpy.mockRestore();
    });
  });

  describe('POST /api/products', () => {
    it('should return 401 when user is not authenticated', async () => {
      mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'unauthorized' });

      const request = new NextRequest('http://localhost:3000/api/products', {
        method: 'POST',
        body: JSON.stringify({ name: 'New Product', price: '15.99' }),
      });

      const response = await createProductRoute(request);
      const result = await response.json();

      expect(response.status).toBe(401);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('UNAUTHORIZED');
      expect(mockCreateProduct).not.toHaveBeenCalled();
    });

    it('should return 403 when a non-admin user attempts to create', async () => {
      mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'forbidden' });

      const request = new NextRequest('http://localhost:3000/api/products', {
        method: 'POST',
        body: JSON.stringify({ name: 'New Product', price: '15.99', ingredientIds: [1, 2] }),
      });

      const response = await createProductRoute(request);
      const result = await response.json();

      expect(response.status).toBe(403);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('FORBIDDEN');
    });

    it('should return 403 when the CSRF token is invalid', async () => {
      mockVerifyCSRFToken.mockResolvedValue(false);

      const request = new NextRequest('http://localhost:3000/api/products', {
        method: 'POST',
        body: JSON.stringify({ name: 'New Product', price: '10' }),
      });

      const response = await createProductRoute(request);
      const result = await response.json();

      expect(response.status).toBe(403);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('CSRF_INVALID');
    });

    it('returns 400 for malformed JSON bodies without calling the catalog module', async () => {
      const request = new NextRequest('http://localhost:3000/api/products', {
        method: 'POST',
        body: 'not-json',
      });

      const response = await createProductRoute(request);
      expect(response.status).toBe(400);
      expect(mockCreateProduct).not.toHaveBeenCalled();
    });

    it('maps catalog validation failures to 400 with the first issue message', async () => {
      mockCreateProduct.mockResolvedValue({
        ok: false,
        error: { code: 'validation', message: 'Name is required' },
      });
      const request = new NextRequest('http://localhost:3000/api/products', {
        method: 'POST',
        body: JSON.stringify({ description: 'missing name and price' }),
      });

      const response = await createProductRoute(request);
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('VALIDATION_ERROR');
      expect(result.error.message).toBe('Name is required');
      expect(mockCreateProduct).toHaveBeenCalledWith({ description: 'missing name and price' });
    });

    it('maps invalid ingredients to the translated validation error', async () => {
      mockCreateProduct.mockResolvedValue({
        ok: false,
        error: { code: 'invalid_ingredients' },
      });
      const request = new NextRequest('http://localhost:3000/api/products', {
        method: 'POST',
        body: JSON.stringify({ name: 'New Product', price: '15.99', ingredientIds: [999] }),
      });

      const response = await createProductRoute(request);
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('VALIDATION_ERROR');
      expect(result.error.message).toBe('invalidIngredients');
    });

    it('delegates creation and returns 201 with the created product id', async () => {
      const body = {
        name: 'New Product',
        description: 'Product description',
        price: '15.99',
        available: true,
        ingredientIds: [1, 2],
      };
      const request = new NextRequest('http://localhost:3000/api/products', {
        method: 'POST',
        body: JSON.stringify(body),
      });

      const response = await createProductRoute(request);
      const result = await response.json();

      expect(response.status).toBe(201);
      expect(result.success).toBe(true);
      expect(result.data).toEqual({ product: { id: 7 } });
      expect(mockCreateProduct).toHaveBeenCalledWith(body);
    });

    it('logs unexpected creation failures without leaking the raw error', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockCreateProduct.mockRejectedValue(new Error('db down'));
      const request = new NextRequest('http://localhost:3000/api/products', {
        method: 'POST',
        body: JSON.stringify({ name: 'New Product', price: '15.99' }),
      });

      const response = await createProductRoute(request);
      const result = await response.json();

      expect(response.status).toBe(500);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('INTERNAL_ERROR');
      expect(result.error.message).toBe('createFailed');
      expect(errorSpy).toHaveBeenCalledWith('[products] Product creation failed', {
        errorName: 'Error',
      });
      expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('db down');
      errorSpy.mockRestore();
    });
  });

  describe('GET /api/products/[id]', () => {
    it('requires an operational role and validates the id', async () => {
      mockRequireOperationalRole.mockResolvedValue({ ok: false, reason: 'forbidden' });
      const denied = await getProduct({} as NextRequest, { params: Promise.resolve({ id: '1' }) });
      expect(denied.status).toBe(403);

      mockRequireOperationalRole.mockResolvedValue({ ok: true, user: adminUser });
      const badId = await getProduct({} as NextRequest, {
        params: Promise.resolve({ id: '1abc' }),
      });
      expect(badId.status).toBe(400);
      expect(mockGetProductById).not.toHaveBeenCalled();
    });

    it('returns 404 for non-existent product', async () => {
      mockGetProductById.mockResolvedValue(null);

      const response = await getProduct({} as NextRequest, {
        params: Promise.resolve({ id: '999' }),
      });
      const result = await response.json();

      expect(response.status).toBe(404);
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('NOT_FOUND');
      expect(mockGetProductById).toHaveBeenCalledWith(999);
    });

    it('returns the product detail projection', async () => {
      const response = await getProduct({} as NextRequest, {
        params: Promise.resolve({ id: '1' }),
      });
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(productDetail);
    });

    it('returns a generic 500 and logs the product id on read outage', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockGetProductById.mockRejectedValue(new Error('db down'));

      const response = await getProduct({} as NextRequest, {
        params: Promise.resolve({ id: '1' }),
      });
      const result = await response.json();

      expect(response.status).toBe(500);
      expect(result.error.code).toBe('INTERNAL_ERROR');
      expect(result.error.message).toBe('Failed to retrieve product');
      expect(errorSpy).toHaveBeenCalledWith('[products] Product fetch failed', {
        productId: 1,
        errorName: 'Error',
      });
      expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('db down');
      errorSpy.mockRestore();
    });
  });

  describe('PATCH /api/products/[id]', () => {
    it('should return 403 when a non-admin user calls update', async () => {
      mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'forbidden' });
      const params = Promise.resolve({ id: '1' });

      const request = new NextRequest('http://localhost:3000/api/products/1', {
        method: 'PATCH',
        body: JSON.stringify({ name: 'Updated' }),
      });

      const response = await updateProductRoute(request, { params });
      const result = await response.json();

      expect(response.status).toBe(403);
      expect(result.error.code).toBe('FORBIDDEN');
    });

    it('should return 403 when the CSRF token is missing', async () => {
      mockGetCSRFTokenFromRequest.mockResolvedValue(null);
      const params = Promise.resolve({ id: '1' });

      const request = new NextRequest('http://localhost:3000/api/products/1', {
        method: 'PATCH',
        body: JSON.stringify({ name: 'Updated' }),
      });

      const response = await updateProductRoute(request, { params });
      const result = await response.json();

      expect(response.status).toBe(403);
      expect(result.error.code).toBe('CSRF_INVALID');
    });

    it('rejects non-integer ids and malformed JSON as validation errors', async () => {
      const badId = await updateProductRoute(
        new NextRequest('http://localhost:3000/api/products/1abc', {
          method: 'PATCH',
          body: JSON.stringify({ name: 'Updated' }),
        }),
        { params: Promise.resolve({ id: '1abc' }) }
      );
      expect(badId.status).toBe(400);

      const malformed = await updateProductRoute(
        new NextRequest('http://localhost:3000/api/products/1', {
          method: 'PATCH',
          body: 'not-json',
        }),
        { params: Promise.resolve({ id: '1' }) }
      );
      expect(malformed.status).toBe(400);
      expect(mockUpdateProduct).not.toHaveBeenCalled();
    });

    it('delegates update arguments and returns the success envelope', async () => {
      const body = { name: 'Updated', ingredientIds: [3] };
      const response = await updateProductRoute(
        new NextRequest('http://localhost:3000/api/products/1', {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
        { params: Promise.resolve({ id: '1' }) }
      );
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data).toEqual({});
      expect(mockUpdateProduct).toHaveBeenCalledWith(1, body);
    });

    it('maps validation, invalid ingredient, and not-found domain results', async () => {
      mockUpdateProduct.mockResolvedValueOnce({
        ok: false,
        error: { code: 'validation', message: 'Price must be a valid positive number' },
      });
      const invalid = await updateProductRoute(
        new NextRequest('http://localhost:3000/api/products/1', {
          method: 'PATCH',
          body: JSON.stringify({ price: '15.500' }),
        }),
        { params: Promise.resolve({ id: '1' }) }
      );
      expect(invalid.status).toBe(400);
      expect((await invalid.json()).error.message).toBe('Price must be a valid positive number');

      mockUpdateProduct.mockResolvedValueOnce({
        ok: false,
        error: { code: 'invalid_ingredients' },
      });
      const invalidIngredients = await updateProductRoute(
        new NextRequest('http://localhost:3000/api/products/1', {
          method: 'PATCH',
          body: JSON.stringify({ ingredientIds: [999] }),
        }),
        { params: Promise.resolve({ id: '1' }) }
      );
      expect(invalidIngredients.status).toBe(400);
      expect((await invalidIngredients.json()).error.message).toBe('invalidIngredients');

      mockUpdateProduct.mockResolvedValueOnce({
        ok: false,
        error: { code: 'not_found' },
      });
      const missing = await updateProductRoute(
        new NextRequest('http://localhost:3000/api/products/999', {
          method: 'PATCH',
          body: JSON.stringify({ name: 'Updated' }),
        }),
        { params: Promise.resolve({ id: '999' }) }
      );
      expect(missing.status).toBe(404);
      expect((await missing.json()).error.code).toBe('NOT_FOUND');
    });

    it('logs update failures with the product correlation id and no raw message', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockUpdateProduct.mockRejectedValueOnce(new Error('db down'));
      const response = await updateProductRoute(
        new NextRequest('http://localhost:3000/api/products/1', {
          method: 'PATCH',
          body: JSON.stringify({ name: 'Updated' }),
        }),
        { params: Promise.resolve({ id: '1' }) }
      );
      expect(response.status).toBe(500);
      expect(errorSpy).toHaveBeenCalledWith('[products] Product update failed', {
        productId: 1,
        errorName: 'Error',
      });
      expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('db down');
      errorSpy.mockRestore();
    });
  });

  describe('DELETE /api/products/[id]', () => {
    it('should return 401 when user is not authenticated', async () => {
      mockRequireAdmin.mockResolvedValue({ ok: false, reason: 'unauthorized' });
      const params = Promise.resolve({ id: '1' });

      const response = await deleteProduct({} as NextRequest, { params });
      const result = await response.json();

      expect(response.status).toBe(401);
      expect(result.error.code).toBe('UNAUTHORIZED');
      expect(mockArchiveProduct).not.toHaveBeenCalled();
    });

    it('should return 403 when CSRF is invalid', async () => {
      mockVerifyCSRFToken.mockResolvedValue(false);
      const params = Promise.resolve({ id: '1' });

      const response = await deleteProduct({} as NextRequest, { params });
      const result = await response.json();

      expect(response.status).toBe(403);
      expect(result.error.code).toBe('CSRF_INVALID');
    });

    it('rejects invalid ids and maps missing rows to 404', async () => {
      const invalid = await deleteProduct({} as NextRequest, {
        params: Promise.resolve({ id: 'abc' }),
      });
      expect(invalid.status).toBe(400);
      expect(mockArchiveProduct).not.toHaveBeenCalled();

      mockArchiveProduct.mockResolvedValueOnce({
        ok: false,
        error: { code: 'not_found' },
      });
      const missing = await deleteProduct({} as NextRequest, {
        params: Promise.resolve({ id: '1' }),
      });
      expect(missing.status).toBe(404);
      expect(mockArchiveProduct).toHaveBeenCalledWith(1);
    });

    it('should soft delete product successfully', async () => {
      const params = Promise.resolve({ id: '1' });

      const response = await deleteProduct({} as NextRequest, { params });
      const result = await response.json();

      expect(response.status).toBe(200);
      expect(result.success).toBe(true);
      expect(result.data).toEqual({});
      expect(mockArchiveProduct).toHaveBeenCalledWith(1);
    });

    it('logs archive failures with the product correlation id and no raw message', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockArchiveProduct.mockRejectedValueOnce(new Error('db down'));
      const response = await deleteProduct({} as NextRequest, {
        params: Promise.resolve({ id: '1' }),
      });

      expect(response.status).toBe(500);
      expect(errorSpy).toHaveBeenCalledWith('[products] Product archive failed', {
        productId: 1,
        errorName: 'Error',
      });
      expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('db down');
      errorSpy.mockRestore();
    });
  });
});
