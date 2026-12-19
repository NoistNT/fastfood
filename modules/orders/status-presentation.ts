import { ORDER_STATUS, type OrderStatus } from '@/modules/orders/types';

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

/** Single source of truth for order status labels, tones, badges, and chart fills. */
export const ORDER_STATUS_PRESENTATION = {
  [ORDER_STATUS.PENDING]: defineOrderStatusPresentation(ORDER_STATUS.PENDING, 'warning'),
  [ORDER_STATUS.PREPARING]: defineOrderStatusPresentation(ORDER_STATUS.PREPARING, 'info'),
  [ORDER_STATUS.READY]: defineOrderStatusPresentation(ORDER_STATUS.READY, 'primary'),
  [ORDER_STATUS.COMPLETED]: defineOrderStatusPresentation(ORDER_STATUS.COMPLETED, 'success'),
  [ORDER_STATUS.CANCELLED]: defineOrderStatusPresentation(ORDER_STATUS.CANCELLED, 'destructive'),
} satisfies Record<OrderStatus, OrderStatusPresentation>;
