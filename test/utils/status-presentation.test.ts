import type { OrderStatusHistoryView } from '@/modules/orders/types';

import { describe, expect, it } from 'vitest';

import { ORDER_STATUS } from '@/modules/orders/types';
import {
  buildOrderStepperSlots,
  KITCHEN_WORKFLOW_STEPS,
  ORDER_STATUS_PRESENTATION,
} from '@/modules/orders/status-presentation';

const createdAt = new Date('2026-01-15T12:00:00Z');

function historyEntry(
  status: OrderStatusHistoryView['status'],
  createdAtOverride = createdAt
): OrderStatusHistoryView {
  return {
    id: `${status}-${createdAtOverride.getTime()}`,
    orderId: 'order-1',
    status,
    changedById: 'u1',
    createdAt: createdAtOverride,
    updatedAt: createdAtOverride,
    changedBy: { id: 'u1', name: 'Bob Brown' },
  };
}

describe('KITCHEN_WORKFLOW_STEPS', () => {
  it('lists the kitchen workflow in order without cancelled', () => {
    expect(KITCHEN_WORKFLOW_STEPS).toEqual([
      ORDER_STATUS.PENDING,
      ORDER_STATUS.PREPARING,
      ORDER_STATUS.READY,
      ORDER_STATUS.COMPLETED,
    ]);
    expect(KITCHEN_WORKFLOW_STEPS).not.toContain(ORDER_STATUS.CANCELLED);
  });
});

describe('buildOrderStepperSlots', () => {
  it.each([
    ['pending', 0],
    ['preparing', 1],
    ['ready', 2],
    ['completed', 3],
  ] as const)('marks %s as current at column %s with four slots', (status, currentIndex) => {
    const slots = buildOrderStepperSlots(status, []);

    expect(slots).toHaveLength(4);
    slots.forEach((slot, index) => {
      expect(slot.column).toBe(index + 1);
      expect(slot.status).toBe(KITCHEN_WORKFLOW_STEPS[index]);
      expect(slot.labelKey).toBe(ORDER_STATUS_PRESENTATION[KITCHEN_WORKFLOW_STEPS[index]].labelKey);
      if (index < currentIndex) expect(slot.state).toBe('done');
      if (index === currentIndex) expect(slot.state).toBe('current');
      if (index > currentIndex) expect(slot.state).toBe('upcoming');
    });
  });

  it('shows cancelled from preparing at column 2 and stops the track', () => {
    const cancelledAt = new Date('2026-01-15T12:30:00Z');
    const preparingAt = new Date('2026-01-15T12:10:00Z');
    const history = [
      historyEntry(ORDER_STATUS.CANCELLED, cancelledAt),
      historyEntry(ORDER_STATUS.PREPARING, preparingAt),
      historyEntry(ORDER_STATUS.PENDING, createdAt),
    ];

    const slots = buildOrderStepperSlots(ORDER_STATUS.CANCELLED, history);

    expect(slots).toEqual([
      expect.objectContaining({ column: 1, state: 'done', status: ORDER_STATUS.PENDING }),
      expect.objectContaining({
        column: 2,
        state: 'cancelled',
        status: ORDER_STATUS.CANCELLED,
        labelKey: 'status.cancelled',
      }),
    ]);
    expect(slots.some((slot) => slot.status === ORDER_STATUS.READY)).toBe(false);
    expect(slots.some((slot) => slot.status === ORDER_STATUS.COMPLETED)).toBe(false);
  });

  it('shows cancelled directly from pending at column 1', () => {
    const history = [
      historyEntry(ORDER_STATUS.PENDING, createdAt),
      historyEntry(ORDER_STATUS.CANCELLED, new Date('2026-01-15T12:05:00Z')),
    ];

    const slots = buildOrderStepperSlots(ORDER_STATUS.CANCELLED, history);

    expect(slots).toEqual([
      expect.objectContaining({
        column: 1,
        state: 'cancelled',
        status: ORDER_STATUS.CANCELLED,
        labelKey: 'status.cancelled',
      }),
    ]);
  });

  it('falls back to column 1 when cancelled history is missing or sparse', () => {
    const empty = buildOrderStepperSlots(ORDER_STATUS.CANCELLED, []);
    expect(empty).toHaveLength(1);
    expect(empty[0]).toMatchObject({ column: 1, state: 'cancelled' });

    const onlyCancelled = buildOrderStepperSlots(ORDER_STATUS.CANCELLED, [
      historyEntry(ORDER_STATUS.CANCELLED, createdAt),
    ]);
    expect(onlyCancelled).toHaveLength(1);
    expect(onlyCancelled[0]).toMatchObject({ column: 1, state: 'cancelled' });
  });

  it('uses the latest kitchen status before cancellation, not the first', () => {
    const history = [
      historyEntry(ORDER_STATUS.PENDING, new Date('2026-01-15T12:00:00Z')),
      historyEntry(ORDER_STATUS.PREPARING, new Date('2026-01-15T12:10:00Z')),
      historyEntry(ORDER_STATUS.READY, new Date('2026-01-15T12:20:00Z')),
      historyEntry(ORDER_STATUS.PREPARING, new Date('2026-01-15T12:25:00Z')),
      historyEntry(ORDER_STATUS.CANCELLED, new Date('2026-01-15T12:30:00Z')),
    ];

    const slots = buildOrderStepperSlots(ORDER_STATUS.CANCELLED, history);

    // Latest kitchen status before cancellation is the moved-back `preparing`.
    expect(slots.map((slot) => slot.state)).toEqual(['done', 'cancelled']);
    expect(slots[1]).toMatchObject({ column: 2, labelKey: 'status.cancelled' });
  });

  it('does not mutate the input history', () => {
    const history = [
      historyEntry(ORDER_STATUS.CANCELLED, new Date('2026-01-15T12:30:00Z')),
      historyEntry(ORDER_STATUS.PENDING, createdAt),
    ];
    const before = history.map((entry) => entry.id);

    buildOrderStepperSlots(ORDER_STATUS.CANCELLED, history);

    expect(history.map((entry) => entry.id)).toEqual(before);
  });
});
