import type { DirectoryCustomer } from '@/modules/customers/types';
import type {
  DashboardChartsPayload,
  RevenuePoint,
  StatusDatum,
} from '@/modules/dashboard/chart-types';
import type { IntakeOrderResult } from '@/modules/orders/actions/intake';
import type { OrderHistoryResult } from '@/modules/orders/history';
import type { ProductWithIngredients } from '@/modules/products/types';
import type {
  DashboardOrderView,
  OrderActor,
  OrderPaymentHistoryView,
  OrderStatus,
  OrderStatusHistoryView,
  OrderType,
  OrderSource,
  PaymentMethod,
  PaymentStatus,
} from '@/modules/orders/types';

import {
  ORDER_SOURCE,
  ORDER_STATUS,
  ORDER_TYPE,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
} from '@/modules/orders/types';
import { REPORT_PERIODS, type ReportPeriod } from '@/modules/dashboard/reports-period';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNumberOrNull(value: unknown): value is number | null {
  return value === null || isFiniteNumber(value);
}

function isStringOrNull(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isDateLike(value: unknown): value is string | Date {
  return value instanceof Date || typeof value === 'string';
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && allowed.some((item) => item === value);
}

function isArrayOf<T>(value: unknown, guard: (item: unknown) => item is T): value is T[] {
  return Array.isArray(value) && value.every(guard);
}

function invalidContract(contract: string): never {
  throw new Error(`Invalid ${contract} response`);
}

export function isDirectoryCustomer(value: unknown): value is DirectoryCustomer {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    isStringOrNull(value.phoneNumber) &&
    isStringOrNull(value.address) &&
    isStringOrNull(value.notes)
  );
}

export function parseCustomerSearchResult(data: unknown): DirectoryCustomer[] {
  if (!isRecord(data) || !Array.isArray(data.customers)) {
    invalidContract('customer search');
  }
  if (!data.customers.every(isDirectoryCustomer)) {
    invalidContract('customer search');
  }
  return data.customers;
}

export function parseDuplicateCustomer(details: unknown): DirectoryCustomer | undefined {
  if (!isRecord(details) || !isDirectoryCustomer(details.customer)) return undefined;
  return details.customer;
}

export interface CustomerMergePreview {
  winner: { id: string; name: string };
  loser: { id: string; name: string };
  ordersMoving: number;
  fieldsFilling: string[];
}

function isMergeParty(value: unknown): value is { id: string; name: string } {
  return isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string';
}

export function parseCustomerMergePreview(data: unknown): CustomerMergePreview {
  if (
    !isRecord(data) ||
    !isMergeParty(data.winner) ||
    !isMergeParty(data.loser) ||
    !isFiniteNumber(data.ordersMoving) ||
    !Array.isArray(data.fieldsFilling) ||
    !data.fieldsFilling.every((field) => typeof field === 'string')
  ) {
    invalidContract('customer merge preview');
  }
  return {
    winner: { id: data.winner.id, name: data.winner.name },
    loser: { id: data.loser.id, name: data.loser.name },
    ordersMoving: data.ordersMoving,
    fieldsFilling: data.fieldsFilling,
  };
}

function isRevenuePoint(value: unknown): value is RevenuePoint {
  return (
    isRecord(value) &&
    typeof value.date === 'string' &&
    isFiniteNumber(value.revenue) &&
    isFiniteNumber(value.orders)
  );
}

function isStatusDatum(value: unknown): value is StatusDatum {
  return isRecord(value) && typeof value.status === 'string' && isFiniteNumber(value.count);
}

function isReportPeriod(value: unknown): value is ReportPeriod {
  return isOneOf(value, REPORT_PERIODS);
}

function isTrend(value: unknown): value is 'up' | 'down' | 'stable' | null {
  return value === null || value === 'up' || value === 'down' || value === 'stable';
}

export function isDashboardChartsPayload(value: unknown): value is DashboardChartsPayload {
  if (!isRecord(value)) return false;
  if (
    !isArrayOf(value.revenueData, isRevenuePoint) ||
    !isArrayOf(value.statusData, isStatusDatum) ||
    !isReportPeriod(value.period) ||
    !isRecord(value.forecast) ||
    !isRecord(value.summary)
  ) {
    return false;
  }
  const { forecast, summary } = value;
  return (
    isFiniteNumber(forecast.currentRevenue) &&
    isFiniteNumber(forecast.previousRevenue) &&
    isNumberOrNull(forecast.growthRate) &&
    isNumberOrNull(forecast.projectedRevenue) &&
    isTrend(forecast.trend) &&
    isFiniteNumber(summary.totalRevenue) &&
    isFiniteNumber(summary.orderCount) &&
    isNumberOrNull(summary.previousRevenue) &&
    isNumberOrNull(summary.revenueChange)
  );
}

export function parseDashboardChartsPayload(data: unknown): DashboardChartsPayload {
  if (!isDashboardChartsPayload(data)) invalidContract('dashboard charts');
  return data;
}

function isOrderActor(value: unknown): value is OrderActor {
  return isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string';
}

function isNullableOrderActor(value: unknown): value is OrderActor | null {
  return value === null || isOrderActor(value);
}

function isStatusHistoryView(value: unknown): value is OrderStatusHistoryView {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.orderId === 'string' &&
    isOneOf<OrderStatus>(value.status, Object.values(ORDER_STATUS)) &&
    typeof value.changedById === 'string' &&
    isDateLike(value.createdAt) &&
    isDateLike(value.updatedAt) &&
    (value.changedBy === null || isOrderActor(value.changedBy))
  );
}

