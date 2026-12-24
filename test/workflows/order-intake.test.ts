import type { CustomerRecord } from '@/modules/customers/types';

import { revalidateTag } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/db/drizzle', () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    execute: vi.fn((query: unknown) => ({ query })),
    update: vi.fn(() => ({ set: () => ({ where: () => ({}) }) })),
    batch: vi.fn(),
  },
}));

vi.mock('@/modules/customers/customers', () => ({
  findCustomerForWrite: vi.fn(),
  prepareNewCustomer: vi.fn(),
  duplicatePhoneErrorFromWrite: vi.fn(),
}));

vi.mock('@/lib/inventory-management', () => ({
  deductInventoryForOrder: vi.fn().mockResolvedValue({ applied: [], shortfalls: [] }),
}));

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}));

import { db } from '@/db/drizzle';
import { customerAddresses, customers, orderItem, orders } from '@/db/schema';
import { deductInventoryForOrder } from '@/lib/inventory-management';
import { InvalidMoneyError, sumMoney } from '@/lib/money';
import { normalizeAddress } from '@/modules/customers/addresses';
import {
  duplicatePhoneErrorFromWrite,
  findCustomerForWrite,
  prepareNewCustomer,
} from '@/modules/customers/customers';
import { mapOrder } from '@/modules/orders/mappers';
import { priceOrderItems } from '@/modules/orders/pricing';
import {
  createIntakeOrder,
  CustomerNotFoundError,
  CustomerPhoneRequiredError,
  PaymentMethodRequiredError,
  SavedAddressNotFoundError,
  type IntakeOrderInput,
} from '@/modules/orders/writes';
import { sqlWalk } from '@/test/utils/sql-helpers';

const dbMock = vi.mocked(db);
const findCustomerForWriteMock = vi.mocked(findCustomerForWrite);
const prepareNewCustomerMock = vi.mocked(prepareNewCustomer);
const duplicatePhoneErrorMock = vi.mocked(duplicatePhoneErrorFromWrite);
const deductInventoryMock = vi.mocked(deductInventoryForOrder);
const revalidateTagMock = vi.mocked(revalidateTag);

const customer = {
  id: 'c1',
  name: 'Ana',
  phoneNumber: '5491123456789',
  addresses: [{ id: 'a1', address: 'Calle 1', directions: 'Portón verde', isDefault: true }],
};

function mockCustomerState(
  customerOverrides: Partial<CustomerRecord> = {},
  pendingDirections: string | null = null,
  revision = 0
) {
  findCustomerForWriteMock.mockResolvedValue({
    customer: { ...customer, ...customerOverrides },
    pendingDirections,
    revision,
  });
}

interface OrderValues {
  id?: string;
  customerId?: string;
  takenById?: string | null;
  total?: string;
  contactName?: string;
  contactPhone?: string;
  deliveryAddress?: string;
  deliveryDirections?: string;
  deliveryNotes?: string;
  notes?: string;
  orderType?: string;
  source?: string;
  paymentMethod?: string;
  paymentStatus?: string;
}

function intakeInput(overrides: Partial<IntakeOrderInput> = {}): IntakeOrderInput {
  return {
    customerId: 'c1',
    items: [
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 1 },
    ],
    orderType: 'pickup',
    source: 'phone',
    paymentMethod: 'cash',
    paymentStatus: 'unpaid',
    takenById: 'u-staff',
    ...overrides,
  };
}

function mockCatalog(rows: { id: number; price: string; available?: boolean }[]) {
  dbMock.select.mockImplementation(
    () =>
      ({
        from: () => ({ where: () => Promise.resolve(rows) }),
      }) as never
  );
}

