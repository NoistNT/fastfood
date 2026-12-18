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
};

function fakeSql(counts: Record<string, number>) {
  return vi.fn().mockResolvedValue([counts]) as unknown as Sql;
}

describe('assertSeedInvariants', () => {
  it('passes when every seed invariant count is zero', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    await expect(assertSeedInvariants(fakeSql(cleanCounts))).resolves.toEqual(cleanCounts);
    log.mockRestore();
  });

  it('throws with the failing invariant names and counts', async () => {
    const sql = fakeSql({
      ...cleanCounts,
      pickupMissingZeroFee: 2,
      paymentHistoryMismatch: 1,
    });

    await expect(assertSeedInvariants(sql)).rejects.toThrow(
      'Seed invariant check failed: pickupMissingZeroFee=2, paymentHistoryMismatch=1'
    );
  });
});
