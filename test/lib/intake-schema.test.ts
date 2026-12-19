import type { CustomerRecord } from '@/modules/customers/types';

import { describe, expect, it } from 'vitest';

import { createIntakeSchema } from '@/modules/dashboard/intake-schema';
import { ORDER_SOURCE, ORDER_TYPE, type OrderSource, type OrderType } from '@/modules/orders/types';
import { requiresPhone } from '@/modules/orders/validation';

const t = (key: string) => key;

const phoneCustomer: CustomerRecord = {
  id: 'c1',
  name: 'Ana',
  phoneNumber: '5491123456789',
  address: 'Calle 1',
  notes: null,
};

const phoneLessCustomer: CustomerRecord = {
  id: 'c2',
  name: 'Beto',
  phoneNumber: null,
  address: null,
  notes: null,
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
});