function mockAtomicWrites() {
  const batches: unknown[][] = [];
  const executeQueries: unknown[] = [];
  const ordersValues: OrderValues[] = [];
  const customerValues: Record<string, unknown>[] = [];
  const addressValues: Record<string, unknown>[] = [];
  const dependentValues: { orderId: string }[] = [];
  const orderItemValues: Record<string, unknown>[] = [];

  const insert = vi.fn((table: unknown) => ({
    values: (values: Record<string, unknown>) => {
      if (table === customers) {
        customerValues.push(values);
      } else if (table === customerAddresses) {
        addressValues.push(
          ...(Array.isArray(values) ? (values as Record<string, unknown>[]) : [values])
        );
      } else if (table === orders) {
        ordersValues.push(values);
      } else if (Array.isArray(values)) {
        if (table === orderItem) {
          orderItemValues.push(...(values as Record<string, unknown>[]));
        }
        dependentValues.push(...(values as { orderId: string }[]));
      } else {
        dependentValues.push(values as { orderId: string });
      }
      return { table };
    },
  }));

  dbMock.insert.mockImplementation(insert as never);
  dbMock.batch.mockImplementation(((queries: unknown[]) => {
    batches.push(queries);
    for (const entry of queries) {
      if (entry && typeof entry === 'object' && 'query' in entry) {
        executeQueries.push(entry.query);
      }
    }
    return Promise.resolve(queries.map(() => []));
  }) as never);

  return {
    batches,
    executeQueries,
    customerValues,
    addressValues,
    ordersValues,
    dependentValues,
    orderItemValues,
  };
}

function walkedQueries(executeQueries: unknown[]) {
  return executeQueries.map((query) => sqlWalk(query));
}

