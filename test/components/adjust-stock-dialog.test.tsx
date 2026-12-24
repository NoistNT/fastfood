import type { InventoryItem } from '@/modules/products/ingredients';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { refreshMock } = vi.hoisted(() => ({ refreshMock: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: vi.fn(),
}));

import { AdjustStockDialog } from '@/modules/dashboard/components/adjust-stock-dialog';
import { deferred } from '@/test/utils/deferred';
import { chooseOption } from '@/test/utils/select';

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

const item: InventoryItem = {
  id: 'inv-1',
  ingredientId: 1,
  ingredientName: 'Tomato',
  quantity: 5,
  minThreshold: 2,
  unit: 'kg',
  price: '1.00',
  lastUpdated: new Date('2026-01-01T00:00:00Z'),
};

describe('AdjustStockDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the adjustment type select with shared styling and submits the selected type', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true, data: { csrf_token: 'token' } }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ success: true, data: {} }),
      });
    }) as never;
    const onOpenChange = vi.fn();

    render(
      <AdjustStockDialog
        item={item}
        onOpenChange={onOpenChange}
      />
    );

    const typeSelect = await screen.findByLabelText('type');
    expect(typeSelect.tagName).toBe('BUTTON');
    expect(typeSelect).toHaveAttribute('data-slot', 'select');
    expect(typeSelect).toHaveClass('w-full');

    await chooseOption(user, typeSelect, 'typeOut');
    await user.type(screen.getByLabelText('quantity'), '2');
    await user.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    const mutationCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([url]) => String(url) === '/api/inventory'
    ) as [string, RequestInit];
    const body = JSON.parse(String(mutationCall[1].body));
    expect(body).toMatchObject({ inventoryId: 'inv-1', quantity: -2, type: 'out' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(refreshMock).toHaveBeenCalled();
  });

  it('blocks dismissal while saving and stays open after a failed save', async () => {
    const user = userEvent.setup();
    const request = deferred<unknown>();
    global.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === '/api/csrf') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true, data: { csrf_token: 'token' } }),
        });
      }
      return request.promise;
    }) as never;
    const onOpenChange = vi.fn();

    render(
      <AdjustStockDialog
        item={item}
        onOpenChange={onOpenChange}
      />
    );

    await user.type(await screen.findByLabelText('quantity'), '2');
    await user.click(screen.getByRole('button', { name: 'save' }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    expect(onOpenChange).not.toHaveBeenCalled();

    request.resolve({
      ok: false,
      json: () => Promise.resolve({ error: { message: 'Nope' } }),
    });
    await waitFor(() => expect(screen.getByRole('button', { name: 'save' })).toBeEnabled());
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
