import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

import { errorMessage, errorMeta, logError, sanitizeLogMeta } from '@/lib/log-error';

describe('sanitizeLogMeta', () => {
  it('drops PII, bodies, tokens, user agents, search queries, IPs, and arbitrary keys', () => {
    expect(
      sanitizeLogMeta({
        email: 'a@b.com',
        phone: '123',
        phoneNumber: '123',
        name: 'Ana',
        fullName: 'Ana',
        contactName: 'Ana',
        contactPhone: '123',
        address: 'x',
        deliveryAddress: 'x',
        body: 'payload',
        password: 'x',
        passwordHash: 'x',
        passwordConfirm: 'x',
        token: 'x',
        secret: 'x',
        session: 'x',
        csrf: 'x',
        authorization: 'x',
        cookie: 'x',
        userAgent: 'x',
        query: 'ana',
        searchQuery: 'ana',
        ip: '1.2.3.4',
        clientIp: '1.2.3.4',
        cause: 'raw error message',
        arbitrary: 'value',
        orderId: 'o1',
      })
    ).toEqual({ orderId: 'o1' });
  });

  it('keeps allowlisted correlation IDs and safe error fields', () => {
    expect(
      sanitizeLogMeta({
        orderId: 'o1',
        ingredientId: 7,
        productId: 9,
        inventoryId: 'inv-1',
        alertId: 'alert-1',
        userId: 'u1',
        shortfallCount: 1,
        requested: 2,
        available: 0,
        limiter: 'ratelimit:auth',
        errorName: 'Error',
        errorCode: '23505',
      })
    ).toEqual({
      orderId: 'o1',
      ingredientId: 7,
      productId: 9,
      inventoryId: 'inv-1',
      alertId: 'alert-1',
      userId: 'u1',
      shortfallCount: 1,
      requested: 2,
      available: 0,
      limiter: 'ratelimit:auth',
      errorName: 'Error',
      errorCode: '23505',
    });
  });

  it('handles missing metadata', () => {
    expect(sanitizeLogMeta()).toEqual({});
    expect(sanitizeLogMeta({ cause: undefined })).toEqual({});
  });
});

describe('errorMessage', () => {
  it('extracts Error messages', () => {
    expect(errorMessage(new Error('db down'))).toBe('db down');
  });

  it('falls back for non-errors', () => {
    expect(errorMessage('string')).toBe('non-error thrown');
    expect(errorMessage(null)).toBe('non-error thrown');
  });
});

describe('errorMeta', () => {
  it('logs only the error class and code, never the message text', () => {
    const error = Object.assign(new Error('failed for ana@example.com postgres://secret'), {
      code: '23505',
    });

    expect(errorMeta(error, { orderId: 'o1', email: 'ana@example.com' })).toEqual({
      orderId: 'o1',
      email: 'ana@example.com',
      errorName: 'Error',
      errorCode: '23505',
    });
  });

  it('handles non-error throws without a message', () => {
    expect(errorMeta('raw string')).toEqual({ errorName: 'NonError' });
  });
});

describe('logError', () => {
  const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

  beforeEach(() => {
    errorSpy.mockClear();
  });

  afterEach(() => {
    errorSpy.mockReset();
  });

  it('logs a scoped line with sanitized metadata and no raw message', () => {
    logError('orders', 'Order creation failed', {
      ...errorMeta(new Error('ana@example.com secret'), { userId: 'u1' }),
      email: 'a@b.com',
    });

    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith('[orders] Order creation failed', {
      userId: 'u1',
      errorName: 'Error',
    });
    expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('ana@example.com');
  });
});
