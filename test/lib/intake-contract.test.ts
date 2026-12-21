import type { CustomerRecord } from '@/modules/customers/types';

import { describe, expect, it } from 'vitest';

import { intakeOrderSchema } from '@/app/api/dashboard/orders/route';
import { isValidDeliveryFee } from '@/lib/money';
import { createIntakeSchema } from '@/modules/dashboard/intake-schema';
import {
  INTAKE_LIMITS,
  classifyCustomerModeSelection,
  classifyIntakeCustomerSelection,
  getSavedAddressSelectionError,
  hasPhoneNumber,
  hasStoredCustomerPhone,
  isCustomerMode,
  isDeliveryDestinationMissing,
  isNewCustomerSelection,
  isSaveAddressSelectionInvalid,
  isValidIntakeQuantity,
  requiresPhone,
} from '@/modules/orders/intake-contract';
import { ORDER_SOURCE, ORDER_TYPE, type OrderSource, type OrderType } from '@/modules/orders/types';

const t = (key: string) => key;

const phoneCustomer: CustomerRecord = {
  id: 'c1',
  name: 'Ana',
  phoneNumber: '5491123456789',
  addresses: [{ id: 'a1', address: 'Calle 1', directions: '', isDefault: true }],
};

const CUSTOMER_ID = '550e8400-e29b-41d4-a716-446655440001';

function clientCreateSchema() {
  return createIntakeSchema(t, { customerMode: 'create', selectedCustomer: null });
}

function clientSelectedSchema() {
  return createIntakeSchema(t, { customerMode: 'search', selectedCustomer: phoneCustomer });
}

function clientValues(overrides: Record<string, unknown> = {}) {
  return {
    personName: 'Ana',
    personPhone: '',
    personAddress: '',
    personDirections: '',
    items: [{ productId: 1, quantity: 1 }],
    orderType: ORDER_TYPE.PICKUP,
    source: ORDER_SOURCE.WALK_IN,
    paymentMethod: 'cash',
    paymentStatus: 'unpaid',
    savedAddressId: '',
    saveAddress: true,
    deliveryAddress: '',
    deliveryDirections: '',
    deliveryNotes: '',
    deliveryFee: '',
    notes: '',
    ...overrides,
  };
}

function serverValues(overrides: Record<string, unknown> = {}) {
  return {
    customerId: CUSTOMER_ID,
    items: [{ productId: 1, quantity: 1 }],
    ...overrides,
  };
}

