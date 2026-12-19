import { beforeEach, describe, expect, it, vi } from 'vitest';

const executeMock = vi.fn((query: unknown) => ({ query }));
const batchMock = vi.fn();
const selectMock = vi.fn();

vi.mock('@/db/drizzle', () => ({
  db: {
    execute: (query: unknown) => executeMock(query),
    batch: (queries: unknown[]) => batchMock(queries),
    select: () => selectMock(),
  },
}));

import { replaceStaffRole, setStaffActive } from '@/modules/staff/staff';
import { sqlWalk } from '@/test/utils/test-helpers';

const STAFF_ID = '550e8400-e29b-41d4-a716-446655440001';
const ACTOR_ID = '550e8400-e29b-41d4-a716-446655440000';

function mockRoleLookup() {
  selectMock.mockReturnValue({
    from: () => ({
      where: () => ({ limit: async () => [{ id: 3 }] }),
    }),
  });
}

function mockBatchStatus(status: string) {
  batchMock.mockImplementation(async (_queries: unknown[]) => [
    { rows: [] },
    { rows: [{ status }] },
  ]);
}

describe('staff guard writes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRoleLookup();
  });

  it('runs role changes inside one transaction with an advisory lock and write-time guards', async () => {
    mockBatchStatus('ok');

    const result = await replaceStaffRole({
      staffId: STAFF_ID,
      roleName: 'staff',
      actorId: ACTOR_ID,
    });

    expect(result).toEqual({ ok: true });
    expect(batchMock).toHaveBeenCalledTimes(1);
    expect(batchMock.mock.calls[0][0]).toHaveLength(2);
    expect(executeMock).toHaveBeenCalledTimes(2);

    const lock = sqlWalk(executeMock.mock.calls[0][0]);
    expect(lock.text).toContain('pg_advisory_xact_lock');

    const write = sqlWalk(executeMock.mock.calls[1][0]);
    expect(write.text).toContain('self_demotion');
    expect(write.text).toContain('last_admin');
    expect(write.text).toContain('ON CONFLICT');
    expect(write.values).toEqual(expect.arrayContaining([STAFF_ID, ACTOR_ID, 'staff', 3]));
  });

  it('returns the role guard failure without applying the write', async () => {
    for (const reason of ['self_demotion', 'last_admin', 'not_found']) {
      mockBatchStatus(reason);
      await expect(
        replaceStaffRole({ staffId: STAFF_ID, roleName: 'staff', actorId: ACTOR_ID })
      ).resolves.toEqual({ ok: false, reason });
    }
  });

  it('runs activation changes with lock and self/last-admin guards in the transaction', async () => {
    mockBatchStatus('ok');

    const result = await setStaffActive({
      staffId: STAFF_ID,
      active: false,
      actorId: ACTOR_ID,
    });

    expect(result).toEqual({ ok: true });
    expect(batchMock.mock.calls[0][0]).toHaveLength(2);
    const lock = sqlWalk(executeMock.mock.calls[0][0]);
    expect(lock.text).toContain('pg_advisory_xact_lock');
    const write = sqlWalk(executeMock.mock.calls[1][0]);
    expect(write.text).toContain('self_deactivation');
    expect(write.text).toContain('last_admin');
    expect(write.text).toContain('deleted_at');
    expect(write.values).toEqual(expect.arrayContaining([STAFF_ID, ACTOR_ID, false]));
  });

  it('returns the status guard failure without applying the update', async () => {
    for (const reason of ['self_deactivation', 'last_admin', 'not_found']) {
      mockBatchStatus(reason);
      await expect(
        setStaffActive({ staffId: STAFF_ID, active: false, actorId: ACTOR_ID })
      ).resolves.toEqual({ ok: false, reason });
    }
  });
});
