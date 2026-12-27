import {
  ORDER_STATUS,
  type OrderStatus,
  type OrderStatusHistoryView,
} from '@/modules/orders/types';

export type OrderStatusTone = 'pending' | 'info' | 'success' | 'completed' | 'destructive';

export type OrderStatusBadgeVariant = 'pending' | 'info' | 'success' | 'completed' | 'destructive';

/** Shared leading-dot base for order and payment status chips. */
export const STATUS_CHIP_DOT_CLASS = 'size-1.5 shrink-0 rounded-full';

export interface OrderStatusPresentation {
  readonly status: OrderStatus;
  /** Message key under `Features.dashboard.table.row`. */
  readonly labelKey: `status.${OrderStatus}`;
  /** Semantic color token shared by badges and chart fills. */
  readonly tone: OrderStatusTone;
  /** Badge variant backing the chip surface. */
  readonly badgeVariant: OrderStatusBadgeVariant;
  /** Foreground utility class for the status dot/ring. */
  readonly toneClass: `text-${OrderStatusTone}`;
  /** Serialized CSS color used by chart series and legend dots. */
  readonly chartColor: `hsl(var(--${OrderStatusTone}))`;
  /** Locked chip treatment (tint/border) applied by `OrderStatusBadge`. */
  readonly chipClass: string;
  /** Leading status dot (hollow ring for completed). */
  readonly dotClass: string;
}

function defineOrderStatusPresentation(
  status: OrderStatus,
  tone: OrderStatusTone,
  {
    badgeVariant,
    chipClass,
    dotClass,
  }: Pick<OrderStatusPresentation, 'badgeVariant' | 'chipClass' | 'dotClass'>
): OrderStatusPresentation {
  return {
    status,
    labelKey: `status.${status}`,
    tone,
    badgeVariant,
    toneClass: `text-${tone}`,
    chartColor: `hsl(var(--${tone}))`,
    chipClass,
    dotClass,
  };
}

/** Kitchen workflow order shared by status sorting and presentation. */
export const ORDER_STATUS_WORKFLOW = [
  ORDER_STATUS.PENDING,
  ORDER_STATUS.PREPARING,
  ORDER_STATUS.READY,
  ORDER_STATUS.COMPLETED,
  ORDER_STATUS.CANCELLED,
] as const satisfies readonly OrderStatus[];

/** Filled tone utilities for progress-track nodes and activity dots. */
export const ORDER_STATUS_TONE_FILL_CLASS: Record<OrderStatusTone, string> = {
  pending: 'bg-pending',
  info: 'bg-info',
  success: 'bg-success',
  completed: 'bg-completed',
  destructive: 'bg-destructive',
};

/** Translucent tone halos for the current progress-track node. */
export const ORDER_STATUS_TONE_HALO_CLASS: Record<OrderStatusTone, string> = {
  pending: 'bg-pending/20',
  info: 'bg-info/20',
  success: 'bg-success/20',
  completed: 'bg-completed/20',
  destructive: 'bg-destructive/20',
};

/** Four kitchen workflow steps shown on the order-details stepper; `cancelled` replaces the stopping slot. */
export const KITCHEN_WORKFLOW_STEPS = [
  ORDER_STATUS.PENDING,
  ORDER_STATUS.PREPARING,
  ORDER_STATUS.READY,
  ORDER_STATUS.COMPLETED,
] as const;

export type OrderStepperSlotState = 'done' | 'current' | 'upcoming' | 'cancelled';

export interface OrderStepperSlot {
  column: 1 | 2 | 3 | 4;
  state: OrderStepperSlotState;
  status: OrderStatus;
  /** Message key under `Features.dashboard.table.row`. */
  labelKey: `status.${OrderStatus}`;
}

/** Visible stepper slots for an order; cancelled orders stop at the cancelled slot with no trailing steps. */
export function buildOrderStepperSlots(
  status: OrderStatus,
  statusHistory: readonly OrderStatusHistoryView[] = []
): OrderStepperSlot[] {
  if (status !== ORDER_STATUS.CANCELLED) {
    const currentIndex = KITCHEN_WORKFLOW_STEPS.indexOf(status);
    return KITCHEN_WORKFLOW_STEPS.map((step, index) => ({
      column: (index + 1) as OrderStepperSlot['column'],
      state: index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'upcoming',
      status: step,
      labelKey: ORDER_STATUS_PRESENTATION[step].labelKey,
    }));
  }

  const sorted = [...statusHistory].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  let cancelledIndex = sorted.findLastIndex((entry) => entry.status === ORDER_STATUS.CANCELLED);
  if (cancelledIndex < 0) cancelledIndex = sorted.length;
  let originIndex = 0;
  for (let index = cancelledIndex - 1; index >= 0; index -= 1) {
    const candidate = sorted[index]?.status;
    if (
      candidate !== undefined &&
      (KITCHEN_WORKFLOW_STEPS as readonly OrderStatus[]).includes(candidate)
    ) {
      originIndex = KITCHEN_WORKFLOW_STEPS.indexOf(
        candidate as (typeof KITCHEN_WORKFLOW_STEPS)[number]
      );
      break;
    }
  }

  const slots: OrderStepperSlot[] = KITCHEN_WORKFLOW_STEPS.slice(0, originIndex).map(
    (step, index) => ({
      column: (index + 1) as OrderStepperSlot['column'],
      state: 'done',
      status: step,
      labelKey: ORDER_STATUS_PRESENTATION[step].labelKey,
    })
  );
  slots.push({
    column: (originIndex + 1) as OrderStepperSlot['column'],
    state: 'cancelled',
    status: ORDER_STATUS.CANCELLED,
    labelKey: ORDER_STATUS_PRESENTATION[ORDER_STATUS.CANCELLED].labelKey,
  });
  return slots;
}

/** Single source of truth for order status labels, tones, badges, and chart fills. */
export const ORDER_STATUS_PRESENTATION = {
  [ORDER_STATUS.PENDING]: defineOrderStatusPresentation(ORDER_STATUS.PENDING, 'pending', {
    badgeVariant: 'pending',
    chipClass: 'text-foreground',
    dotClass: 'bg-pending',
  }),
  [ORDER_STATUS.PREPARING]: defineOrderStatusPresentation(ORDER_STATUS.PREPARING, 'info', {
    badgeVariant: 'info',
    chipClass: 'text-foreground',
    dotClass: 'bg-info',
  }),
  [ORDER_STATUS.READY]: defineOrderStatusPresentation(ORDER_STATUS.READY, 'success', {
    badgeVariant: 'success',
    chipClass: 'font-semibold text-foreground',
    dotClass: 'bg-success',
  }),
  [ORDER_STATUS.COMPLETED]: defineOrderStatusPresentation(ORDER_STATUS.COMPLETED, 'completed', {
    badgeVariant: 'completed',
    chipClass: 'bg-transparent text-completed',
    dotClass: 'border border-completed bg-transparent',
  }),
  [ORDER_STATUS.CANCELLED]: defineOrderStatusPresentation(ORDER_STATUS.CANCELLED, 'destructive', {
    badgeVariant: 'destructive',
    chipClass: 'text-destructive',
    dotClass: 'bg-destructive',
  }),
} satisfies Record<OrderStatus, OrderStatusPresentation>;
