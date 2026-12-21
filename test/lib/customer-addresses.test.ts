import { describe, expect, it } from 'vitest';

import {
  CUSTOMER_ADDRESS_SIMILARITY_THRESHOLD,
  CustomerAddressNotFoundError,
  findExactSavedAddress,
  findSimilarSavedAddresses,
  getUsualAddress,
  sortAddressesUsualFirst,
  normalizeAddress,
  reconcileCustomerAddresses,
} from '@/modules/customers/addresses';

const currentDefault = {
  id: 'a1',
  address: 'Av. Siempre Viva 742, Buenos Aires',
  directions: 'Portón verde',
  isDefault: true,
};
const currentOther = {
  id: 'a2',
  address: 'Calle Falsa 123, Buenos Aires',
  directions: '',
  isDefault: false,
};

describe('address normalization and similarity', () => {
  it('normalizes case, accents, punctuation, whitespace, and token boundaries', () => {
    expect(normalizeAddress('  Av. SIEMPRE Viva 742,   Buenos Aires!! ')).toBe(
      'av siempre viva 742 buenos aires'
    );
    expect(normalizeAddress('Mitre 512 — Lanús')).toBe('mitre 512 lanus');
    expect(normalizeAddress('Av.Siempre-Viva_742')).toBe('av siempre viva 742');
    expect(normalizeAddress('   ')).toBe('');
  });

  it('finds exact duplicates only after normalization', () => {
    const addresses = [currentDefault, currentOther];
    expect(findExactSavedAddress(addresses, 'av. siempre viva 742, BUENOS AIRES')).toEqual(
      currentDefault
    );
    expect(findExactSavedAddress(addresses, 'Av. Siempre Viva 999')).toBeUndefined();
    expect(findExactSavedAddress(addresses, '   ')).toBeUndefined();
  });

  it('finds similar non-exact saved addresses and ignores exact duplicates', () => {
    expect(CUSTOMER_ADDRESS_SIMILARITY_THRESHOLD).toBeGreaterThan(0);
    expect(
      findSimilarSavedAddresses([currentDefault, currentOther], 'Av. Siempre Viva 742')
    ).toEqual([{ address: currentDefault, score: expect.any(Number) }]);
    expect(
      findSimilarSavedAddresses(
        [currentDefault, currentOther],
        'av. siempre viva 742, buenos aires'
      )
    ).toEqual([]);
    expect(findSimilarSavedAddresses([currentDefault], 'Rivadavia 4120, Buenos Aires')).toEqual([]);
    expect(
      findSimilarSavedAddresses([currentDefault, currentOther], 'Calle Falsa 123', {
        excludeId: 'a2',
      })
    ).toEqual([]);
  });

  it('returns the usual address with a deterministic fallback', () => {
    expect(getUsualAddress([currentOther, currentDefault])).toEqual(currentDefault);
    expect(getUsualAddress([currentOther])).toEqual(currentOther);
    expect(getUsualAddress([])).toBeNull();
  });

  it('sorts the usual address first while preserving the remaining order', () => {
    const third = { ...currentOther, id: 'a3', address: 'Mitre 512', isDefault: false };
    expect(sortAddressesUsualFirst([currentOther, third, currentDefault])).toEqual([
      currentDefault,
      currentOther,
      third,
    ]);
  });
});

