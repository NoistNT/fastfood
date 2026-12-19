import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ApiError,
  CSRF_INVALIDATION_STORAGE_KEY,
  clearCSRFTokenCache,
  getCSRFToken,
  isAbortError,
  mutateJson,
  requestJson,
} from '@/modules/core/lib/api-client';

function jsonResponse(payload: unknown, init: { ok?: boolean; status?: number } = {}): Response {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: vi.fn().mockResolvedValue(payload),
  } as unknown as Response;
}

function csrfPayload(token = 'csrf-token') {
  return { success: true, data: { csrf_token: token } };
}

function mutationCalls(fetchMock: ReturnType<typeof vi.fn>, url: string) {
  return fetchMock.mock.calls.filter(([input]) => String(input) === url);
}

describe('api client transport', () => {
  beforeEach(() => {
    clearCSRFTokenCache();
  });

  afterEach(() => {
    clearCSRFTokenCache();
    vi.unstubAllGlobals();
  });

  it('shares one in-flight CSRF token fetch across concurrent mutations and caches it', async () => {
    let resolveCsrf!: (response: Response) => void;
    const csrfPromise = new Promise<Response>((resolve) => {
      resolveCsrf = resolve;
    });
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') return csrfPromise;
      return Promise.resolve(jsonResponse({ success: true, data: { ok: true } }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const first = mutateJson('/api/first', { json: { value: 1 } });
    const second = mutateJson('/api/second', { json: { value: 2 } });

    expect(fetchMock.mock.calls.filter(([input]) => String(input) === '/api/csrf')).toHaveLength(1);

    resolveCsrf(jsonResponse(csrfPayload('shared-token')));
    await Promise.all([first, second]);

    const firstCall = mutationCalls(fetchMock, '/api/first')[0][1] as RequestInit;
    const secondCall = mutationCalls(fetchMock, '/api/second')[0][1] as RequestInit;
    expect(firstCall.headers).toMatchObject({ 'x-csrf-token': 'shared-token' });
    expect(secondCall.headers).toMatchObject({ 'x-csrf-token': 'shared-token' });

    await mutateJson('/api/third', { json: { value: 3 } });
    expect(fetchMock.mock.calls.filter(([input]) => String(input) === '/api/csrf')).toHaveLength(1);
  });

  it('clears the cached token and ignores a stale in-flight token response', async () => {
    const csrfResolvers: Array<(response: Response) => void> = [];
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return new Promise<Response>((resolve) => {
          csrfResolvers.push(resolve);
        });
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const firstToken = getCSRFToken();
    expect(csrfResolvers).toHaveLength(1);
    clearCSRFTokenCache();
    csrfResolvers[0](jsonResponse(csrfPayload('stale-token')));
    expect(await firstToken).toBe('');

    const secondToken = getCSRFToken();
    expect(csrfResolvers).toHaveLength(2);
    csrfResolvers[1](jsonResponse(csrfPayload('fresh-token')));
    expect(await secondToken).toBe('fresh-token');

    expect(await getCSRFToken()).toBe('fresh-token');
    expect(csrfResolvers).toHaveLength(2);
  });

  it('invalidates the cached token when another tab clears it', async () => {
    let csrfCount = 0;
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        csrfCount += 1;
        return Promise.resolve(jsonResponse(csrfPayload(`token-${csrfCount}`)));
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(await getCSRFToken()).toBe('token-1');
    window.dispatchEvent(
      new StorageEvent('storage', { key: CSRF_INVALIDATION_STORAGE_KEY, newValue: '1' })
    );
    expect(await getCSRFToken()).toBe('token-2');
  });

  it('sends JSON headers and CSRF only on mutations', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return Promise.resolve(jsonResponse(csrfPayload()));
      }
      return Promise.resolve(jsonResponse({ success: true, data: { saved: true } }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const controller = new AbortController();
    const read = await requestJson<{ value: number }>('/api/read', {
      signal: controller.signal,
    });
    expect(read).toEqual({ saved: true });
    expect(fetchMock).toHaveBeenCalledWith('/api/read', { signal: controller.signal });
    expect(fetchMock.mock.calls.filter(([input]) => String(input) === '/api/csrf')).toHaveLength(0);

    const mutated = await mutateJson<{ saved: boolean }>('/api/write', {
      json: { name: 'Ana' },
    });
    expect(mutated).toEqual({ saved: true });
    expect(mutationCalls(fetchMock, '/api/write')[0][1]).toEqual({
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': 'csrf-token' },
      body: JSON.stringify({ name: 'Ana' }),
    });

    await mutateJson('/api/delete', { method: 'DELETE' });
    expect(mutationCalls(fetchMock, '/api/delete')[0][1]).toEqual({
      method: 'DELETE',
      headers: { 'x-csrf-token': 'csrf-token' },
    });

    await requestJson('/api/plain');
    expect(fetchMock).toHaveBeenLastCalledWith('/api/plain');
  });

  it('surfaces typed error code, message, details, and status', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Phone number already belongs to an existing customer',
            details: { customer: { id: 'c1', name: 'Ana' } },
          },
        },
        { ok: false, status: 400 }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    let caught: unknown;
    try {
      await requestJson('/api/customers');
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(caught).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Phone number already belongs to an existing customer',
      details: { customer: { id: 'c1', name: 'Ana' } },
      status: 400,
    });
  });

  it('uses the localized fallback for malformed error and success responses', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: vi.fn().mockRejectedValue(new SyntaxError('bad json')),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: vi.fn().mockRejectedValue(new SyntaxError('bad json')),
      })
      .mockResolvedValueOnce(jsonResponse({ success: true }))
      .mockResolvedValueOnce(jsonResponse({ success: true, data: { unexpected: true } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      requestJson('/api/error', { fallbackErrorMessage: 'No se pudo guardar' })
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'HTTP_500',
      message: 'No se pudo guardar',
    });

    await expect(
      requestJson('/api/malformed', { fallbackErrorMessage: 'No se pudo guardar' })
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INVALID_RESPONSE',
      message: 'No se pudo guardar',
    });

    await expect(
      requestJson('/api/missing-data', { fallbackErrorMessage: 'No se pudo guardar' })
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INVALID_RESPONSE',
      message: 'No se pudo guardar',
    });

    await expect(
      requestJson('/api/contract', {
        fallbackErrorMessage: 'No se pudo guardar',
        parse: () => {
          throw new Error('contract mismatch');
        },
      })
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INVALID_RESPONSE',
      message: 'No se pudo guardar',
    });
  });

  it('propagates abort while reading an error body', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError')),
    });
    vi.stubGlobal('fetch', fetchMock);

    let caught: unknown;
    try {
      await requestJson('/api/error', { fallbackErrorMessage: 'No se pudo guardar' });
    } catch (error) {
      caught = error;
    }

    expect(isAbortError(caught)).toBe(true);
    expect(caught).not.toBeInstanceOf(ApiError);
  });

  it('wraps network failures with the localized fallback', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      requestJson('/api/offline', { fallbackErrorMessage: 'Sin conexión' })
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'NETWORK_ERROR',
      message: 'Sin conexión',
    });
  });

  it('propagates abort errors instead of wrapping them', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const aborted = new AbortController();
    aborted.abort();
    await expect(requestJson('/api/never', { signal: aborted.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(fetchMock).not.toHaveBeenCalled();

    let resolveCsrf!: (response: Response) => void;
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return new Promise<Response>((resolve) => {
          resolveCsrf = resolve;
        });
      }
      return Promise.resolve(jsonResponse({ success: true, data: {} }));
    });
    const controller = new AbortController();
    const pendingMutation = mutateJson('/api/write', {
      json: { value: 1 },
      signal: controller.signal,
    });
    controller.abort();

    let caught: unknown;
    try {
      await pendingMutation;
    } catch (error) {
      caught = error;
    }
    expect(isAbortError(caught)).toBe(true);
    expect(caught).not.toBeInstanceOf(ApiError);
    expect(mutationCalls(fetchMock, '/api/write')).toHaveLength(0);
    resolveCsrf(jsonResponse(csrfPayload()));
    await Promise.resolve();
  });
});