function isPaymentHistoryView(value: unknown): value is OrderPaymentHistoryView {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.orderId === 'string' &&
    isOneOf<PaymentStatus>(value.paymentStatus, Object.values(PAYMENT_STATUS)) &&
    isDateLike(value.createdAt) &&
    (value.changedBy === null || isOrderActor(value.changedBy))
  );
}

function isOrderItemView(
  value: unknown
): value is { id: number; name: string; quantity: number; subtotal: string } {
  return (
    isRecord(value) &&
    isFiniteNumber(value.id) &&
    typeof value.name === 'string' &&
    isFiniteNumber(value.quantity) &&
    typeof value.subtotal === 'string'
  );
}

function isDashboardOrderView(value: unknown): value is DashboardOrderView {
  if (!isRecord(value) || !isRecord(value.order) || !isArrayOf(value.items, isOrderItemView)) {
    return false;
  }
  const { order } = value;
  return (
    typeof order.id === 'string' &&
    isOneOf<OrderStatus>(order.status, Object.values(ORDER_STATUS)) &&
    typeof order.customerId === 'string' &&
    typeof order.subtotal === 'string' &&
    isStringOrNull(order.deliveryFee) &&
    typeof order.total === 'string' &&
    isOneOf<OrderType>(order.orderType, Object.values(ORDER_TYPE)) &&
    isOneOf<OrderSource>(order.source, Object.values(ORDER_SOURCE)) &&
    isOneOf<PaymentMethod>(order.paymentMethod, Object.values(PAYMENT_METHOD)) &&
    isOneOf<PaymentStatus>(order.paymentStatus, Object.values(PAYMENT_STATUS)) &&
    typeof order.contactName === 'string' &&
    typeof order.contactPhone === 'string' &&
    typeof order.deliveryAddress === 'string' &&
    typeof order.notes === 'string' &&
    isDateLike(order.createdAt) &&
    isDateLike(order.updatedAt) &&
    isNullableOrderActor(order.takenBy) &&
    isNullableOrderActor(order.deliveredBy) &&
    isArrayOf(order.statusHistory, isStatusHistoryView) &&
    isArrayOf(order.paymentHistory, isPaymentHistoryView)
  );
}

function isDriverOption(value: unknown): value is { id: string; name: string } {
  return isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string';
}

function isDriverEarningsTotal(value: unknown): value is {
  driverId: string;
  driverName: string;
  completedCount: number;
  totalEarned: string;
} {
  return (
    isRecord(value) &&
    typeof value.driverId === 'string' &&
    typeof value.driverName === 'string' &&
    isFiniteNumber(value.completedCount) &&
    typeof value.totalEarned === 'string'
  );
}

export function isOrderHistoryResult(value: unknown): value is OrderHistoryResult {
  return (
    isRecord(value) &&
    isArrayOf(value.orders, isDashboardOrderView) &&
    isFiniteNumber(value.total) &&
    isFiniteNumber(value.page) &&
    isFiniteNumber(value.pageSize) &&
    isFiniteNumber(value.totalPages) &&
    isArrayOf(value.drivers, isDriverOption) &&
    isArrayOf(value.driverTotals, isDriverEarningsTotal)
  );
}

export function parseOrderHistoryResult(data: unknown): OrderHistoryResult {
  if (!isOrderHistoryResult(data)) invalidContract('order history');
  return data;
}

function isProductWithIngredients(value: unknown): value is ProductWithIngredients {
  return (
    isRecord(value) &&
    isFiniteNumber(value.id) &&
    typeof value.name === 'string' &&
    isStringOrNull(value.description) &&
    typeof value.price === 'string' &&
    typeof value.available === 'boolean' &&
    isDateLike(value.createdAt) &&
    isDateLike(value.updatedAt) &&
    Array.isArray(value.ingredients) &&
    value.ingredients.every((ingredient) => typeof ingredient === 'string') &&
    Array.isArray(value.ingredientIds) &&
    value.ingredientIds.every(isFiniteNumber)
  );
}

export function parseProductsList(data: unknown): ProductWithIngredients[] {
  if (!Array.isArray(data) || !data.every(isProductWithIngredients)) {
    invalidContract('products list');
  }
  return data;
}

export function parseIntakeOrderResult(data: unknown): IntakeOrderResult {
  if (
    !isRecord(data) ||
    typeof data.id !== 'string' ||
    typeof data.customerId !== 'string' ||
    typeof data.subtotal !== 'string' ||
    !isStringOrNull(data.deliveryFee) ||
    typeof data.total !== 'string' ||
    data.status !== ORDER_STATUS.PENDING ||
    !isOneOf<OrderType>(data.orderType, Object.values(ORDER_TYPE)) ||
    !isOneOf<OrderSource>(data.source, Object.values(ORDER_SOURCE)) ||
    !isOneOf<PaymentMethod>(data.paymentMethod, Object.values(PAYMENT_METHOD)) ||
    !isOneOf<PaymentStatus>(data.paymentStatus, Object.values(PAYMENT_STATUS))
  ) {
    invalidContract('intake order');
  }
  return {
    id: data.id,
    customerId: data.customerId,
    subtotal: data.subtotal,
    deliveryFee: data.deliveryFee,
    total: data.total,
    status: ORDER_STATUS.PENDING,
    orderType: data.orderType,
    source: data.source,
    paymentMethod: data.paymentMethod,
    paymentStatus: data.paymentStatus,
  };
}