describe('reconcileCustomerAddresses', () => {
  it('makes the first address for a new customer usual', () => {
    const plan = reconcileCustomerAddresses(
      [],
      [
        { address: '  Calle 1  ', directions: '  Timbre 2 ' },
        { address: 'Calle 2', directions: '' },
      ],
      { createId: () => 'new-1' }
    );

    expect(plan.deletes).toEqual([]);
    expect(plan.updates).toEqual([]);
    expect(plan.final).toHaveLength(2);
    expect(plan.final[0]).toMatchObject({
      address: 'Calle 1',
      directions: 'Timbre 2',
      isDefault: true,
    });
    expect(plan.final[1]).toMatchObject({ address: 'Calle 2', isDefault: false });
  });

  it('reuses exact normalized duplicate rows instead of creating duplicates', () => {
    const plan = reconcileCustomerAddresses(
      [currentDefault],
      [
        { ...currentDefault },
        { address: 'av. siempre viva 742, buenos aires', directions: 'Other gate' },
      ]
    );

    expect(plan.final).toEqual([currentDefault]);
    expect(plan.creates).toEqual([]);
    expect(plan.updates).toEqual([]);
    expect(plan.deletes).toEqual([]);
  });

  it('updates edited rows, adds new rows, removes omitted rows, and changes the usual address', () => {
    let id = 0;
    const plan = reconcileCustomerAddresses(
      [currentDefault, currentOther],
      [
        {
          id: 'a1',
          address: 'Av. Siempre Viva 742, Buenos Aires',
          directions: 'Portón azul',
          isDefault: false,
        },
        {
          id: 'a2',
          address: 'Calle Falsa 123, Buenos Aires',
          directions: 'Depto 2B',
          isDefault: true,
        },
        { address: 'Belgrano 780', directions: '' },
      ],
      { createId: () => `created-${++id}` }
    );

    expect(plan.deletes).toEqual([]);
    expect(plan.creates).toEqual([
      { id: 'created-1', address: 'Belgrano 780', directions: '', isDefault: false },
    ]);
    expect(plan.updates).toEqual([
      {
        id: 'a1',
        address: 'Av. Siempre Viva 742, Buenos Aires',
        directions: 'Portón azul',
        isDefault: false,
      },
      {
        id: 'a2',
        address: 'Calle Falsa 123, Buenos Aires',
        directions: 'Depto 2B',
        isDefault: true,
      },
    ]);
    expect(plan.final.map((address) => [address.id, address.isDefault])).toEqual([
      ['a1', false],
      ['a2', true],
      ['created-1', false],
    ]);
  });

  it('promotes a remaining address deterministically when the usual one is removed', () => {
    const plan = reconcileCustomerAddresses(
      [currentDefault, currentOther],
      [{ id: 'a2', address: currentOther.address, directions: currentOther.directions }]
    );

    expect(plan.deletes).toEqual(['a1']);
    expect(plan.final).toEqual([{ ...currentOther, isDefault: true }]);
  });

  it('leaves no usual address when all saved addresses are removed', () => {
    const plan = reconcileCustomerAddresses([currentDefault], []);

    expect(plan.deletes).toEqual(['a1']);
    expect(plan.final).toEqual([]);
    expect(plan.creates).toEqual([]);
    expect(plan.updates).toEqual([]);
  });

  it('keeps the current usual address when a new address is added without changing it', () => {
    const plan = reconcileCustomerAddresses(
      [currentDefault, currentOther],
      [{ ...currentOther }, { ...currentDefault }, { address: 'Belgrano 780', directions: '' }],
      { createId: () => 'new-1' }
    );

    expect(plan.final.find((address) => address.isDefault)?.id).toBe('a1');
    expect(plan.final.find((address) => address.id === 'new-1')?.isDefault).toBe(false);
  });

  it('collapses exact duplicates within the requested list and rejects foreign ids', () => {
    const plan = reconcileCustomerAddresses([], [{ address: 'Calle 1' }, { address: 'Calle 1' }], {
      createId: () => 'new-1',
    });
    expect(plan.final).toEqual([
      { id: 'new-1', address: 'Calle 1', directions: '', isDefault: true },
    ]);

    expect(() =>
      reconcileCustomerAddresses(
        [currentDefault],
        [{ id: 'other-customer-address', address: 'Calle 9' }]
      )
    ).toThrow(CustomerAddressNotFoundError);
  });

  it('consumes pending directions on the first saved address without overriding explicit directions', () => {
    const first = reconcileCustomerAddresses([], [{ address: 'Calle 1', directions: '' }], {
      pendingDirections: 'Tocar timbre 3',
    });
    expect(first.consumePendingDirections).toBe(true);
    expect(first.final[0].directions).toBe('Tocar timbre 3');

    const explicit = reconcileCustomerAddresses(
      [],
      [{ address: 'Calle 1', directions: 'Entregar en portería' }],
      { pendingDirections: 'Tocar timbre 3' }
    );
    expect(explicit.consumePendingDirections).toBe(true);
    expect(explicit.final[0].directions).toBe('Entregar en portería');

    const noAddress = reconcileCustomerAddresses([], [], {
      pendingDirections: 'Tocar timbre 3',
    });
    expect(noAddress.consumePendingDirections).toBe(false);
  });

  it('does not consume pending directions when no new first address is saved', () => {
    const plan = reconcileCustomerAddresses([currentDefault], [currentDefault], {
      pendingDirections: 'Tocar timbre 3',
    });
    expect(plan.consumePendingDirections).toBe(false);
    expect(plan.final).toEqual([currentDefault]);
  });
});
