import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OrderHistoryView } from '@/modules/dashboard/components/order-history-view';

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) =>
    `${namespace ? `${namespace}.` : ''}${key}${values ? `:${JSON.stringify(values)}` : ''}`,
}));

vi.mock('@/modules/dashboard/components/order-history-table', () => ({
  OrderHistoryTable: () => <div data-testid="order-history-table" />,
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

    await user.selectOptions(
      screen.getByLabelText('Features.dashboard.orderHistory.statusFilter'),
      'completed'
    );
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
});
