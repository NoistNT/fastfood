vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(() => Promise.resolve((key: string) => key)),
}));
vi.mock('@/modules/products/catalog', () => ({
  listProducts: vi.fn(),
}));
vi.mock('@/modules/products/ingredients', () => ({
  listIngredients: vi.fn(),
}));
vi.mock('@/lib/auth/session', () => ({
  getSession: vi.fn(),
}));
vi.mock('@/modules/dashboard/components/products-dashboard', () => ({
  ProductsDashboard: vi.fn(() => null),
}));
vi.mock('@/modules/dashboard/components/order-intake-form', () => ({
  default: () => null,
}));

import { beforeEach, describe, expect, it, vi } from 'vitest';

import ProductsPage from '@/app/dashboard/products/page';
import NewOrderPage from '@/app/dashboard/orders/new/page';
import { listProducts } from '@/modules/products/catalog';
import { listIngredients } from '@/modules/products/ingredients';
import { getSession } from '@/lib/auth/session';

const mockListProducts = vi.mocked(listProducts);
const mockListIngredients = vi.mocked(listIngredients);
const mockGetSession = vi.mocked(getSession);

describe('product catalog pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListIngredients.mockResolvedValue([]);
    mockGetSession.mockResolvedValue(null);
  });

  it('products page propagates catalog read failures to the error boundary', async () => {
    mockListProducts.mockRejectedValue(new Error('catalog unavailable'));

    await expect(ProductsPage()).rejects.toThrow('catalog unavailable');
  });

  it('new order page propagates catalog read failures instead of rendering an empty menu', async () => {
    mockListProducts.mockRejectedValue(new Error('catalog unavailable'));

    await expect(NewOrderPage()).rejects.toThrow('catalog unavailable');
  });
  it('passes admin capability to the products directory from the server session', async () => {
    mockListProducts.mockResolvedValue([]);
    mockGetSession.mockResolvedValue({
      id: 'admin-1',
      name: 'Admin',
      email: 'admin@example.com',
      roles: [
        {
          id: 1,
          name: 'admin',
          description: null,
        },
      ],
    } as never);

    const element = await ProductsPage();

    expect(element.props.canManage).toBe(true);
  });

  it('renders products read-only for staff sessions', async () => {
    mockListProducts.mockResolvedValue([]);
    mockGetSession.mockResolvedValue({
      id: 'staff-1',
      name: 'Staff',
      email: 'staff@example.com',
      roles: [
        {
          id: 2,
          name: 'staff',
          description: null,
        },
      ],
    } as never);

    const element = await ProductsPage();

    expect(element.props.canManage).toBe(false);
  });
});
