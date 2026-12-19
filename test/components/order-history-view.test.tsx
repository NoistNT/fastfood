import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OrderHistoryView } from '@/modules/dashboard/components/order-history-view';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) =>
    `${namespace ? `${namespace}.` : ''}${key}${values ? `:${JSON.stringify(values)}` : ''}`,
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

function makeOrderView(id: string) {
  const timestamp = '2026-01-15T10:00:00.000Z';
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
});
