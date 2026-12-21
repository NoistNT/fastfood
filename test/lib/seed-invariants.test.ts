import { describe, expect, it, vi } from 'vitest';

import { assertSeedInvariants } from '@/scripts/seed-runner';

type Sql = Parameters<typeof assertSeedInvariants>[0];

const cleanCounts = {
  completedDeliveryMissingDriverOrFee: 0,
  readyDeliveryMissingFee: 0,
  pickupMissingZeroFee: 0,
  assignedDriverNotActiveDelivery: 0,
  paymentHistoryMismatch: 0,
  statusHistoryMismatch: 0,
  orderSubtotalMismatch: 0,
  unpaidOrderWithPaymentMethod: 0,
  paidOrderMissingPaymentMethod: 0,
  customerMultipleDefaultAddresses: 0,
  customerAddressesMissingDefault: 0,
  deliverySnapshotInconsistent: 0,
};

function fakeSql(rows: unknown[]) {
  return { query: vi.fn().mockResolvedValue(rows) } as unknown as Sql;
}

describe('assertSeedInvariants', () => {
  it('passes when every seed invariant count is zero', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    await expect(assertSeedInvariants(fakeSql([cleanCounts]))).resolves.toEqual(cleanCounts);
    log.mockRestore();
  });

  it('throws with the failing invariant names and counts', async () => {
    const sql = fakeSql([
      {
        ...cleanCounts,
        pickupMissingZeroFee: 2,
        paymentHistoryMismatch: 1,
        orderSubtotalMismatch: 3,
      },
    ]);

    await expect(assertSeedInvariants(sql)).rejects.toThrow(
      'Seed invariant check failed: pickupMissingZeroFee=2, paymentHistoryMismatch=1, orderSubtotalMismatch=3'
    );
  });

  it('reports unpaid orders with a payment method and paid orders without one', async () => {
    const sql = fakeSql([
      {
        ...cleanCounts,
        unpaidOrderWithPaymentMethod: 1,
        paidOrderMissingPaymentMethod: 2,
      },
    ]);

    await expect(assertSeedInvariants(sql)).rejects.toThrow(
      'Seed invariant check failed: unpaidOrderWithPaymentMethod=1, paidOrderMissingPaymentMethod=2'
    );
  });

  it('reports customers with multiple or missing usual saved addresses', async () => {
    const sql = fakeSql([
      {
        ...cleanCounts,
        customerMultipleDefaultAddresses: 1,
        customerAddressesMissingDefault: 2,
      },
    ]);

    await expect(assertSeedInvariants(sql)).rejects.toThrow(
      'Seed invariant check failed: customerMultipleDefaultAddresses=1, customerAddressesMissingDefault=2'
    );
  });

  it('reports inconsistent delivery destination snapshots', async () => {
    const sql = fakeSql([{ ...cleanCounts, deliverySnapshotInconsistent: 3 }]);
    await expect(assertSeedInvariants(sql)).rejects.toThrow(
      'Seed invariant check failed: deliverySnapshotInconsistent=3'
    );
  });

  it('rejects missing or non-numeric invariant fields', async () => {
    const { paymentHistoryMismatch: _omitted, ...missing } = cleanCounts;
    await expect(assertSeedInvariants(fakeSql([missing]))).rejects.toThrow(
      'Seed invariant query returned invalid paymentHistoryMismatch: undefined'
    );
    await expect(
      assertSeedInvariants(fakeSql([{ ...cleanCounts, pickupMissingZeroFee: '0' }]))
    ).rejects.toThrow('Seed invariant query returned invalid pickupMissingZeroFee: 0');
    await expect(assertSeedInvariants(fakeSql([]))).rejects.toThrow(
      'Seed invariant query returned no row'
    );
  });
});
