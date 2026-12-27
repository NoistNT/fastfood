import type { CreateCustomerDraft } from '@/modules/dashboard/intake-customer';
import type { KeyboardEvent } from 'react';

import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createCustomerDraft,
  createCustomerDraftFromSelected,
  deliveryDestinationPrefill,
  findExactPhoneMatch,
  isSelectedCustomerPhoneMissing,
  resolveIntakeCustomerMode,
  useIntakeCustomer,
} from '@/modules/dashboard/intake-customer';
import { customers, searchResponse } from '@/test/utils/customer-search-fixtures';

function keydown(key: string) {
  return { key, preventDefault: vi.fn() } as unknown as KeyboardEvent<HTMLInputElement>;
}

describe('intake-customer helpers', () => {
  it('matches an exact normalized phone query', () => {
    expect(findExactPhoneMatch(customers, '+54 9 11 2345-6789')).toBe(customers[0]);
    expect(findExactPhoneMatch(customers, '5491123456789')).toBe(customers[0]);
    expect(findExactPhoneMatch(customers, '5491100000000')).toBeUndefined();
    expect(findExactPhoneMatch(customers, 'Ana')).toBeUndefined();
  });

  it('seeds create-mode contact fields from the search query', () => {
    expect(createCustomerDraft('  Nueva  ')).toEqual({ personName: 'Nueva' });
    expect(createCustomerDraft('+54 9 11 5555-0100')).toEqual({
      personPhone: '+54 9 11 5555-0100',
    });
    expect(createCustomerDraft('Carla 12')).toEqual({ personName: 'Carla 12' });
    expect(createCustomerDraft('mark ruddigger')).toEqual({ personName: 'Mark Ruddigger' });
    expect(createCustomerDraft('   ')).toEqual({});
  });

  it('builds a new-customer draft from a selected phone-less contact', () => {
    expect(createCustomerDraftFromSelected(customers[0])).toEqual({
      personName: 'Ana',
      personAddress: 'Calle 1',
    });
    expect(createCustomerDraftFromSelected(customers[1])).toEqual({ personName: 'Beto' });
  });

  it('centralizes delivery-destination prefill policy on the usual saved address', () => {
    expect(deliveryDestinationPrefill('pickup', customers[0])).toBeNull();
    expect(deliveryDestinationPrefill('delivery', null)).toBeNull();
    expect(deliveryDestinationPrefill('delivery', customers[0])).toEqual({
      savedAddressId: 'a1',
      saveAddress: true,
      deliveryAddress: '',
      deliveryDirections: '',
    });
    expect(deliveryDestinationPrefill('delivery', customers[1])).toEqual({
      savedAddressId: '',
      saveAddress: true,
      deliveryAddress: '',
      deliveryDirections: '',
    });
    const multi = {
      ...customers[0],
      addresses: [
        { id: 'a1', address: 'Calle 1', directions: '', isDefault: false },
        { id: 'a2', address: 'Calle 2', directions: '', isDefault: true },
      ],
    };
    expect(deliveryDestinationPrefill('delivery', multi)).toEqual({
      savedAddressId: 'a2',
      saveAddress: true,
      deliveryAddress: '',
      deliveryDirections: '',
    });
    expect(createCustomerDraftFromSelected(multi)).toEqual({
      personName: 'Ana',
      personAddress: 'Calle 2',
    });
  });

  it('resolves mode and phone-missing helpers', () => {
    expect(resolveIntakeCustomerMode('create', null)).toBe('create');
    expect(resolveIntakeCustomerMode('create', customers[0])).toBe('search');
    expect(isSelectedCustomerPhoneMissing(customers[0], true)).toBe(false);
    expect(isSelectedCustomerPhoneMissing(customers[1], true)).toBe(true);
    expect(isSelectedCustomerPhoneMissing(customers[1], false)).toBe(false);
    expect(isSelectedCustomerPhoneMissing(null, true)).toBe(false);
  });
});