describe('intake contract predicates', () => {
  it('classifies customer selections without ambiguity', () => {
    expect(
      classifyIntakeCustomerSelection({ hasSelectedCustomer: false, hasNewCustomer: false })
    ).toBe('missing');
    expect(
      classifyIntakeCustomerSelection({ hasSelectedCustomer: false, hasNewCustomer: true })
    ).toBe('new');
    expect(
      classifyIntakeCustomerSelection({ hasSelectedCustomer: true, hasNewCustomer: false })
    ).toBe('existing');
    expect(
      classifyIntakeCustomerSelection({ hasSelectedCustomer: true, hasNewCustomer: true })
    ).toBe('conflict');
  });

  it('recognizes customer modes and new-customer entry only when no customer is selected', () => {
    expect(isCustomerMode('search')).toBe(true);
    expect(isCustomerMode('create')).toBe(true);
    expect(isCustomerMode('other')).toBe(false);
    expect(isNewCustomerSelection('create', false)).toBe(true);
    expect(isNewCustomerSelection('create', true)).toBe(false);
    expect(isNewCustomerSelection('search', false)).toBe(false);
    expect(classifyCustomerModeSelection('search', false)).toBe('missing');
    expect(classifyCustomerModeSelection('create', false)).toBe('new');
    expect(classifyCustomerModeSelection('create', true)).toBe('existing');
    expect(classifyCustomerModeSelection('search', true)).toBe('existing');
  });

  it('distinguishes normalized new-customer phones from stored customer phone presence', () => {
    expect(hasPhoneNumber('+54 9 11 2345-6789')).toBe(true);
    expect(hasPhoneNumber('N/A')).toBe(false);
    expect(hasPhoneNumber('   ')).toBe(false);
    expect(hasPhoneNumber(null)).toBe(false);
    expect(hasStoredCustomerPhone('+54 9 11 2345-6789')).toBe(true);
    expect(hasStoredCustomerPhone('N/A')).toBe(true);
    expect(hasStoredCustomerPhone('')).toBe(false);
    expect(hasStoredCustomerPhone(null)).toBe(false);
  });

  it('requires phone for phone/text orders and all deliveries only', () => {
    const expected: Record<OrderSource, Record<OrderType, boolean>> = {
      phone: { pickup: true, delivery: true },
      text: { pickup: true, delivery: true },
      walk_in: { pickup: false, delivery: true },
      other: { pickup: false, delivery: true },
    };
    for (const source of Object.values(ORDER_SOURCE)) {
      for (const orderType of Object.values(ORDER_TYPE)) {
        expect(requiresPhone(source, orderType), `${source}/${orderType}`).toBe(
          expected[source][orderType]
        );
      }
    }
  });

  it('validates quantity and delivery address rules against explicit boundaries', () => {
    for (const value of [1, 2, 99]) expect(isValidIntakeQuantity(value)).toBe(true);
    for (const value of [0, 100, 1.5, Number.NaN]) expect(isValidIntakeQuantity(value)).toBe(false);
    expect(isDeliveryDestinationMissing(ORDER_TYPE.PICKUP, null, null)).toBe(false);
    expect(isDeliveryDestinationMissing(ORDER_TYPE.DELIVERY, null, null)).toBe(true);
    expect(isDeliveryDestinationMissing(ORDER_TYPE.DELIVERY, null, '   ')).toBe(true);
    expect(isDeliveryDestinationMissing(ORDER_TYPE.DELIVERY, 'saved-id', null)).toBe(false);
    expect(isDeliveryDestinationMissing(ORDER_TYPE.DELIVERY, null, 'Calle 1')).toBe(false);
    expect(getSavedAddressSelectionError(ORDER_TYPE.DELIVERY, 'saved-id', 'c1')).toBeNull();
    expect(getSavedAddressSelectionError(ORDER_TYPE.PICKUP, 'saved-id', 'c1')).toBe('nonDelivery');
    expect(getSavedAddressSelectionError(ORDER_TYPE.DELIVERY, 'saved-id', null)).toBe(
      'missingCustomer'
    );
    expect(isSaveAddressSelectionInvalid(ORDER_TYPE.DELIVERY, true)).toBe(false);
    expect(isSaveAddressSelectionInvalid(ORDER_TYPE.PICKUP, true)).toBe(true);
  });
});

