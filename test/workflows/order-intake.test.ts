import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/db/drizzle', () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    batch: vi.fn(),
  },
}));

vi.mock('@/modules/users/persons', () => ({
  findOrCreatePerson: vi.fn(),
}));

import { db } from '@/db/drizzle';
import { orders } from '@/db/schema';
import { createIntakeOrder, type IntakeOrderInput } from '@/modules/orders/actions/intake';
import { findOrCreatePerson } from '@/modules/users/persons';

const dbMock = vi.mocked(db);
const findOrCreatePersonMock = vi.mocked(findOrCreatePerson);

const person = {
  id: 'p1',
  name: 'Ana',
  email: null,
  phoneNumber: '5491123456789',
  hasCredentials: false,
};

interface OrderValues {
  id?: string;
  userId?: string;
  takenById?: string | null;
  total?: string;
  contactName?: string;
  contactPhone?: string;
  deliveryAddress?: string;
  notes?: string;
  orderType?: string;
  source?: string;
  paymentMethod?: string;
  paymentStatus?: string;
}

function intakeInput(overrides: Partial<IntakeOrderInput> = {}): IntakeOrderInput {
  return {
    person: { name: 'Ana', phoneNumber: '5491123456789' },
    items: [
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 1 },
    ],
    orderType: 'pickup',
    source: 'phone',
    paymentMethod: 'cash',
    paymentStatus: 'unpaid',
    ...overrides,
  };
}

/** Catalog rows returned by the price lookup; queued per test. */
function mockCatalog(rows: { id: number; price: string }[]) {
  dbMock.select.mockImplementation(
    () =>
      ({
        from: () => ({ where: () => Promise.resolve(rows) }),
      }) as never
  );
}

/** Records every `values()` payload per table and assembles the atomic batch. */
function mockAtomicWrites() {
  const batches: unknown[][] = [];
  const ordersValues: OrderValues[] = [];
  const dependentValues: { orderId: string }[] = [];

  const insert = vi.fn((table: unknown) => ({
    values: (values: Record<string, unknown>) => {
      if (table === orders) {
        ordersValues.push(values);
      } else if (Array.isArray(values)) {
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
    return Promise.resolve(queries.map(() => []));
  }) as never);

  return { batches, ordersValues, dependentValues };
}

describe('createIntakeOrder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findOrCreatePersonMock.mockResolvedValue(person);
    mockCatalog([
      { id: 1, price: '10.00' },
      { id: 2, price: '5.50' },
    ]);
  });

  it('computes the total server-side from catalog prices', async () => {
    const { ordersValues } = mockAtomicWrites();

    const result = await createIntakeOrder(intakeInput());

    expect(ordersValues[0].total).toBe('25.50');
    expect(result.total).toBe('25.50');
    expect(findOrCreatePersonMock).toHaveBeenCalledWith(intakeInput().person);
  });

  it('persists order, status history and items in one atomic batch', async () => {
    const { batches, ordersValues, dependentValues } = mockAtomicWrites();

    const result = await createIntakeOrder(intakeInput());

    expect(batches[0]).toHaveLength(3);
    expect(ordersValues[0].id).toBe(result.id);
    expect(dependentValues).toHaveLength(3);
    expect(dependentValues.every((value) => value.orderId === result.id)).toBe(true);
  });

  it('stamps the contact snapshot, channel and payment state', async () => {
    const { ordersValues } = mockAtomicWrites();

    await createIntakeOrder(
      intakeInput({ source: 'text', paymentMethod: 'transfer', paymentStatus: 'paid' })
    );

    expect(ordersValues[0]).toMatchObject({
      userId: person.id,
      takenById: null,
      contactName: 'Ana',
      contactPhone: '5491123456789',
      deliveryAddress: '',
      orderType: 'pickup',
      source: 'text',
      paymentMethod: 'transfer',
      paymentStatus: 'paid',
    });
  });

  it('stamps the staff member who transcribed the order', async () => {
    const { ordersValues } = mockAtomicWrites();

    await createIntakeOrder(intakeInput({ takenById: 'u-staff' }));

    expect(ordersValues[0].takenById).toBe('u-staff');
  });

  it('keeps address and notes only when provided', async () => {
    const { ordersValues } = mockAtomicWrites();
    mockCatalog([{ id: 1, price: '10.00' }]);

    await createIntakeOrder(
      intakeInput({
        items: [{ productId: 1, quantity: 1 }],
        orderType: 'delivery',
        source: 'walk_in',
        deliveryAddress: 'Calle Falsa 123',
        notes: 'timbre 2',
      })
    );

    expect(ordersValues[0]).toMatchObject({
      deliveryAddress: 'Calle Falsa 123',
      notes: 'timbre 2',
      orderType: 'delivery',
      source: 'walk_in',
    });
  });

  it('rejects unknown products instead of guessing a total', async () => {
    mockCatalog([{ id: 1, price: '10.00' }]);
    mockAtomicWrites();

    await expect(createIntakeOrder(intakeInput())).rejects.toThrow(/Invalid product IDs: 2/);
  });
});
