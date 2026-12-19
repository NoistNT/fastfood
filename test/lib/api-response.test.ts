import { describe, expect, it } from 'vitest';

import {
  apiSuccess,
  apiError,
  withPagination,
  ERROR_CODES,
  SUCCESS_MESSAGES,
} from '@/lib/api-response';

describe('apiSuccess', () => {
  it('returns the standard success envelope with data and timestamp', async () => {
    const data = { id: 1, name: 'Test' };
    const response = apiSuccess(data);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    const body = await response.json();
    expect(body).toEqual({
      success: true,
      data,
      meta: { timestamp: expect.any(String) },
    });
    expect(Number.isNaN(Date.parse(body.meta.timestamp))).toBe(false);
  });

  it('returns success response with custom status and meta', async () => {
    const data = { message: 'Created' };
    const response = apiSuccess(data, {
      status: 201,
      meta: { requestId: 'req-123' },
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      success: true,
      data,
      meta: { timestamp: expect.any(String), requestId: 'req-123' },
    });
  });

  it('handles empty data', async () => {
    const response = apiSuccess(null);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      data: null,
      meta: { timestamp: expect.any(String) },
    });
  });
});

describe('apiError', () => {
  it('returns the standard error envelope with code, message, and timestamp', async () => {
    const response = apiError(ERROR_CODES.NOT_FOUND, 'Resource not found');

    expect(response.status).toBe(500);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(await response.json()).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Resource not found',
      },
      meta: { timestamp: expect.any(String) },
    });
  });

  it('returns error response with custom status and details', async () => {
    const details = { field: 'email', reason: 'invalid format' };
    const response = apiError(ERROR_CODES.VALIDATION_ERROR, 'Validation failed', {
      details,
      status: 400,
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details,
      },
      meta: { timestamp: expect.any(String) },
    });
  });

  it('includes meta data with timestamp and requestId', async () => {
    const response = apiError(ERROR_CODES.INTERNAL_ERROR, 'Server error', {
      meta: { requestId: 'req-456' },
    });

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Server error',
      },
      meta: { timestamp: expect.any(String), requestId: 'req-456' },
    });
  });
});

describe('withPagination', () => {
  it('calculates pagination metadata correctly', () => {
    const data = [1, 2, 3, 4, 5];
    const result = withPagination(data, {
      page: 1,
      limit: 10,
      total: 25,
    });

    expect(result.data).toEqual([1, 2, 3, 4, 5]);
    expect(result.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 25,
      totalPages: 3, // Math.ceil(25/10) = 3
    });
  });

  it('handles exact division', () => {
    const data = ['a', 'b'];
    const result = withPagination(data, {
      page: 2,
      limit: 5,
      total: 10,
    });

    expect(result.pagination.totalPages).toBe(2); // Math.ceil(10/5) = 2
  });

  it('handles remainder in division', () => {
    const data = [1];
    const result = withPagination(data, {
      page: 1,
      limit: 3,
      total: 7,
    });

    expect(result.pagination.totalPages).toBe(3); // Math.ceil(7/3) = 3
  });

  it('handles empty data array', () => {
    const data: number[] = [];
    const result = withPagination(data, {
      page: 1,
      limit: 10,
      total: 0,
    });

    expect(result.data).toEqual([]);
    expect(result.pagination.totalPages).toBe(0);
  });

  it('handles single page', () => {
    const data = ['item'];
    const result = withPagination(data, {
      page: 1,
      limit: 10,
      total: 1,
    });

    expect(result.pagination.totalPages).toBe(1);
  });
});

describe('ERROR_CODES', () => {
  it('contains expected authentication error codes', () => {
    expect(ERROR_CODES.UNAUTHORIZED).toBe('UNAUTHORIZED');
    expect(ERROR_CODES.FORBIDDEN).toBe('FORBIDDEN');
    expect(ERROR_CODES.TOKEN_EXPIRED).toBe('TOKEN_EXPIRED');
  });

  it('contains expected validation error codes', () => {
    expect(ERROR_CODES.VALIDATION_ERROR).toBe('VALIDATION_ERROR');
    expect(ERROR_CODES.INVALID_INPUT).toBe('INVALID_INPUT');
  });

  it('contains expected business logic error codes', () => {
    expect(ERROR_CODES.NOT_FOUND).toBe('NOT_FOUND');
    expect(ERROR_CODES.ALREADY_EXISTS).toBe('ALREADY_EXISTS');
    expect(ERROR_CODES.INSUFFICIENT_PERMISSIONS).toBe('INSUFFICIENT_PERMISSIONS');
  });

  it('contains expected system error codes', () => {
    expect(ERROR_CODES.INTERNAL_ERROR).toBe('INTERNAL_ERROR');
    expect(ERROR_CODES.DATABASE_ERROR).toBe('DATABASE_ERROR');
    expect(ERROR_CODES.EXTERNAL_SERVICE_ERROR).toBe('EXTERNAL_SERVICE_ERROR');
  });

  it('contains expected security error codes', () => {
    expect(ERROR_CODES.RATE_LIMIT_EXCEEDED).toBe('RATE_LIMIT_EXCEEDED');
    expect(ERROR_CODES.CSRF_INVALID).toBe('CSRF_INVALID');
  });
});

describe('SUCCESS_MESSAGES', () => {
  it('contains expected success messages', () => {
    expect(SUCCESS_MESSAGES.CREATED).toBe('Resource created successfully');
    expect(SUCCESS_MESSAGES.UPDATED).toBe('Resource updated successfully');
    expect(SUCCESS_MESSAGES.DELETED).toBe('Resource deleted successfully');
    expect(SUCCESS_MESSAGES.RETRIEVED).toBe('Data retrieved successfully');
  });
});
