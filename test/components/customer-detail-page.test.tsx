import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
  getLocale: async () => 'en',
}));

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('notFound');
  },
}));

vi.mock('@/modules/dashboard/components/customer-edit-button', () => ({
  CustomerEditButton: () => <button type="button">edit</button>,
}));

const queries = vi.hoisted(() => ({
  getCustomerById: vi.fn(),
  getRecentCustomerOrders: vi.fn(),
  getCustomerOrderCount: vi.fn(),
}));

vi.mock('@/modules/customers/queries', () => queries);

import CustomerDetailPage from '@/app/dashboard/customers/[id]/page';

const CUSTOMER_ID = '550e8400-e29b-41d4-a716-446655440001';

describe('CustomerDetailPage saved addresses', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queries.getRecentCustomerOrders.mockResolvedValue([]);
    queries.getCustomerOrderCount.mockResolvedValue(0);
  });

  it('shows saved addresses with directions and the usual marker', async () => {
    queries.getCustomerById.mockResolvedValue({
      id: CUSTOMER_ID,
      name: 'Ana',
      phoneNumber: '5491111111111',
      addresses: [
        {
          id: 'a1',
          address: 'Calle 1',
          directions: 'Portón verde',
          isDefault: true,
        },
        {
          id: 'a2',
          address: 'Calle 2',
          directions: '',
          isDefault: false,
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const page = await CustomerDetailPage({ params: Promise.resolve({ id: CUSTOMER_ID }) });
    render(page);

    expect(screen.getByRole('heading', { name: 'Ana' })).toBeVisible();
    expect(screen.getByText('Calle 1')).toBeVisible();
    expect(screen.getByText('Portón verde')).toBeVisible();
    expect(screen.getByText('Calle 2')).toBeVisible();
    expect(screen.getAllByText('usual')).toHaveLength(1);
    expect(screen.getByText('savedAddresses')).toBeVisible();
  });

  it('shows the empty saved-addresses message', async () => {
    queries.getCustomerById.mockResolvedValue({
      id: CUSTOMER_ID,
      name: 'Ana',
      phoneNumber: null,
      addresses: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const page = await CustomerDetailPage({ params: Promise.resolve({ id: CUSTOMER_ID }) });
    render(page);

    expect(screen.getByText('noSavedAddresses')).toBeVisible();
  });
});