describe('createIntakeOrder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCustomerState();
    prepareNewCustomerMock.mockImplementation(async (input) => {
      const name = input.name?.trim() ?? '';
      const phoneNumber = input.phoneNumber?.replace(/\D+/g, '') ?? null;
      const addresses = (input.addresses ?? []).map((address, index) => ({
        id: `addr-${index + 1}`,
        address: address.address.trim(),
        directions: address.directions?.trim() ?? '',
        isDefault: index === 0,
      }));
      const pendingDirections = input.pendingDirections?.trim() ?? null;
      const normalizedPendingDirections =
        pendingDirections && pendingDirections.length > 0 ? pendingDirections : null;
      return {
        customer: { id: 'c1', name, phoneNumber, addresses },
        customerValues: {
          id: 'c1',
          name,
          phoneNumber,
          pendingDirections: addresses.length === 0 ? normalizedPendingDirections : null,
        },
        addressValues: addresses.map((address) => ({
          id: address.id,
          customerId: 'c1',
          address: address.address,
          normalizedAddress: normalizeAddress(address.address),
          directions: address.directions,
          isDefault: address.isDefault,
        })),
      };
    });
    duplicatePhoneErrorMock.mockResolvedValue(null);
    mockCatalog([
      { id: 1, price: '10.00', available: true },
      { id: 2, price: '5.50', available: true },
    ]);
  });

  it('computes the total server-side from catalog prices for a selected customer', async () => {
    const { ordersValues } = mockAtomicWrites();

    const result = await createIntakeOrder(intakeInput());

    expect(ordersValues[0].total).toBe('25.50');
    expect(result.total).toBe('25.50');
    expect(result.customerId).toBe('c1');
    expect(findCustomerForWriteMock).toHaveBeenCalledWith('c1');
    expect(prepareNewCustomerMock).not.toHaveBeenCalled();
  });

  it('creates a new customer and saved address in the same atomic batch as the order', async () => {
    const { batches, customerValues, addressValues, ordersValues } = mockAtomicWrites();

    const result = await createIntakeOrder(
      intakeInput({
        customerId: null,
        customer: {
          name: 'Beto',
          phoneNumber: '+54 9 11 2222-2222',
          addresses: [{ address: 'Calle 2', directions: 'Timbre 2' }],
        },
      })
    );

    expect(prepareNewCustomerMock).toHaveBeenCalledWith({
      name: 'Beto',
      phoneNumber: '+54 9 11 2222-2222',
      addresses: [{ address: 'Calle 2', directions: 'Timbre 2' }],
    });
    expect(batches[0]).toHaveLength(6);
    expect(customerValues).toEqual([
      {
        id: 'c1',
        name: 'Beto',
        phoneNumber: '5491122222222',
        pendingDirections: null,
      },
    ]);
    expect(addressValues).toEqual([
      {
        id: 'addr-1',
        customerId: 'c1',
        address: 'Calle 2',
        normalizedAddress: 'calle 2',
        directions: 'Timbre 2',
        isDefault: true,
      },
    ]);
    expect(ordersValues[0].customerId).toBe('c1');
    expect(ordersValues[0].contactName).toBe('Beto');
    expect(result.customerId).toBe('c1');
  });

  it('maps a concurrent customer phone race from the atomic batch', async () => {
    mockAtomicWrites();
    const duplicate = Object.assign(new Error('phone belongs to existing customer'), {
      name: 'DuplicateCustomerPhoneError',
    });
    duplicatePhoneErrorMock.mockResolvedValueOnce(duplicate as never);
    dbMock.batch.mockRejectedValueOnce(new Error('duplicate key'));

    await expect(
      createIntakeOrder(
        intakeInput({
          customerId: null,
          customer: { name: 'Beto', phoneNumber: '5491122222222' },
        })
      )
    ).rejects.toBe(duplicate);
  });

  it('validates paid-requires-method before preparing an inline customer', async () => {
    mockAtomicWrites();

    await expect(
      createIntakeOrder(
        intakeInput({
          customerId: null,
          customer: { name: 'Beto', phoneNumber: '5491122222222' },
          paymentStatus: 'paid',
          paymentMethod: null,
        })
      )
    ).rejects.toBeInstanceOf(PaymentMethodRequiredError);
    expect(prepareNewCustomerMock).not.toHaveBeenCalled();
    expect(dbMock.batch).not.toHaveBeenCalled();
  });

  it('persists order, status history and items in one atomic batch', async () => {
    const { batches, ordersValues, dependentValues } = mockAtomicWrites();

    const result = await createIntakeOrder(intakeInput());

    expect(batches[0]).toHaveLength(4);
    expect(ordersValues[0].id).toBe(result.id);
    expect(dependentValues).toHaveLength(4);
    expect(dependentValues.every((value) => value.orderId === result.id)).toBe(true);
  });

  it('persists normalized catalog unit prices on each order item', async () => {
    const { ordersValues, orderItemValues } = mockAtomicWrites();

    const result = await createIntakeOrder(intakeInput());

    expect(ordersValues[0]).toMatchObject({ subtotal: '25.50', total: '25.50' });
    expect(orderItemValues).toEqual([
      { orderId: result.id, productId: 1, quantity: 2, unitPrice: '10.00' },
      { orderId: result.id, productId: 2, quantity: 1, unitPrice: '5.50' },
    ]);
  });

  it('keeps historical item subtotals and order subtotal when product prices change after intake', async () => {
    const { ordersValues, orderItemValues } = mockAtomicWrites();

    const result = await createIntakeOrder(intakeInput({ items: [{ productId: 1, quantity: 2 }] }));
    expect(ordersValues[0]).toMatchObject({ subtotal: '20.00', total: '20.00' });

    // The live catalog price changes after the order was taken.
    mockCatalog([{ id: 1, price: '99.99', available: true }]);
    const repriced = await priceOrderItems([{ productId: 1, quantity: 2 }]);
    expect(repriced.subtotal).toBe('199.98');

    const storedItems = orderItemValues as {
      quantity: number;
      unitPrice: string;
    }[];
    const view = mapOrder({
      id: result.id,
      status: 'pending',
      subtotal: result.subtotal,
      createdAt: new Date('2026-12-16T10:00:00Z'),
      updatedAt: new Date('2026-12-16T10:00:00Z'),
      statusHistory: [],
      orderItems: storedItems.map((item) => ({
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        product: { id: 1, name: 'Classic Burger' },
      })),
    } as never);

    expect(view.order.subtotal).toBe('20.00');
    expect(view.items).toEqual([
      { id: 1, name: 'Classic Burger', quantity: 2, unitPrice: '10.00', subtotal: '20.00' },
    ]);
    expect(sumMoney(view.items.map((item) => item.subtotal))).toBe(view.order.subtotal);
  });

  it('stamps the contact snapshot, channel and payment state', async () => {
    const { ordersValues } = mockAtomicWrites();

    await createIntakeOrder(
      intakeInput({ source: 'text', paymentMethod: 'transfer', paymentStatus: 'paid' })
    );

    expect(ordersValues[0]).toMatchObject({
      customerId: 'c1',
      takenById: 'u-staff',
      contactName: 'Ana',
      contactPhone: '5491123456789',
      deliveryAddress: '',
      deliveryFee: '0.00',
      orderType: 'pickup',
      source: 'text',
      paymentMethod: 'transfer',
      paymentStatus: 'paid',
    });
  });

  it('adds a delivery fee to the subtotal for delivery orders', async () => {
    const { ordersValues } = mockAtomicWrites();

    const result = await createIntakeOrder(
      intakeInput({ orderType: 'delivery', deliveryAddress: 'Calle 1', deliveryFee: '3.50' })
    );

    expect(ordersValues[0]).toMatchObject({
      subtotal: '25.50',
      deliveryFee: '3.50',
      total: '29.00',
    });
    expect(result.total).toBe('29.00');
  });

  it('normalizes delivery fees to two decimals before persisting and returning', async () => {
    const { ordersValues } = mockAtomicWrites();

    const result = await createIntakeOrder(
      intakeInput({ orderType: 'delivery', deliveryAddress: 'Calle 1', deliveryFee: '3.5' })
    );

    expect(ordersValues[0]).toMatchObject({
      subtotal: '25.50',
      deliveryFee: '3.50',
      total: '29.00',
    });
    expect(result.deliveryFee).toBe('3.50');
  });

  it('stores an explicit zero delivery fee for pickup orders', async () => {
    const { ordersValues } = mockAtomicWrites();

    const result = await createIntakeOrder(
      intakeInput({ orderType: 'pickup', deliveryFee: '9.99' })
    );

    expect(ordersValues[0]).toMatchObject({ deliveryFee: '0.00', total: '25.50' });
    expect(result.deliveryFee).toBe('0.00');
  });

  it('leaves delivery fee unset when not detailed yet', async () => {
    const { ordersValues } = mockAtomicWrites();

    const result = await createIntakeOrder(
      intakeInput({ orderType: 'delivery', deliveryAddress: 'Calle 1' })
    );

    expect(ordersValues[0]).toMatchObject({
      subtotal: '25.50',
      deliveryFee: null,
      total: '25.50',
    });
    expect(result.deliveryFee).toBeNull();
  });

  it('stamps the staff member who transcribed the order', async () => {
    const { ordersValues } = mockAtomicWrites();

    await createIntakeOrder(intakeInput({ takenById: 'u-staff' }));

    expect(ordersValues[0].takenById).toBe('u-staff');
  });

  it('keeps the order address separate from the customer saved address', async () => {
    const { ordersValues } = mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00', available: true }]);

    await createIntakeOrder(
      intakeInput({
        items: [{ productId: 1, quantity: 1 }],
        orderType: 'delivery',
        source: 'walk_in',
        deliveryAddress: 'Otra calle 999',
        deliveryDirections: 'Portón azul, timbre 2',
        deliveryNotes: 'Call on arrival',
        notes: 'timbre 2',
      })
    );

    expect(ordersValues[0]).toMatchObject({
      deliveryAddress: 'Otra calle 999',
      deliveryDirections: 'Portón azul, timbre 2',
      deliveryNotes: 'Call on arrival',
      notes: 'timbre 2',
      orderType: 'delivery',
      source: 'walk_in',
    });
  });

  it('resolves a selected saved address authoritatively and snapshots its directions', async () => {
    const { ordersValues } = mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00', available: true }]);

    await createIntakeOrder(
      intakeInput({
        items: [{ productId: 1, quantity: 1 }],
        orderType: 'delivery',
        source: 'walk_in',
        savedAddressId: 'a1',
        // Client copies must never win over the customer's saved row.
        deliveryAddress: 'Tampered 999',
        deliveryDirections: 'Tampered directions',
        deliveryNotes: 'Leave at reception',
        notes: 'No onions',
      })
    );

    expect(ordersValues[0]).toMatchObject({
      deliveryAddress: 'Calle 1',
      deliveryDirections: 'Portón verde',
      deliveryNotes: 'Leave at reception',
      notes: 'No onions',
      orderType: 'delivery',
    });
  });

  it('creates a first-time delivery customer with its first usual saved address atomically', async () => {
    const { batches, addressValues, ordersValues } = mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00', available: true }]);

    await createIntakeOrder(
      intakeInput({
        items: [{ productId: 1, quantity: 1 }],
        customerId: null,
        customer: {
          name: 'Beto',
          phoneNumber: '+54 9 11 2222-2222',
          addresses: [{ address: 'Stale address', directions: 'Stale' }],
        },
        orderType: 'delivery',
        source: 'walk_in',
        deliveryAddress: 'Calle 9',
        deliveryDirections: 'Portón azul',
        deliveryNotes: 'Call on arrival',
        saveAddress: true,
        notes: 'No onions',
      })
    );

    expect(prepareNewCustomerMock).toHaveBeenCalledWith({
      name: 'Beto',
      phoneNumber: '+54 9 11 2222-2222',
      addresses: [{ address: 'Calle 9', directions: 'Portón azul' }],
    });
    expect(batches[0]).toHaveLength(6);
    expect(addressValues).toEqual([
      {
        id: 'addr-1',
        customerId: 'c1',
        address: 'Calle 9',
        normalizedAddress: 'calle 9',
        directions: 'Portón azul',
        isDefault: true,
      },
    ]);
    expect(ordersValues[0]).toMatchObject({
      deliveryAddress: 'Calle 9',
      deliveryDirections: 'Portón azul',
      deliveryNotes: 'Call on arrival',
      notes: 'No onions',
    });
  });

  it('creates a first-time delivery customer without a saved address when unchecked', async () => {
    const { batches, addressValues, ordersValues } = mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00', available: true }]);

    await createIntakeOrder(
      intakeInput({
        items: [{ productId: 1, quantity: 1 }],
        customerId: null,
        customer: {
          name: 'Beto',
          phoneNumber: '+54 9 11 2222-2222',
          addresses: [{ address: 'Stale address', directions: 'Stale' }],
        },
        orderType: 'delivery',
        source: 'walk_in',
        deliveryAddress: 'Calle 9',
        deliveryDirections: 'Portón azul',
        saveAddress: false,
      })
    );

    expect(prepareNewCustomerMock).toHaveBeenCalledWith({
      name: 'Beto',
      phoneNumber: '+54 9 11 2222-2222',
      addresses: [],
    });
    expect(batches[0]).toHaveLength(5);
    expect(addressValues).toEqual([]);
    expect(ordersValues[0]).toMatchObject({
      deliveryAddress: 'Calle 9',
      deliveryDirections: 'Portón azul',
    });
  });

  it('saves an additional address for an existing customer without changing the usual address', async () => {
    const { batches, executeQueries, addressValues, ordersValues } = mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00', available: true }]);

    await createIntakeOrder(
      intakeInput({
        items: [{ productId: 1, quantity: 1 }],
        orderType: 'delivery',
        source: 'walk_in',
        deliveryAddress: 'Otra calle 9',
        deliveryDirections: 'Timbre 5',
        saveAddress: true,
      })
    );

    expect(batches[0]).toHaveLength(6);
    expect(addressValues).toEqual([]);
    const [revisionGuard, addressInsert] = walkedQueries(executeQueries);
    expect(revisionGuard.text).toContain('addresses_revision');
    expect(revisionGuard.values).toEqual(expect.arrayContaining(['c1', 0]));
    expect(addressInsert.text).toContain('INSERT INTO');
    expect(addressInsert.text).toContain('customer_addresses');
    expect(addressInsert.text).toContain('normalized_address');
    expect(addressInsert.values).toEqual(
      expect.arrayContaining(['c1', 'Otra calle 9', 'otra calle 9', 'Timbre 5', false, 1])
    );
    expect(addressInsert.values).not.toContain(true);
    expect(findCustomerForWriteMock).toHaveBeenCalledWith('c1');
    expect(ordersValues[0]).toMatchObject({
      deliveryAddress: 'Otra calle 9',
      deliveryDirections: 'Timbre 5',
    });
  });

  it('makes a first saved address usual for an existing customer with none', async () => {
    const { executeQueries } = mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00', available: true }]);
    mockCustomerState({ addresses: [] });

    await createIntakeOrder(
      intakeInput({
        items: [{ productId: 1, quantity: 1 }],
        orderType: 'delivery',
        source: 'walk_in',
        deliveryAddress: 'Calle 9',
        deliveryDirections: 'Portón',
        saveAddress: true,
      })
    );

    const [, addressInsert] = walkedQueries(executeQueries);
    expect(addressInsert.values).toEqual(
      expect.arrayContaining(['c1', 'Calle 9', 'calle 9', 'Portón', true, 1])
    );
  });

  it('consumes pending legacy directions when saving the first existing-customer address', async () => {
    const { executeQueries, ordersValues } = mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00', available: true }]);
    mockCustomerState({ addresses: [] }, 'Timbre 5', 2);

    await createIntakeOrder(
      intakeInput({
        items: [{ productId: 1, quantity: 1 }],
        orderType: 'delivery',
        source: 'walk_in',
        deliveryAddress: 'Calle 9',
        saveAddress: true,
      })
    );

    const [revisionGuard, addressInsert] = walkedQueries(executeQueries);
    expect(revisionGuard.text).toContain('pending_directions = NULL');
    expect(revisionGuard.values).toEqual(expect.arrayContaining(['c1', 2]));
    expect(addressInsert.values).toEqual(
      expect.arrayContaining(['c1', 'Calle 9', 'Timbre 5', true, 3])
    );
    expect(ordersValues[0].deliveryDirections).toBe('Timbre 5');
  });

  it('retries a concurrent first-address save and re-plans the usual flag from fresh state', async () => {
    const { batches, executeQueries, ordersValues } = mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00', available: true }]);
    mockCustomerState({ addresses: [] }, 'Timbre 5', 0);
    findCustomerForWriteMock
      .mockResolvedValueOnce({
        customer: { ...customer, addresses: [] },
        pendingDirections: 'Timbre 5',
        revision: 0,
      })
      .mockResolvedValueOnce({
        customer: {
          ...customer,
          addresses: [
            {
              id: 'a-concurrent',
              address: 'Otra calle 9',
              directions: 'Portón verde',
              isDefault: true,
            },
          ],
        },
        pendingDirections: null,
        revision: 1,
      });
    dbMock.batch.mockRejectedValueOnce(
      Object.assign(new Error('division by zero'), { code: '22012' })
    );

    await createIntakeOrder(
      intakeInput({
        items: [{ productId: 1, quantity: 1 }],
        orderType: 'delivery',
        source: 'walk_in',
        deliveryAddress: 'Calle nueva 7',
        deliveryDirections: 'Timbre 7',
        saveAddress: true,
      })
    );

    expect(batches).toHaveLength(1);
    expect(findCustomerForWriteMock).toHaveBeenCalledTimes(2);
    const [revisionGuard, addressInsert] = walkedQueries(executeQueries);
    expect(revisionGuard.values).toEqual(expect.arrayContaining(['c1', 1]));
    // The concurrent first address already consumed pending directions, so the
    // retry must not clear pending_directions or promote a second usual row.
    expect(revisionGuard.text).toContain('addresses_revision');
    expect(revisionGuard.text).not.toContain('pending_directions = NULL');
    expect(addressInsert.values).toEqual(
      expect.arrayContaining(['c1', 'Calle nueva 7', 'calle nueva 7', 'Timbre 7', false, 2])
    );
    expect(ordersValues[0]).toMatchObject({
      deliveryAddress: 'Calle nueva 7',
      deliveryDirections: 'Timbre 7',
    });
  });

  it('reuses an exact normalized duplicate saved address without inserting another row', async () => {
    const { batches, addressValues, ordersValues } = mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00', available: true }]);
    mockCustomerState({
      addresses: [
        {
          id: 'a1',
          address: 'Av. Siempre Viva 742, Buenos Aires',
          directions: 'Portón verde',
          isDefault: true,
        },
      ],
    });

    await createIntakeOrder(
      intakeInput({
        items: [{ productId: 1, quantity: 1 }],
        orderType: 'delivery',
        source: 'walk_in',
        deliveryAddress: 'av. siempre viva 742, buenos aires',
        deliveryDirections: 'Timbre 9',
        saveAddress: true,
      })
    );

    expect(batches[0]).toHaveLength(4);
    expect(addressValues).toEqual([]);
    expect(ordersValues[0]).toMatchObject({
      deliveryAddress: 'av. siempre viva 742, buenos aires',
      deliveryDirections: 'Timbre 9',
    });
  });

  it('keeps one-off delivery snapshots independent from the usual saved address directions', async () => {
    const { batches, addressValues, ordersValues } = mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00', available: true }]);

    await createIntakeOrder(
      intakeInput({
        items: [{ productId: 1, quantity: 1 }],
        orderType: 'delivery',
        source: 'walk_in',
        deliveryAddress: 'Calle 1',
        deliveryDirections: '',
        saveAddress: false,
      })
    );

    expect(batches[0]).toHaveLength(4);
    expect(addressValues).toEqual([]);
    expect(ordersValues[0]).toMatchObject({
      deliveryAddress: 'Calle 1',
      deliveryDirections: '',
    });
  });

  it('validates paid-requires-method before preparing a new delivery customer with address saving', async () => {
    mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00', available: true }]);

    await expect(
      createIntakeOrder(
        intakeInput({
          items: [{ productId: 1, quantity: 1 }],
          customerId: null,
          customer: { name: 'Beto', phoneNumber: '5491122222222' },
          orderType: 'delivery',
          source: 'walk_in',
          deliveryAddress: 'Calle 9',
          deliveryDirections: 'Portón',
          saveAddress: true,
          paymentStatus: 'paid',
          paymentMethod: null,
        })
      )
    ).rejects.toBeInstanceOf(PaymentMethodRequiredError);
    expect(prepareNewCustomerMock).not.toHaveBeenCalled();
    expect(dbMock.batch).not.toHaveBeenCalled();
  });

  it('rejects a saved address that does not belong to the selected customer', async () => {
    const { batches } = mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00', available: true }]);

    await expect(
      createIntakeOrder(
        intakeInput({
          items: [{ productId: 1, quantity: 1 }],
          orderType: 'delivery',
          source: 'walk_in',
          savedAddressId: 'not-this-customers-address',
        })
      )
    ).rejects.toBeInstanceOf(SavedAddressNotFoundError);
    expect(batches).toHaveLength(0);
  });

  it('rejects saved-address selection for pickups and inline new customers', async () => {
    const { batches } = mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00', available: true }]);

    await expect(
      createIntakeOrder(
        intakeInput({
          items: [{ productId: 1, quantity: 1 }],
          orderType: 'pickup',
          source: 'walk_in',
          savedAddressId: 'a1',
        })
      )
    ).rejects.toBeInstanceOf(SavedAddressNotFoundError);

    await expect(
      createIntakeOrder(
        intakeInput({
          items: [{ productId: 1, quantity: 1 }],
          customerId: null,
          customer: { name: 'Beto', phoneNumber: '5491122222222' },
          orderType: 'delivery',
          source: 'walk_in',
          savedAddressId: 'a1',
        })
      )
    ).rejects.toBeInstanceOf(SavedAddressNotFoundError);
    expect(prepareNewCustomerMock).not.toHaveBeenCalled();
    expect(batches).toHaveLength(0);
  });

  it('clears delivery snapshots on pickup orders', async () => {
    const { ordersValues } = mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00', available: true }]);

    await createIntakeOrder(
      intakeInput({
        items: [{ productId: 1, quantity: 1 }],
        orderType: 'pickup',
        source: 'walk_in',
        deliveryAddress: 'Should be ignored',
        deliveryDirections: 'Should be ignored',
        deliveryNotes: 'Should be ignored',
      })
    );

    expect(ordersValues[0]).toMatchObject({
      deliveryAddress: '',
      deliveryDirections: '',
      deliveryNotes: '',
    });
  });

  it('requires a phone number for phone/text orders and deliveries', async () => {
    mockAtomicWrites();
    mockCustomerState({ phoneNumber: null });

    await expect(createIntakeOrder(intakeInput({ source: 'phone' }))).rejects.toBeInstanceOf(
      CustomerPhoneRequiredError
    );
    await expect(
      createIntakeOrder(intakeInput({ source: 'text', orderType: 'pickup' }))
    ).rejects.toBeInstanceOf(CustomerPhoneRequiredError);
    await expect(
      createIntakeOrder(
        intakeInput({
          source: 'walk_in',
          orderType: 'delivery',
          deliveryAddress: 'Calle 1',
        })
      )
    ).rejects.toBeInstanceOf(CustomerPhoneRequiredError);
  });

  it('allows a phone-less customer for walk-in pickup', async () => {
    mockAtomicWrites();
    mockCustomerState({ phoneNumber: null });

    await expect(
      createIntakeOrder(intakeInput({ source: 'walk_in', orderType: 'pickup' }))
    ).resolves.toMatchObject({ customerId: 'c1' });
  });

  it('preserves stored selected-customer phone presence for non-digit values', async () => {
    mockAtomicWrites();
    mockCustomerState({ phoneNumber: 'N/A' });

    await expect(createIntakeOrder(intakeInput({ source: 'phone' }))).resolves.toMatchObject({
      customerId: 'c1',
    });
  });

  it('rejects an unknown selected customer', async () => {
    mockAtomicWrites();
    findCustomerForWriteMock.mockResolvedValue(null);

    await expect(createIntakeOrder(intakeInput())).rejects.toBeInstanceOf(CustomerNotFoundError);
  });

  it('rejects unknown products instead of guessing a total', async () => {
    mockCatalog([{ id: 1, price: '10.00', available: true }]);
    mockAtomicWrites();

    await expect(createIntakeOrder(intakeInput())).rejects.toThrow(/Invalid product IDs: 2/);
  });

  it('rejects unavailable products', async () => {
    mockCatalog([
      { id: 1, price: '10.00', available: true },
      { id: 2, price: '5.50', available: false },
    ]);
    mockAtomicWrites();

    await expect(createIntakeOrder(intakeInput())).rejects.toThrow(/Invalid product IDs: 2/);
  });

  it('validates the delivery fee before creating an inline customer', async () => {
    mockAtomicWrites();

    await expect(
      createIntakeOrder(
        intakeInput({
          customerId: null,
          customer: { name: 'Beto', phoneNumber: '5491122222222' },
          orderType: 'delivery',
          deliveryAddress: 'Calle 1',
          deliveryFee: 'not-money',
        })
      )
    ).rejects.toBeInstanceOf(InvalidMoneyError);
    expect(prepareNewCustomerMock).not.toHaveBeenCalled();
    expect(dbMock.batch).not.toHaveBeenCalled();
  });

  it('validates products before creating an inline customer', async () => {
    mockCatalog([{ id: 1, price: '10.00', available: true }]);
    mockAtomicWrites();

    await expect(
      createIntakeOrder(
        intakeInput({
          customerId: null,
          customer: { name: 'Beto', phoneNumber: '5491122222222' },
        })
      )
    ).rejects.toThrow(/Invalid product IDs: 2/);
    expect(prepareNewCustomerMock).not.toHaveBeenCalled();
  });

  it('expires the orders tag and deducts stock after intake', async () => {
    mockAtomicWrites();

    const result = await createIntakeOrder(intakeInput());

    expect(revalidateTagMock).toHaveBeenCalledWith('orders', { expire: 0 });
    expect(deductInventoryMock).toHaveBeenCalledWith(result.id);
  });

  it('logs intake shortfalls while still returning the created order', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockAtomicWrites();
    deductInventoryMock.mockResolvedValueOnce({
      applied: [],
      shortfalls: [{ ingredientId: 7, requested: 2, available: 0 }],
    });

    const result = await createIntakeOrder(intakeInput());

    expect(result.id).toBeTruthy();
    expect(errorSpy).toHaveBeenCalledWith(
      '[orders] Order transcribed with insufficient inventory',
      expect.objectContaining({ orderId: result.id, shortfallCount: 1 })
    );
    errorSpy.mockRestore();
  });

  it('logs intake inventory failures without failing the created order', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockAtomicWrites();
    deductInventoryMock.mockRejectedValueOnce(new Error('inventory down'));

    await expect(createIntakeOrder(intakeInput())).resolves.toMatchObject({ customerId: 'c1' });
    expect(errorSpy).toHaveBeenCalledWith(
      '[orders] Inventory deduction failed for transcribed order',
      expect.objectContaining({ errorName: 'Error' })
    );
    expect(JSON.stringify(errorSpy.mock.calls[0])).not.toContain('inventory down');
    errorSpy.mockRestore();
  });
});
