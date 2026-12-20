import type { DashboardOrderView } from '@/modules/orders/types';

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildOrderHistoryQuery } from '@/modules/dashboard/order-history-state';
import { OrderHistoryView } from '@/modules/dashboard/components/order-history-view';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) =>
    `${namespace ? `${namespace}.` : ''}${key}${values ? `:${JSON.stringify(values)}` : ''}`,
  useLocale: () => 'en',
}));

vi.mock('@/modules/dashboard/components/order-history-table', () => ({
  OrderHistoryTable: ({ orders }: { orders: Array<{ order: { id: string } }> }) => (
    <div data-testid="order-history-table">{orders.map((view) => view.order.id).join(',')}</div>
  ),
}));

const initialResult = {
  orders: [],
  total: 0,
  page: 1,
  pageSize: 20,
  totalPages: 1,
  drivers: [{ id: 'd1', name: 'Dana Driver' }],
  driverTotals: [],
};

function makeOrderView(id: string): DashboardOrderView {
  const timestamp = new Date('2026-01-15T10:00:00.000Z');
  return {
    order: {
      id,
      customerId: 'c1',
      subtotal: '20.00',
      deliveryFee: null,
      total: '20.00',
      status: 'completed',
      orderType: 'pickup',
      source: 'phone',
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      contactName: 'Ana',
      contactPhone: '',
      deliveryAddress: '',
      notes: '',
      createdAt: timestamp,
      updatedAt: timestamp,
      takenById: null,
      deliveredById: null,
      takenBy: null,
      deliveredBy: null,
      statusHistory: [],
      paymentHistory: [],
    },
    items: [],
  };
}

interface DeferredResponse {
  ok: boolean;
  json: () => Promise<unknown>;
}

function deferredResponse() {
  let resolve!: (value: DeferredResponse) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<DeferredResponse>((promiseResolve, promiseReject) => {
    resolve = promiseResolve;
    reject = promiseReject;
  });
  return { promise, resolve, reject };
}

function getForm(container: HTMLElement): HTMLFormElement {
  const form = container.querySelector('form');
  if (!(form instanceof HTMLFormElement)) throw new Error('Expected a form');
  return form;
}

function mockMobileViewport() {
  Object.defineProperty(window, 'matchMedia', {
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
    configurable: true,
  });
}

