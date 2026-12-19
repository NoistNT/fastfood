import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useCustomerSearch } from '@/modules/dashboard/use-customer-search';

const customers = [
  {
    id: 'c1',
    name: 'Ana',
    phoneNumber: '5491123456789',
    address: 'Calle 1',
    notes: 'Portón verde',
  },
];

describe('useCustomerSearch', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the search term in a POST JSON body with an abort signal', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ data: { customers } }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const onSelectCustomer = vi.fn();

    const { result } = renderHook(() => useCustomerSearch({ active: true, onSelectCustomer }));

    act(() => {
      result.current.handleQueryChange('ana');
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalled(), { timeout: 1500 });
    expect(fetchMock).toHaveBeenCalledWith('/api/customers/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'ana' }),
      signal: expect.any(AbortSignal),
    });
    await waitFor(() => expect(result.current.visibleResults).toEqual(customers));
  });

  it('aborts the in-flight search on unmount', async () => {
    let signal: AbortSignal | undefined;
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise(() => {});
    });
    vi.stubGlobal('fetch', fetchMock);

    const { result, unmount } = renderHook(() =>
      useCustomerSearch({ active: true, onSelectCustomer: vi.fn() })
    );
    act(() => {
      result.current.handleQueryChange('ana');
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalled(), { timeout: 1500 });
    unmount();
    await waitFor(() => expect(signal?.aborted).toBe(true));
  });
});
