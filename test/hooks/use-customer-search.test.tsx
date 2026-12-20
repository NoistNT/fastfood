import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useCustomerSearch } from '@/modules/dashboard/customer-search-request';
import { customers, searchResponse } from '@/test/utils/customer-search-fixtures';

describe('useCustomerSearch', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('debounces the latest query by 300ms and requires two trimmed characters', async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = vi.fn().mockResolvedValue(searchResponse());
      vi.stubGlobal('fetch', fetchMock);
      const { result } = renderHook(() => useCustomerSearch());

      act(() => result.current.setQuery(' a '));
      expect(result.current.searchActive).toBe(false);
      expect(result.current.isSearching).toBe(false);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(400);
      });
      expect(fetchMock).not.toHaveBeenCalled();

      act(() => result.current.setQuery('an'));
      expect(result.current.searchActive).toBe(true);
      expect(result.current.isSearching).toBe(true);
      act(() => result.current.setQuery(' ana '));
      expect(fetchMock).not.toHaveBeenCalled();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(299);
      });
      expect(fetchMock).not.toHaveBeenCalled();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledWith('/api/customers/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: 'ana' }),
        signal: expect.any(AbortSignal),
      });

      await act(async () => {
        await Promise.resolve();
      });
      expect(result.current.results).toEqual(customers);
      expect(result.current.isSearching).toBe(false);
      expect(result.current.searchError).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not search while disabled and starts once enabled', async () => {
    const fetchMock = vi.fn().mockResolvedValue(searchResponse());
    vi.stubGlobal('fetch', fetchMock);
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useCustomerSearch({ enabled }),
      { initialProps: { enabled: false } }
    );

    act(() => result.current.setQuery('ana'));
    expect(result.current.searchActive).toBe(false);
    expect(result.current.isSearching).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(fetchMock).not.toHaveBeenCalled();

    rerender({ enabled: true });
    expect(result.current.searchActive).toBe(true);
    await waitFor(() => expect(result.current.results).toEqual(customers), { timeout: 1500 });
  });

  it('aborts the in-flight search on query change and unmount', async () => {
    const signals: AbortSignal[] = [];
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.signal) signals.push(init.signal);
      return new Promise(() => {});
    });
    vi.stubGlobal('fetch', fetchMock);
    const { result, unmount } = renderHook(() => useCustomerSearch());

    act(() => result.current.setQuery('ana'));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1), { timeout: 1500 });
    expect(signals[0]?.aborted).toBe(false);

    act(() => result.current.setQuery('bet'));
    await waitFor(() => expect(signals[0]?.aborted).toBe(true));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2), { timeout: 1500 });
    expect(signals[1]?.aborted).toBe(false);

    unmount();
    expect(signals[1]?.aborted).toBe(true);
  });

  it('ignores stale responses and errors after the query changed', async () => {
    let resolveFirst!: (value: unknown) => void;
    let rejectSecond!: (reason: unknown) => void;
    let resolveThird!: (value: unknown) => void;
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            rejectSecond = reject;
          })
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveThird = resolve;
          })
      );
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useCustomerSearch());

    act(() => result.current.setQuery('ana'));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1), { timeout: 1500 });
    act(() => result.current.setQuery('bet'));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2), { timeout: 1500 });

    resolveFirst(searchResponse([customers[0]]));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(result.current.results).toEqual([]);
    expect(result.current.isSearching).toBe(true);
    expect(result.current.searchError).toBe(false);

    act(() => result.current.setQuery('ana'));
    rejectSecond(new Error('network'));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3), { timeout: 1500 });
    expect(result.current.results).toEqual([]);
    expect(result.current.searchError).toBe(false);
    expect(result.current.isSearching).toBe(true);

    resolveThird(searchResponse([customers[1]]));
    await waitFor(() => expect(result.current.results).toEqual([customers[1]]), { timeout: 1500 });
    expect(result.current.isSearching).toBe(false);
  });

  it('exposes lookup errors, clears cached results below two characters, and retries the query', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(searchResponse())
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(searchResponse([customers[1]]));
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useCustomerSearch());

    act(() => result.current.setQuery('ana'));
    await waitFor(() => expect(result.current.results).toEqual(customers), { timeout: 1500 });

    act(() => result.current.setQuery('a'));
    expect(result.current.searchActive).toBe(false);
    expect(result.current.results).toEqual([]);
    expect(result.current.searchError).toBe(false);

    act(() => result.current.setQuery('bet'));
    await waitFor(() => expect(result.current.searchError).toBe(true), { timeout: 1500 });
    expect(result.current.results).toEqual([]);
    expect(result.current.isSearching).toBe(false);

    act(() => result.current.retry());
    expect(result.current.searchError).toBe(false);
    expect(result.current.isSearching).toBe(true);
    await waitFor(() => expect(result.current.results).toEqual([customers[1]]), { timeout: 1500 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('reports successful results to the consumer with the trimmed query, clears results, and resets cleanly', async () => {
    const fetchMock = vi.fn().mockResolvedValue(searchResponse());
    vi.stubGlobal('fetch', fetchMock);
    const onResults = vi.fn();
    const { result } = renderHook(() => useCustomerSearch({ onResults }));

    act(() => result.current.setQuery(' Ana '));
    await waitFor(() => expect(result.current.results).toEqual(customers), { timeout: 1500 });
    expect(onResults).toHaveBeenCalledWith(customers, 'Ana');

    act(() => result.current.clear());
    expect(result.current.query).toBe(' Ana ');
    expect(result.current.results).toEqual([]);
    expect(result.current.isSearching).toBe(false);
    expect(result.current.searchError).toBe(false);

    act(() => result.current.reset());
    expect(result.current.query).toBe('');
    expect(result.current.results).toEqual([]);
    expect(result.current.isSearching).toBe(false);
    expect(result.current.searchActive).toBe(false);
    expect(result.current.searchError).toBe(false);
  });

  it('supports consuming successful results without storing them', async () => {
    const fetchMock = vi.fn().mockResolvedValue(searchResponse());
    vi.stubGlobal('fetch', fetchMock);
    const onResults = vi.fn(() => true);
    const { result } = renderHook(() => useCustomerSearch({ onResults }));

    act(() => result.current.setQuery('ana'));
    await waitFor(() => expect(onResults).toHaveBeenCalledWith(customers, 'ana'), {
      timeout: 1500,
    });
    expect(result.current.results).toEqual([]);
    expect(result.current.searchError).toBe(false);
  });

  it('can send the raw query body and retain previous results while refreshing', async () => {
    let resolveSecond!: (value: unknown) => void;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(searchResponse([customers[0]]))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecond = resolve;
          })
      );
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() =>
      useCustomerSearch({ trimRequestQuery: false, keepPreviousResults: true })
    );

    act(() => result.current.setQuery(' Ana '));
    await waitFor(() => expect(result.current.results).toEqual([customers[0]]), { timeout: 1500 });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/customers/search',
      expect.objectContaining({ body: JSON.stringify({ query: ' Ana ' }) })
    );

    act(() => result.current.setQuery(' Bet '));
    expect(result.current.results).toEqual([customers[0]]);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2), { timeout: 1500 });
    expect(result.current.results).toEqual([customers[0]]);
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/customers/search',
      expect.objectContaining({ body: JSON.stringify({ query: ' Bet ' }) })
    );

    resolveSecond(searchResponse([customers[1]]));
    await waitFor(() => expect(result.current.results).toEqual([customers[1]]), { timeout: 1500 });
  });
});
