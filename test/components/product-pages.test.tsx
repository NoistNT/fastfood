vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(() => Promise.resolve((key: string) => key)),
}));
vi.mock('@/modules/products/catalog', () => ({
  listProducts: vi.fn(),
  listIngredientOptions: vi.fn(),
}));
vi.mock('@/modules/dashboard/components/products-dashboard', () => ({
  ProductsDashboard: () => null,
}));
vi.mock('@/modules/dashboard/components/order-intake-form', () => ({
  default: () => null,
}));

import { beforeEach, describe, expect, it, vi } from 'vitest';

import ProductsPage from '@/app/dashboard/products/page';
import NewOrderPage from '@/app/dashboard/orders/new/page';
import { listIngredientOptions, listProducts } from '@/modules/products/catalog';

const mockListProducts = vi.mocked(listProducts);
const mockListIngredientOptions = vi.mocked(listIngredientOptions);

describe('product catalog pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListIngredientOptions.mockResolvedValue([]);
  });

  it('products page propagates catalog read failures to the error boundary', async () => {
    mockListProducts.mockRejectedValue(new Error('catalog unavailable'));

    await expect(ProductsPage()).rejects.toThrow('catalog unavailable');
  });

  it('new order page propagates catalog read failures instead of rendering an empty menu', async () => {
    mockListProducts.mockRejectedValue(new Error('catalog unavailable'));

    await expect(NewOrderPage()).rejects.toThrow('catalog unavailable');
  });
});
