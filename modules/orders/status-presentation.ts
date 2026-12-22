import {
  ORDER_STATUS,
  type OrderStatus,
  type OrderStatusHistoryView,
} from '@/modules/orders/types';

export type OrderStatusTone = 'warning' | 'info' | 'primary' | 'success' | 'destructive';

export type OrderStatusBadgeVariant = 'warning' | 'info' | 'default' | 'success' | 'destructive';

export interface OrderStatusPresentation {
  readonly status: OrderStatus;
  /** Message key under `Features.dashboard.table.row`. */
  readonly labelKey: `status.${OrderStatus}`;
  /** Semantic color token shared by badges and chart fills. */
  readonly tone: OrderStatusTone;
  /** Badge variant matching the tone (`primary` maps to the default badge). */
  readonly badgeVariant: OrderStatusBadgeVariant;
  /** Foreground utility class rendered by the badge tone. */
  readonly toneClass: `text-${OrderStatusTone}`;
  /** Serialized CSS color used by chart series and legend dots. */
  readonly chartColor: `hsl(var(--${OrderStatusTone}))`;
}

const BADGE_VARIANT_BY_TONE: Record<OrderStatusTone, OrderStatusBadgeVariant> = {
  warning: 'warning',
  info: 'info',
  primary: 'default',
  success: 'success',
  destructive: 'destructive',
};

function defineOrderStatusPresentation(
  status: OrderStatus,
  tone: OrderStatusTone
): OrderStatusPresentation {
  return {
    status,
    labelKey: `status.${status}`,
    tone,
    badgeVariant: BADGE_VARIANT_BY_TONE[tone],
    toneClass: `text-${tone}`,
    chartColor: `hsl(var(--${tone}))`,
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
  warning: 'bg-warning ring-warning/15',
  info: 'bg-info ring-info/15',
  primary: 'bg-primary ring-primary/15',
  success: 'bg-success ring-success/15',
  destructive: 'bg-destructive ring-destructive/15',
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
  [ORDER_STATUS.PENDING]: defineOrderStatusPresentation(ORDER_STATUS.PENDING, 'warning'),
  [ORDER_STATUS.PREPARING]: defineOrderStatusPresentation(ORDER_STATUS.PREPARING, 'info'),
  [ORDER_STATUS.READY]: defineOrderStatusPresentation(ORDER_STATUS.READY, 'primary'),
  [ORDER_STATUS.COMPLETED]: defineOrderStatusPresentation(ORDER_STATUS.COMPLETED, 'success'),
  [ORDER_STATUS.CANCELLED]: defineOrderStatusPresentation(ORDER_STATUS.CANCELLED, 'destructive'),
} satisfies Record<OrderStatus, OrderStatusPresentation>;