describe('useIntakeCustomer', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the search term in a POST JSON body with an abort signal', async () => {
    const fetchMock = vi.fn().mockResolvedValue(searchResponse());
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useIntakeCustomer());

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

  it('debounces lookups and requests only the latest query', async () => {
    const fetchMock = vi.fn().mockResolvedValue(searchResponse());
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useIntakeCustomer());

    act(() => {
      result.current.handleQueryChange('an');
    });
    act(() => {
      result.current.handleQueryChange('ana');
    });

    expect(result.current.isSearching).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1), { timeout: 1500 });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/customers/search',
      expect.objectContaining({ body: JSON.stringify({ query: 'ana' }) })
    );
  });

  it('aborts the in-flight search on unmount', async () => {
    let signal: AbortSignal | undefined;
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise(() => {});
    });
    vi.stubGlobal('fetch', fetchMock);

    const { result, unmount } = renderHook(() => useIntakeCustomer());
    act(() => {
      result.current.handleQueryChange('ana');
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalled(), { timeout: 1500 });
    unmount();
    await waitFor(() => expect(signal?.aborted).toBe(true));
  });

  it('aborts the previous search when the query changes', async () => {
    const signals: AbortSignal[] = [];
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.signal) signals.push(init.signal);
      return new Promise(() => {});
    });
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useIntakeCustomer());
    act(() => {
      result.current.handleQueryChange('an');
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1), { timeout: 1500 });

    act(() => {
      result.current.handleQueryChange('ana');
    });
    await waitFor(() => expect(signals[0]?.aborted).toBe(true));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2), { timeout: 1500 });
    expect(signals[1]?.aborted).toBe(false);
  });

  it('auto-selects an exact phone match and clears search results', async () => {
    const fetchMock = vi.fn().mockResolvedValue(searchResponse());
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useIntakeCustomer());
    act(() => {
      result.current.handleQueryChange('5491123456789');
    });

    expect(result.current.isSearching).toBe(true);
    await waitFor(() => expect(result.current.selectedCustomer).toEqual(customers[0]), {
      timeout: 1500,
    });
    expect(result.current.mode).toBe('search');
    expect(result.current.visibleResults).toEqual([]);
    expect(result.current.isSearching).toBe(false);
    expect(result.current.activeResultIndex).toBe(-1);
  });

  it('surfaces lookup failures and retries the same query', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(searchResponse());
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useIntakeCustomer());
    act(() => {
      result.current.handleQueryChange('ana');
    });

    expect(result.current.isSearching).toBe(true);
    await waitFor(() => expect(result.current.isSearching).toBe(false), { timeout: 1500 });
    expect(result.current.visibleResults).toEqual([]);
    expect(result.current.searchError).toBe(true);

    act(() => result.current.retrySearch());
    expect(result.current.searchError).toBe(false);
    await waitFor(() => expect(result.current.visibleResults).toEqual(customers), {
      timeout: 1500,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('owns the active keyboard result index and selection', async () => {
    const fetchMock = vi.fn().mockResolvedValue(searchResponse());
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useIntakeCustomer());
    act(() => {
      result.current.handleQueryChange('an');
    });
    await waitFor(() => expect(result.current.visibleResults).toHaveLength(2), {
      timeout: 1500,
    });

    const down = keydown('ArrowDown');
    act(() => result.current.handleSearchKeyDown(down));
    expect(down.preventDefault).toHaveBeenCalled();
    expect(result.current.activeResultIndex).toBe(0);

    act(() => result.current.handleSearchKeyDown(keydown('ArrowUp')));
    expect(result.current.activeResultIndex).toBe(1);

    act(() => result.current.handleSearchKeyDown(keydown('ArrowDown')));
    expect(result.current.activeResultIndex).toBe(0);

    act(() => result.current.handleSearchKeyDown(keydown('ArrowDown')));
    expect(result.current.activeResultIndex).toBe(1);

    const enter = keydown('Enter');
    act(() => result.current.handleSearchKeyDown(enter));
    expect(enter.preventDefault).toHaveBeenCalled();
    expect(result.current.selectedCustomer).toEqual(customers[1]);
    expect(result.current.activeResultIndex).toBe(-1);
  });

  it('selects the first result on Enter even before arrowing into the list', async () => {
    const fetchMock = vi.fn().mockResolvedValue(searchResponse());
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useIntakeCustomer());
    act(() => {
      result.current.handleQueryChange('an');
    });
    await waitFor(() => expect(result.current.visibleResults).toHaveLength(2), {
      timeout: 1500,
    });

    const enter = keydown('Enter');
    act(() => result.current.handleSearchKeyDown(enter));
    expect(enter.preventDefault).toHaveBeenCalled();
    expect(result.current.selectedCustomer).toEqual(customers[0]);
  });

  it('resets the query on Escape and resets active index on query change', async () => {
    const fetchMock = vi.fn().mockResolvedValue(searchResponse());
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useIntakeCustomer());
    act(() => {
      result.current.handleQueryChange('an');
    });
    await waitFor(() => expect(result.current.visibleResults).toHaveLength(2), {
      timeout: 1500,
    });
    act(() => result.current.handleSearchKeyDown(keydown('ArrowDown')));
    expect(result.current.activeResultIndex).toBe(0);

    act(() => result.current.handleQueryChange('be'));
    expect(result.current.activeResultIndex).toBe(-1);

    const escape = keydown('Escape');
    act(() => result.current.handleSearchKeyDown(escape));
    expect(escape.preventDefault).toHaveBeenCalled();
    expect(result.current.query).toBe('');
    expect(result.current.visibleResults).toEqual([]);
    expect(result.current.isSearching).toBe(false);
  });

  it('switches between create/search modes, returns the create draft, and resets selection', () => {
    const { result } = renderHook(() => useIntakeCustomer());

    act(() => {
      result.current.handleQueryChange('Nueva');
    });
    let draft: CreateCustomerDraft | null = null;
    act(() => {
      draft = result.current.startCreateCustomer();
    });
    expect(draft).toEqual({ personName: 'Nueva' });
    expect(result.current.mode).toBe('create');
    expect(result.current.query).toBe('');

    act(() => result.current.backToSearch());
    expect(result.current.mode).toBe('search');

    act(() => result.current.selectCustomer(customers[0]));
    expect(result.current.selectedCustomer).toEqual(customers[0]);
    expect(result.current.mode).toBe('search');

    act(() => result.current.handleQueryChange('an'));
    act(() => result.current.changeCustomer());
    expect(result.current.selectedCustomer).toBeNull();
    expect(result.current.query).toBe('');
  });
});
