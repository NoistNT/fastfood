import type { UserWithRoles } from '@/types/auth';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { cacheState } = vi.hoisted(() => ({ cacheState: { calls: 0 } }));

vi.mock('@/db/drizzle', () => ({
  db: {
    query: { orders: { findMany: vi.fn() } },
  },
}));

vi.mock('@/lib/auth/session', () => ({
  getSession: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(() => Promise.resolve((key: string) => key)),
}));

vi.mock('next/cache', () => ({
  unstable_cache:
    (fn: (...args: unknown[]) => unknown) =>
    (...args: unknown[]) => {
      cacheState.calls += 1;
      return fn(...args);
    },
}));

import { db } from '@/db/drizzle';
import { getSession } from '@/lib/auth/session';
import { findAll } from '@/modules/orders/queries';

const findManyMock = vi.mocked(db.query.orders.findMany);
const getSessionMock = vi.mocked(getSession);

function staffSession(): UserWithRoles {
  return {
    id: 'u1',
    name: 'Sam',
    email: null,
    lastLoginAt: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    roles: [{ id: 1, name: 'staff', description: null }],
  };
}

const orderRow = {
  id: 'o1',
  customerId: 'c1',
  takenById: 'u1',
  deliveredById: null,
  subtotal: '20.00',
  deliveryFee: '0.00',
  total: '20.00',
  status: 'pending',
  orderType: 'pickup',
  source: 'phone',
  paymentMethod: 'cash',
  paymentStatus: 'paid',
  contactName: 'Jane',
  contactPhone: '5491111111111',
  deliveryAddress: '',
  deliveryDirections: '',
  deliveryNotes: '',
  notes: '',
  createdAt: new Date('2026-12-20T10:00:00Z'),
  updatedAt: new Date('2026-12-20T10:00:00Z'),
  orderItems: [],
  statusHistory: [],
  paymentHistory: [],
  takenBy: { id: 'u1', name: 'Sam' },
  deliveredBy: null,
};

describe('orders board cache', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cacheState.calls = 0;
    getSessionMock.mockResolvedValue(staffSession());
    findManyMock.mockResolvedValue([orderRow] as never);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('bypasses unstable_cache in demo mode so external reseeds are visible', async () => {
    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', 'true');
    const orders = await findAll(new Date('2026-12-20T00:00:00Z'), 100);
    expect(orders).toHaveLength(1);
    expect(findManyMock).toHaveBeenCalledTimes(1);
    expect(cacheState.calls).toBe(0);
  });

  it('uses the cached reader outside demo mode', async () => {
    vi.stubEnv('NEXT_PUBLIC_DEMO_MODE', 'false');
    const orders = await findAll(new Date('2026-12-20T00:00:00Z'), 100);
    expect(orders).toHaveLength(1);
    expect(cacheState.calls).toBe(1);
  });
});
