import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getLocaleMock } = vi.hoisted(() => ({ getLocaleMock: vi.fn() }));

vi.mock('next-intl/server', () => ({
  getLocale: getLocaleMock,
  getTranslations: vi.fn(async (namespace: string) => (key: string) => `${namespace}.${key}`),
}));

import { InventoryStats } from '@/modules/dashboard/components/inventory-stats';

const stats = {
  totalItems: 3,
  lowStockItems: 1,
  outOfStockItems: 0,
  totalValue: 1234.5,
};

describe('InventoryStats', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getLocaleMock.mockResolvedValue('es');
  });

  it('formats total stock value with the server viewer locale', async () => {
    render(await InventoryStats({ stats }));

    expect(screen.getByText(/1234,50\s*US\$/)).toBeInTheDocument();
    expect(screen.queryByText('$1,234.50')).not.toBeInTheDocument();
  });
});