describe('client and server intake schema parity', () => {
  it('shares name, phone, and text length limits', () => {
    const clientCreate = clientCreateSchema();

    expect(
      clientCreate.safeParse(clientValues({ personName: 'A'.repeat(INTAKE_LIMITS.customerName) }))
        .success
    ).toBe(true);
    const clientNameIssue = clientCreate
      .safeParse(clientValues({ personName: 'A'.repeat(INTAKE_LIMITS.customerName + 1) }))
      .error?.issues.find((issue) => issue.path[0] === 'personName');
    expect(clientNameIssue?.message).toBe('fieldTooLong');

    expect(
      intakeOrderSchema.safeParse(
        serverValues({
          customerId: null,
          customer: { name: 'A'.repeat(INTAKE_LIMITS.customerName) },
          source: ORDER_SOURCE.WALK_IN,
        })
      ).success
    ).toBe(true);
    expect(
      intakeOrderSchema.safeParse(
        serverValues({
          customerId: null,
          customer: { name: 'A'.repeat(INTAKE_LIMITS.customerName + 1) },
          source: ORDER_SOURCE.WALK_IN,
        })
      ).success
    ).toBe(false);

    expect(
      clientCreate.safeParse(clientValues({ personPhone: '1'.repeat(INTAKE_LIMITS.customerPhone) }))
        .success
    ).toBe(true);
    expect(
      clientCreate.safeParse(
        clientValues({ personPhone: '1'.repeat(INTAKE_LIMITS.customerPhone + 1) })
      ).success
    ).toBe(false);
    expect(
      intakeOrderSchema.safeParse(
        serverValues({
          customerId: null,
          customer: { name: 'Ana', phoneNumber: '1'.repeat(INTAKE_LIMITS.customerPhone) },
        })
      ).success
    ).toBe(true);
    expect(
      intakeOrderSchema.safeParse(
        serverValues({
          customerId: null,
          customer: { name: 'Ana', phoneNumber: '1'.repeat(INTAKE_LIMITS.customerPhone + 1) },
        })
      ).success
    ).toBe(false);

    for (const field of ['personAddress', 'personDirections'] as const) {
      expect(
        clientCreate.safeParse(clientValues({ [field]: 'B'.repeat(INTAKE_LIMITS.longText) }))
          .success
      ).toBe(true);
      expect(
        clientCreate.safeParse(clientValues({ [field]: 'B'.repeat(INTAKE_LIMITS.longText + 1) }))
          .success
      ).toBe(false);
    }
    for (const field of ['deliveryAddress', 'deliveryDirections', 'notes'] as const) {
      expect(
        clientSelectedSchema().safeParse(
          clientValues({ [field]: 'C'.repeat(INTAKE_LIMITS.longText) })
        ).success
      ).toBe(true);
      expect(
        clientSelectedSchema().safeParse(
          clientValues({ [field]: 'C'.repeat(INTAKE_LIMITS.longText + 1) })
        ).success
      ).toBe(false);
      expect(
        intakeOrderSchema.safeParse(serverValues({ [field]: 'C'.repeat(INTAKE_LIMITS.longText) }))
          .success
      ).toBe(true);
      expect(
        intakeOrderSchema.safeParse(
          serverValues({ [field]: 'C'.repeat(INTAKE_LIMITS.longText + 1) })
        ).success
      ).toBe(false);
    }
    expect(
      intakeOrderSchema.safeParse(
        serverValues({
          customerId: null,
          customer: {
            name: 'Ana',
            addresses: [{ address: 'Calle 1', directions: 'D'.repeat(INTAKE_LIMITS.longText) }],
          },
          source: ORDER_SOURCE.WALK_IN,
        })
      ).success
    ).toBe(true);
    expect(
      intakeOrderSchema.safeParse(
        serverValues({
          customerId: null,
          customer: {
            name: 'Ana',
            addresses: [{ address: 'Calle 1', directions: 'D'.repeat(INTAKE_LIMITS.longText + 1) }],
          },
          source: ORDER_SOURCE.WALK_IN,
        })
      ).success
    ).toBe(false);
    expect(
      intakeOrderSchema.safeParse(
        serverValues({
          customerId: null,
          customer: { name: 'Ana', pendingDirections: 'D'.repeat(INTAKE_LIMITS.longText) },
          source: ORDER_SOURCE.WALK_IN,
        })
      ).success
    ).toBe(true);
  });

  it('shares quantity bounds and the item cap', () => {
    const clientSchema = clientSelectedSchema();
    for (const quantity of [0, 1, 99, 100, 1.5]) {
      const clientResult = clientSchema.safeParse(
        clientValues({ items: [{ productId: 1, quantity }] })
      );
      const serverResult = intakeOrderSchema.safeParse(
        serverValues({ items: [{ productId: 1, quantity }] })
      );
      const expected = quantity === 1 || quantity === 99;
      expect(clientResult.success, `client quantity ${quantity}`).toBe(expected);
      expect(serverResult.success, `server quantity ${quantity}`).toBe(expected);
      if (!expected) {
        const clientIssue = clientResult.error?.issues.find(
          (issue) => issue.path[0] === 'items' && issue.path[2] === 'quantity'
        );
        expect(clientIssue?.message).toBe('quantityInvalid');
      }
    }

    const atCap = Array.from({ length: INTAKE_LIMITS.maxItems }, () => ({
      productId: 1,
      quantity: 1,
    }));
    expect(clientSchema.safeParse(clientValues({ items: atCap })).success).toBe(true);
    expect(intakeOrderSchema.safeParse(serverValues({ items: atCap })).success).toBe(true);

    const overCap = [...atCap, { productId: 1, quantity: 1 }];
    const clientOver = clientSchema.safeParse(clientValues({ items: overCap }));
    expect(clientOver.success).toBe(false);
    expect(clientOver.error?.issues.find((issue) => issue.path[0] === 'items')?.message).toBe(
      'itemsTooMany'
    );
    expect(intakeOrderSchema.safeParse(serverValues({ items: overCap })).success).toBe(false);
  });

  it('validates saved-address selection on the client and server', () => {
    const clientSchema = clientSelectedSchema();
    const savedValues = clientValues({
      orderType: ORDER_TYPE.DELIVERY,
      source: ORDER_SOURCE.WALK_IN,
      savedAddressId: 'a1',
      deliveryAddress: '',
    });
    expect(clientSchema.safeParse(savedValues).success).toBe(true);
    expect(
      clientSchema
        .safeParse({ ...savedValues, savedAddressId: 'not-owned' })
        .error?.issues.find((issue) => issue.path[0] === 'savedAddressId')?.message
    ).toBe('addressRequired');
    expect(
      clientSchema
        .safeParse({ ...savedValues, savedAddressId: '', deliveryAddress: '' })
        .error?.issues.find((issue) => issue.path[0] === 'deliveryAddress')?.message
    ).toBe('addressRequired');

    expect(
      intakeOrderSchema.safeParse(
        serverValues({
          orderType: ORDER_TYPE.DELIVERY,
          source: ORDER_SOURCE.WALK_IN,
          savedAddressId: '550e8400-e29b-41d4-a716-446655440099',
          deliveryAddress: null,
        })
      ).success
    ).toBe(true);
    expect(
      intakeOrderSchema.safeParse(
        serverValues({
          orderType: ORDER_TYPE.PICKUP,
          savedAddressId: '550e8400-e29b-41d4-a716-446655440099',
        })
      ).success
    ).toBe(false);
    expect(
      intakeOrderSchema.safeParse(
        serverValues({
          orderType: ORDER_TYPE.PICKUP,
          saveAddress: true,
        })
      ).success
    ).toBe(false);
    expect(
      intakeOrderSchema.safeParse(
        serverValues({
          orderType: ORDER_TYPE.DELIVERY,
          source: ORDER_SOURCE.WALK_IN,
          deliveryAddress: 'Calle 9',
          saveAddress: true,
        })
      ).success
    ).toBe(true);
    expect(
      intakeOrderSchema.safeParse(
        serverValues({
          customerId: null,
          customer: { name: 'Ana', phoneNumber: '5491123456789' },
          orderType: ORDER_TYPE.DELIVERY,
          savedAddressId: '550e8400-e29b-41d4-a716-446655440099',
        })
      ).success
    ).toBe(false);
    expect(
      intakeOrderSchema.safeParse(
        serverValues({
          orderType: ORDER_TYPE.DELIVERY,
          savedAddressId: null,
          deliveryAddress: null,
        })
      ).success
    ).toBe(false);
  });

  it('requires delivery addresses on both surfaces without constraining pickup orders', () => {
    const clientSchema = clientSelectedSchema();
    for (const deliveryAddress of [undefined, '', '   ', 'Calle 1']) {
      const expected = deliveryAddress === 'Calle 1';
      const clientResult = clientSchema.safeParse(
        clientValues({
          orderType: ORDER_TYPE.DELIVERY,
          deliveryAddress,
          source: ORDER_SOURCE.WALK_IN,
        })
      );
      const serverResult = intakeOrderSchema.safeParse(
        serverValues({
          orderType: ORDER_TYPE.DELIVERY,
          deliveryAddress,
        })
      );
      expect(clientResult.success, `client address ${JSON.stringify(deliveryAddress)}`).toBe(
        expected
      );
      expect(serverResult.success, `server address ${JSON.stringify(deliveryAddress)}`).toBe(
        expected
      );
      if (!expected) {
        expect(
          clientResult.error?.issues.find((issue) => issue.path[0] === 'deliveryAddress')?.message
        ).toBe('addressRequired');
      }
    }
    expect(
      clientSchema.safeParse(clientValues({ orderType: ORDER_TYPE.PICKUP, deliveryAddress: '' }))
        .success
    ).toBe(true);
    expect(
      intakeOrderSchema.safeParse(serverValues({ orderType: ORDER_TYPE.PICKUP })).success
    ).toBe(true);
  });

  it('shares delivery fee validity while keeping malformed server fees rejected', () => {
    const clientSchema = clientSelectedSchema();
    for (const deliveryFee of ['', '0', '3.5', '99999999.99', '3.555', '-1', 'abc']) {
      const expected = deliveryFee === '' || isValidDeliveryFee(deliveryFee);
      const clientResult = clientSchema.safeParse(
        clientValues({
          orderType: ORDER_TYPE.DELIVERY,
          deliveryAddress: 'Calle 1',
          deliveryFee,
        })
      );
      const serverResult = intakeOrderSchema.safeParse(
        serverValues({
          orderType: ORDER_TYPE.DELIVERY,
          deliveryAddress: 'Calle 1',
          deliveryFee,
        })
      );
      expect(clientResult.success, `client fee ${JSON.stringify(deliveryFee)}`).toBe(expected);
      expect(serverResult.success, `server fee ${JSON.stringify(deliveryFee)}`).toBe(expected);
      if (!expected) {
        expect(
          clientResult.error?.issues.find((issue) => issue.path[0] === 'deliveryFee')?.message
        ).toBe('deliveryFeeInvalid');
      }
    }
    // Server validation only loosens for blank/absent fees, never malformed values.
    expect(intakeOrderSchema.safeParse(serverValues({ deliveryFee: 'not-money' })).success).toBe(
      false
    );
  });

  it('preserves stored selected-customer phone presence in the client schema', () => {
    for (const phoneNumber of [null, '', '   ', 'N/A', '+54 9 11 2345-6789']) {
      const schema = createIntakeSchema(t, {
        customerMode: 'search',
        selectedCustomer: { ...phoneCustomer, phoneNumber },
      });
      const result = schema.safeParse(
        clientValues({ source: ORDER_SOURCE.PHONE, orderType: ORDER_TYPE.PICKUP })
      );
      const expected = hasStoredCustomerPhone(phoneNumber);
      expect(result.success, `selected phone ${JSON.stringify(phoneNumber)}`).toBe(expected);
      if (!expected) {
        expect(result.error?.issues.find((issue) => issue.path[0] === 'personPhone')?.message).toBe(
          'phoneRequired'
        );
      }
    }
  });

  it('requires phones on the same source/order-type matrix on the server', () => {
    for (const source of Object.values(ORDER_SOURCE)) {
      for (const orderType of Object.values(ORDER_TYPE)) {
        const result = intakeOrderSchema.safeParse(
          serverValues({
            customerId: null,
            customer: { name: 'Ana' },
            source,
            orderType,
            deliveryAddress: orderType === ORDER_TYPE.DELIVERY ? 'Calle 1' : null,
          })
        );
        const phoneIssue = result.error?.issues.find(
          (issue) => issue.path[0] === 'customer' && issue.path[1] === 'phoneNumber'
        );
        expect(Boolean(phoneIssue), `${source}/${orderType}`).toBe(
          requiresPhone(source, orderType)
        );
      }
    }
  });

  it('keeps customer selection and mode rules aligned', () => {
    const serverMissing = intakeOrderSchema.safeParse({
      items: [{ productId: 1, quantity: 1 }],
    });
    const serverConflict = intakeOrderSchema.safeParse(serverValues({ customer: { name: 'Ana' } }));
    expect(serverMissing.error?.issues.some((issue) => issue.path[0] === 'customerId')).toBe(true);
    expect(serverConflict.error?.issues.some((issue) => issue.path[0] === 'customer')).toBe(true);

    const clientSearch = createIntakeSchema(t, {
      customerMode: 'search',
      selectedCustomer: null,
    });
    const clientCreate = clientCreateSchema();
    const missingIssue = clientSearch
      .safeParse(clientValues())
      .error?.issues.find((issue) => issue.path[0] === 'personName');
    expect(missingIssue?.message).toBe('customerRequired');
    expect(
      clientCreate
        .safeParse(clientValues({ personName: '   ' }))
        .error?.issues.find((issue) => issue.path[0] === 'personName')?.message
    ).toBe('customerNameRequired');
    expect(clientCreate.safeParse(clientValues({ personName: 'Ana' })).success).toBe(true);
    expect(clientSelectedSchema().safeParse(clientValues()).success).toBe(true);
  });
});
