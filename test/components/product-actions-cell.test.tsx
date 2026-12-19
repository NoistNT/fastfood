import type { ProductCatalogItem } from '@/modules/products/types';

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { refreshMock, mutateJsonMock, toastMock } = vi.hoisted(() => ({
  refreshMock: vi.fn(),
  mutateJsonMock: vi.fn(),
  toastMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key;
    return values ? `${full}:${JSON.stringify(values)}` : full;
  },
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: toastMock,
  useToast: () => ({ toast: toastMock }),
}));

vi.mock('@/modules/core/lib/api-client', () => ({
  mutateJson: mutateJsonMock,
}));

import { ProductActionsCell } from '@/modules/dashboard/components/product-actions-cell';

const product: ProductCatalogItem = {
  id: 1,
  name: 'Burger',
  description: 'Beef patty',
  price: '10.00',
  available: true,
  ingredients: [],
  ingredientIds: [],
};

describe('ProductActionsCell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('closes the archive confirmation after a successful action', async () => {
    const user = userEvent.setup();
    mutateJsonMock.mockResolvedValue({});
    render(
      <ProductActionsCell
        product={product}
        onEdit={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Common.actions.archive' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.products.archive.confirm' })
    );

    await waitFor(() =>
      expect(mutateJsonMock).toHaveBeenCalledWith(
        '/api/products/1/delete',
        expect.objectContaining({ method: 'DELETE' })
      )
    );
    expect(toastMock).toHaveBeenCalledWith({
      title: 'Features.dashboard.products.archive.success',
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(refreshMock).toHaveBeenCalled();
  });

  it('keeps the archive confirmation open when archiving fails', async () => {
    const user = userEvent.setup();
    mutateJsonMock.mockRejectedValue(new Error('Nope'));
    render(
      <ProductActionsCell
        product={product}
        onEdit={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Common.actions.archive' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.products.archive.confirm' })
    );

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith({
        title: 'Features.dashboard.products.archive.failed',
        description: 'Nope',
        variant: 'destructive',
      })
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.products.archive.confirm',
      })
    ).toBeEnabled();
    expect(refreshMock).not.toHaveBeenCalled();

    await user.click(
      within(dialog).getByRole('button', { name: 'Features.dashboard.products.archive.cancel' })
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
