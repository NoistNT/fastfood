import type { CustomerRecord } from '@/modules/customers/types';

import { describe, expect, it } from 'vitest';

import { createIntakeSchema } from '@/modules/dashboard/intake-schema';
import { requiresPhone } from '@/modules/orders/intake-contract';
import { ORDER_SOURCE, ORDER_TYPE, type OrderSource, type OrderType } from '@/modules/orders/types';

const t = (key: string) => key;

const phoneCustomer: CustomerRecord = {
  id: 'c1',
  name: 'Ana',
  phoneNumber: '5491123456789',
  addresses: [{ id: 'a1', address: 'Calle 1', directions: '', isDefault: true }],
};

const phoneLessCustomer: CustomerRecord = {
  id: 'c2',
  name: 'Beto',
  phoneNumber: null,
  addresses: [],
};

function intakeValues(source: OrderSource, orderType: OrderType) {
  return {
    items: [{ productId: 1, quantity: 1 }],
    orderType,
    source,
    paymentMethod: 'cash' as const,
    paymentStatus: 'unpaid' as const,
    deliveryAddress: orderType === ORDER_TYPE.DELIVERY ? 'Calle 1' : '',
    deliveryFee: '',
    notes: '',
  };
}

describe('createIntakeSchema phone requirement parity', () => {
  it('requires new-customer phones on the same source/order-type matrix as requiresPhone', () => {
    const schema = createIntakeSchema(t, { customerMode: 'create', selectedCustomer: null });

    for (const source of Object.values(ORDER_SOURCE)) {
      for (const orderType of Object.values(ORDER_TYPE)) {
        const result = schema.safeParse({
          ...intakeValues(source, orderType),
          personName: 'Ana',
          personPhone: '',
        });

        const phoneIssue = result.error?.issues.find((issue) => issue.path[0] === 'personPhone');
        expect(Boolean(phoneIssue), `${source}/${orderType}`).toBe(
          requiresPhone(source, orderType)
        );
        if (phoneIssue) expect(phoneIssue.message).toBe('phoneRequired');
      }
    }
  });

  it('requires selected-customer phones on the same matrix and accepts phone-less walk-in pickups', () => {
    const schema = createIntakeSchema(t, {
      customerMode: 'search',
      selectedCustomer: phoneLessCustomer,
    });

    for (const source of Object.values(ORDER_SOURCE)) {
      for (const orderType of Object.values(ORDER_TYPE)) {
        const result = schema.safeParse(intakeValues(source, orderType));

        const phoneIssue = result.error?.issues.find((issue) => issue.path[0] === 'personPhone');
        expect(Boolean(phoneIssue), `${source}/${orderType}`).toBe(
          requiresPhone(source, orderType)
        );
        if (phoneIssue) expect(phoneIssue.message).toBe('phoneRequired');
      }
    }
  });

  it('accepts a selected customer with a phone for phone/text orders and deliveries', () => {
    const schema = createIntakeSchema(t, {
      customerMode: 'search',
      selectedCustomer: phoneCustomer,
    });

    const result = schema.safeParse(intakeValues(ORDER_SOURCE.PHONE, ORDER_TYPE.DELIVERY));
    expect(result.success).toBe(true);
  });

  it.each([0, 100, 1.5])(
    'rejects invalid row quantities like %s with the localized message',
    (quantity) => {
      const schema = createIntakeSchema(t, {
        customerMode: 'search',
        selectedCustomer: phoneCustomer,
      });
      const result = schema.safeParse({
        ...intakeValues(ORDER_SOURCE.PHONE, ORDER_TYPE.PICKUP),
        items: [{ productId: 1, quantity }],
      });

      expect(result.success).toBe(false);
      const issue = result.error?.issues.find(
        (candidate) =>
          candidate.path[0] === 'items' &&
          candidate.path[1] === 0 &&
          candidate.path[2] === 'quantity'
      );
      expect(issue?.message).toBe('quantityInvalid');
    }
  );

  it('accepts integer quantities 1 and 99', () => {
    const schema = createIntakeSchema(t, {
      customerMode: 'search',
      selectedCustomer: phoneCustomer,
    });
    for (const quantity of [1, 99]) {
      const result = schema.safeParse({
        ...intakeValues(ORDER_SOURCE.PHONE, ORDER_TYPE.PICKUP),
        items: [{ productId: 1, quantity }],
      });
      expect(result.success).toBe(true);
    }
  });

  it('reports row-level product and localized max-length issues', () => {
    const schema = createIntakeSchema(t, {
      customerMode: 'create',
      selectedCustomer: null,
    });
    const result = schema.safeParse({
      ...intakeValues(ORDER_SOURCE.WALK_IN, ORDER_TYPE.PICKUP),
      personName: 'A'.repeat(121),
      personPhone: '1'.repeat(41),
      personAddress: 'B'.repeat(501),
      personDirections: 'D'.repeat(501),
      notes: 'C'.repeat(501),
      items: [{ productId: 0, quantity: 1 }],
    });

    expect(result.success).toBe(false);
    const issues = result.error?.issues ?? [];
    expect(issues.find((issue) => issue.path[0] === 'personName')?.message).toBe('fieldTooLong');
    expect(issues.find((issue) => issue.path[0] === 'personPhone')?.message).toBe('fieldTooLong');
    expect(issues.find((issue) => issue.path[0] === 'personAddress')?.message).toBe('fieldTooLong');
    expect(issues.find((issue) => issue.path[0] === 'personDirections')?.message).toBe(
      'fieldTooLong'
    );
    expect(issues.find((issue) => issue.path[0] === 'notes')?.message).toBe('fieldTooLong');
    expect(issues.find((issue) => issue.path[0] === 'items' && issue.path[1] === 0)?.message).toBe(
      'itemPlaceholder'
    );
  });

  it('does not add a hidden phone error when no customer is selected in search mode', () => {
    const schema = createIntakeSchema(t, {
      customerMode: 'search',
      selectedCustomer: null,
    });
    const result = schema.safeParse({
      ...intakeValues(ORDER_SOURCE.PHONE, ORDER_TYPE.PICKUP),
      personName: '',
      personPhone: '',
    });

    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((issue) => issue.path.join('.')) ?? [];
    expect(paths).toContain('personName');
    expect(paths).not.toContain('personPhone');
  });

  it('uses distinct customer messages for search and create modes', () => {
    const searchSchema = createIntakeSchema(t, {
      customerMode: 'search',
      selectedCustomer: null,
    });
    const searchResult = searchSchema.safeParse({
      ...intakeValues(ORDER_SOURCE.WALK_IN, ORDER_TYPE.PICKUP),
      personName: '',
    });
    expect(
      searchResult.error?.issues.find((issue) => issue.path[0] === 'personName')?.message
    ).toBe('customerRequired');

    const createSchema = createIntakeSchema(t, {
      customerMode: 'create',
      selectedCustomer: null,
    });
    const createResult = createSchema.safeParse({
      ...intakeValues(ORDER_SOURCE.WALK_IN, ORDER_TYPE.PICKUP),
      personName: '   ',
    });
    expect(
      createResult.error?.issues.find((issue) => issue.path[0] === 'personName')?.message
    ).toBe('customerNameRequired');
  });
});
