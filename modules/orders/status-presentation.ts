import {
  ORDER_STATUS,
  type OrderStatus,
  type OrderStatusHistoryView,
} from '@/modules/orders/types';

export type OrderStatusTone = 'stone' | 'primary' | 'success' | 'destructive';

export type OrderStatusChartToken = OrderStatusTone | 'ink3';

export type OrderStatusBadgeVariant = 'stone' | 'default' | 'outline' | 'destructive' | 'success';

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
  readonly chartColor: `hsl(var(--${OrderStatusChartToken}))`;
  /** Locked chip treatment (tint/border) applied by `OrderStatusBadge`. */
  readonly chipClass: string;
  /** Leading status dot (hollow stone ring for completed). */
  readonly dotClass: string;
}

function defineOrderStatusPresentation(
  status: OrderStatus,
  tone: OrderStatusTone,
  {
    badgeVariant,
    chartColor = `hsl(var(--${tone}))`,
    chipClass,
    dotClass,
  }: Pick<OrderStatusPresentation, 'badgeVariant' | 'chipClass' | 'dotClass'> & {
    chartColor?: `hsl(var(--${OrderStatusChartToken}))`;
  }
): OrderStatusPresentation {
  return {
    status,
    labelKey: `status.${status}`,
    tone,
    badgeVariant,
    toneClass: `text-${tone}`,
    chartColor,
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

/** Literal dot+ring utilities per status tone, shared by the details stepper and activity rows. */
export const ORDER_STATUS_TONE_DOT_CLASS: Record<OrderStatusTone, string> = {
  stone: 'bg-stone ring-stone/15',
  primary: 'bg-primary ring-primary/15',
  success: 'bg-success ring-success/15',
  destructive: 'bg-destructive ring-destructive/15',
};

/** Filled tone utilities for progress-track segments and other non-dot status marks. */
export const ORDER_STATUS_TONE_FILL_CLASS: Record<OrderStatusTone, string> = {
  stone: 'bg-stone',
  primary: 'bg-primary',
  success: 'bg-success',
  destructive: 'bg-destructive',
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
  [ORDER_STATUS.PENDING]: defineOrderStatusPresentation(ORDER_STATUS.PENDING, 'stone', {
    badgeVariant: 'stone',
    chipClass: 'border-stone/40 bg-stone/15 text-foreground',
    dotClass: 'bg-stone',
  }),
  [ORDER_STATUS.PREPARING]: defineOrderStatusPresentation(ORDER_STATUS.PREPARING, 'primary', {
    badgeVariant: 'default',
    chartColor: 'hsl(var(--primary))',
    chipClass:
      'border-primary/40 bg-primary/10 text-foreground dark:border-primary/35 dark:bg-primary/15',
    dotClass: 'bg-primary',
  }),
  [ORDER_STATUS.READY]: defineOrderStatusPresentation(ORDER_STATUS.READY, 'success', {
    badgeVariant: 'success',
    chipClass:
      'border-success/40 bg-success/10 font-semibold text-foreground dark:border-success/35 dark:bg-success/15',
    dotClass: 'bg-success',
  }),
  [ORDER_STATUS.COMPLETED]: defineOrderStatusPresentation(ORDER_STATUS.COMPLETED, 'stone', {
    badgeVariant: 'outline',
    chartColor: 'hsl(var(--ink3))',
    chipClass: 'border-stone/40 bg-transparent text-stone',
    dotClass: 'border border-stone bg-transparent',
  }),
  [ORDER_STATUS.CANCELLED]: defineOrderStatusPresentation(ORDER_STATUS.CANCELLED, 'destructive', {
    badgeVariant: 'destructive',
    chipClass:
      'border-destructive/40 bg-destructive/10 text-destructive dark:border-destructive/35 dark:bg-destructive/15',
    dotClass: 'bg-destructive',
  }),
} satisfies Record<OrderStatus, OrderStatusPresentation>;