describe('OrderHistoryView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState(null, '', '/');
    mockMobileViewport();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: initialResult }),
    });
  });

  it('opens the mobile Filters sheet and applies the selected status', async () => {
    const user = userEvent.setup();
    render(<OrderHistoryView initialResult={initialResult} />);

    expect(screen.queryByLabelText('Features.dashboard.orderHistory.statusFilter')).toBeNull();

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.orderHistory.filters' })
    );
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    const statusSelect = screen.getByLabelText('Features.dashboard.orderHistory.statusFilter');
    expect(statusSelect).toHaveAttribute('data-slot', 'select');
    expect(statusSelect).toHaveClass('w-full');
    await user.selectOptions(statusSelect, 'completed');
    await user.click(screen.getByRole('button', { name: 'Features.dashboard.orderHistory.apply' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/orders/history',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ q: '', page: 1, status: 'completed' }),
      })
    );
  });

  it('ignores an older response that resolves after a newer request', async () => {
    const requests: ReturnType<typeof deferredResponse>[] = [];
    global.fetch = vi.fn(() => {
      const request = deferredResponse();
      requests.push(request);
      return request.promise;
    }) as unknown as typeof fetch;

    const { container } = render(<OrderHistoryView initialResult={initialResult} />);
    const form = getForm(container);

    await act(async () => {
      fireEvent.submit(form);
    });
    expect(requests).toHaveLength(1);

    await act(async () => {
      fireEvent.change(screen.getByLabelText('Features.dashboard.orderHistory.searchPlaceholder'), {
        target: { value: 'new' },
      });
    });
    await act(async () => {
      fireEvent.submit(form);
    });
    expect(requests).toHaveLength(2);
    expect(global.fetch).toHaveBeenLastCalledWith(
      '/api/orders/history',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ q: 'new', page: 1 }),
      })
    );

    await act(async () => {
      requests[1].resolve({
        ok: true,
        json: async () => ({
          data: {
            ...initialResult,
            orders: [makeOrderView('newer-order')],
            page: 2,
            totalPages: 2,
            total: 21,
          },
        }),
      });
    });
    expect(await screen.findByText('newer-order')).toBeInTheDocument();

    await act(async () => {
      requests[0].resolve({
        ok: true,
        json: async () => ({
          data: {
            ...initialResult,
            orders: [makeOrderView('older-order')],
            page: 3,
            totalPages: 3,
            total: 41,
          },
        }),
      });
    });

    await waitFor(() => expect(screen.queryByText('older-order')).toBeNull());
    expect(screen.getByText('newer-order')).toBeInTheDocument();
  });

  it('suppresses duplicate submits for the same filters while in flight', async () => {
    const requests: ReturnType<typeof deferredResponse>[] = [];
    global.fetch = vi.fn(() => {
      const request = deferredResponse();
      requests.push(request);
      return request.promise;
    }) as unknown as typeof fetch;

    const { container } = render(<OrderHistoryView initialResult={initialResult} />);
    const form = getForm(container);

    await act(async () => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    expect(requests).toHaveLength(1);

    await act(async () => {
      fireEvent.submit(form);
    });
    expect(requests).toHaveLength(1);
  });

  it('aborts an in-flight request when unmounted', async () => {
    let capturedSignal: AbortSignal | undefined;
    global.fetch = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      return deferredResponse().promise;
    }) as unknown as typeof fetch;

    const { container, unmount } = render(<OrderHistoryView initialResult={initialResult} />);
    const form = getForm(container);

    await act(async () => {
      fireEvent.submit(form);
    });
    expect(capturedSignal).toBeDefined();
    expect(capturedSignal?.aborted).toBe(false);

    unmount();
    expect(capturedSignal?.aborted).toBe(true);
  });
  it('persists non-PII filters/page in the URL and keeps free-text search out of URLs', async () => {
    expect(
      buildOrderHistoryQuery({
        q: 'Alice',
        status: 'completed',
        source: 'phone',
        paymentStatus: 'paid',
        driverId: '550e8400-e29b-41d4-a716-446655440001',
        from: '2026-12-01',
        to: '2026-12-18',
        page: 3,
      })
    ).toBe(
      '?status=completed&source=phone&paymentStatus=paid&driverId=550e8400-e29b-41d4-a716-446655440001&from=2026-12-01&to=2026-12-18&page=3'
    );
    expect(buildOrderHistoryQuery({ q: 'Alice', page: 1 })).toBe('');

    const user = userEvent.setup();
    const replaceStateSpy = vi
      .spyOn(window.history, 'replaceState')
      .mockImplementation(() => undefined);
    const resultWithPages = {
      ...initialResult,
      orders: [makeOrderView('order-1')],
      total: 21,
      totalPages: 2,
    };
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: resultWithPages }),
    });
    render(<OrderHistoryView initialResult={resultWithPages} />);

    await user.type(
      screen.getByLabelText('Features.dashboard.orderHistory.searchPlaceholder'),
      'Alice'
    );
    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.orderHistory.filters' })
    );
    const sheet = await screen.findByRole('dialog');
    await user.selectOptions(
      within(sheet).getByLabelText('Features.dashboard.orderHistory.statusFilter'),
      'completed'
    );
    await user.click(
      within(sheet).getByRole('button', { name: 'Features.dashboard.orderHistory.apply' })
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(replaceStateSpy).toHaveBeenLastCalledWith(
      { orderHistorySearch: 'Alice' },
      '',
      '/?status=completed'
    );

    await user.click(screen.getByRole('button', { name: 'Features.dashboard.orderHistory.next' }));
    await waitFor(() =>
      expect(replaceStateSpy).toHaveBeenLastCalledWith(
        { orderHistorySearch: 'Alice' },
        '',
        '/?status=completed&page=2'
      )
    );
    replaceStateSpy.mockRestore();
  });

  it('shows inline validation and blocks apply when From is after To', async () => {
    const user = userEvent.setup();
    render(<OrderHistoryView initialResult={initialResult} />);
    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.orderHistory.filters' })
    );
    const sheet = await screen.findByRole('dialog');
    const from = within(sheet).getByLabelText('Features.dashboard.orderHistory.from');
    const to = within(sheet).getByLabelText('Features.dashboard.orderHistory.to');
    fireEvent.change(from, { target: { value: '2026-12-18' } });
    fireEvent.change(to, { target: { value: '2026-12-01' } });

    expect(within(sheet).getByRole('alert')).toHaveTextContent(
      'Features.dashboard.orderHistory.dateRangeInvalid'
    );
    expect(from).toHaveAttribute('aria-invalid', 'true');
    expect(
      within(sheet).getByRole('button', { name: 'Features.dashboard.orderHistory.apply' })
    ).toBeDisabled();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('moves payouts below results on mobile', () => {
    const resultWithOrder = {
      ...initialResult,
      orders: [makeOrderView('order-1')],
      total: 1,
    };
    render(
      <OrderHistoryView
        initialResult={{
          ...resultWithOrder,
          driverTotals: [
            { driverId: 'd1', driverName: 'Dana', completedCount: 2, totalEarned: '7.00' },
          ],
        }}
      />
    );
    const table = screen.getByTestId('order-history-table');
    const payoutHeading = screen.getByRole('heading', {
      name: 'Features.dashboard.orderHistory.payoutTitle',
    });
    expect(
      table.compareDocumentPosition(payoutHeading) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('marks previous results stale on error and retries', async () => {
    const user = userEvent.setup();
    const resultWithOrder = {
      ...initialResult,
      orders: [makeOrderView('order-1')],
      total: 1,
    };
    global.fetch = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: resultWithOrder }),
      });
    render(<OrderHistoryView initialResult={resultWithOrder} />);

    const form = getForm(document.body);
    await act(async () => {
      fireEvent.submit(form);
    });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Features.dashboard.orderHistory.staleResults');
    expect(screen.getByText('order-1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Features.dashboard.orderHistory.retry' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('distinguishes an empty history from a filtered no-match state', async () => {
    render(<OrderHistoryView initialResult={initialResult} />);
    expect(screen.getByText('Features.dashboard.orderHistory.emptyNoOrders')).toBeInTheDocument();

    const search = screen.getByLabelText('Features.dashboard.orderHistory.searchPlaceholder');
    fireEvent.change(search, { target: { value: 'missing' } });
    const form = getForm(document.body);
    await act(async () => {
      fireEvent.submit(form);
    });
    await waitFor(() =>
      expect(screen.getByText('Features.dashboard.orderHistory.empty')).toBeInTheDocument()
    );
  });

  it('shows removable active filter chips with translated values', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { ...initialResult, orders: [makeOrderView('order-1')] } }),
    });
    render(
      <OrderHistoryView
        initialResult={initialResult}
        initialFilters={{
          q: '',
          status: 'completed',
          driverId: 'd1',
          from: '2026-12-01',
          page: 1,
        }}
      />
    );
    expect(
      screen.getByRole('button', {
        name: 'Features.dashboard.orderHistory.removeFilter:{"filter":"Features.dashboard.table.row.status.completed"}',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Features.dashboard.orderHistory.removeFilter:{"filter":"Dana Driver"}',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Features.dashboard.orderHistory.removeFilter:{"filter":"Features.dashboard.orderHistory.from: 2026-12-01"}',
      })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Features.dashboard.orderHistory.removeFilter:{"filter":"Features.dashboard.table.row.status.completed"}',
      })
    );
    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/orders/history',
        expect.objectContaining({
          body: JSON.stringify({
            q: '',
            driverId: 'd1',
            from: '2026-12-01',
            page: 1,
          }),
        })
      )
    );
  });
  it('restores the same-tab search term and URL page from history state on reload', async () => {
    window.history.replaceState(
      { orderHistorySearch: 'Alice' },
      '',
      '/dashboard/orders/history?status=completed&page=3'
    );
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { ...initialResult, orders: [makeOrderView('order-1')] } }),
    });
    global.fetch = fetchMock;

    render(
      <OrderHistoryView
        initialResult={initialResult}
        initialFilters={{ q: '', status: 'completed', page: 3 }}
      />
    );

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/orders/history',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ q: 'Alice', status: 'completed', page: 3 }),
        })
      )
    );
  });

  it('scrubs free-text q from the URL on a fresh visit without restoring stale search', () => {
    window.history.replaceState(null, '', '/dashboard/orders/history?q=Alice&status=completed');
    const fetchMock = vi.fn();
    global.fetch = fetchMock;
    render(<OrderHistoryView initialResult={initialResult} />);
    expect(window.location.pathname).toBe('/dashboard/orders/history');
    expect(window.location.search).toBe('?status=completed');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
