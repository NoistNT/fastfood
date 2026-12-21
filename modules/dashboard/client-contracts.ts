import type { CustomerAddress, CustomerRecord } from '@/modules/customers/types';
import type {
  DashboardChartsPayload,
  RevenuePoint,
  StatusDatum,
} from '@/modules/dashboard/chart-types';
import type { DashboardSummary } from '@/modules/dashboard/summary-queries';
import type { IntakeOrderResult } from '@/modules/orders/writes';
import type {
  DriverEarningsTotal,
  OrderHistoryDriverOption,
  OrderHistoryResult,
} from '@/modules/orders/history';
import type {
  OrderActor,
  OrderPaymentHistoryView,
  OrderProductView,
  OrderSource,
  OrderStatus,
  OrderStatusHistoryView,
  OrderType,
  PaymentMethod,
  PaymentStatus,
} from '@/modules/orders/types';
import type { ProductCatalogItem } from '@/modules/products/types';
import type { Role, UserWithRoles } from '@/types/auth';

import { isRecord } from '@/lib/type-guards';
import { REPORT_PERIODS, type ReportPeriod } from '@/modules/dashboard/reports-period';
import {
  ORDER_SOURCE,
  ORDER_STATUS,
  ORDER_TYPE,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
} from '@/modules/orders/types';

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

function isNullableDateLike(value: unknown): value is string | Date | null {
  return value === null || isDateLike(value);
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

function isNamedRecord(value: unknown): value is { id: string; name: string } {
  return isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string';
}

export function parseJsonObject(data: unknown): Record<string, unknown> {
  if (!isRecord(data)) invalidContract('object');
  return data;
}

export function parseStaffMutationResult(data: unknown): { staff: Record<string, unknown> } {
  if (!isRecord(data) || !isRecord(data.staff)) invalidContract('staff mutation');
  return { staff: data.staff };
}

export interface StaffResetLinkResult {
  url: string;
  emailSent: boolean;
}

export function parseStaffResetLinkResult(data: unknown): StaffResetLinkResult {
  if (!isRecord(data) || typeof data.url !== 'string' || typeof data.emailSent !== 'boolean') {
    invalidContract('staff reset link');
  }
  return { url: data.url, emailSent: data.emailSent };
}

function isRole(value: unknown): value is Role {
  return (
    isRecord(value) &&
    isFiniteNumber(value.id) &&
    typeof value.name === 'string' &&
    isStringOrNull(value.description)
  );
}

function isUserWithRoles(value: unknown): value is UserWithRoles {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    isStringOrNull(value.email) &&
    !('passwordHash' in value) &&
    isNullableDateLike(value.lastLoginAt) &&
    isNullableDateLike(value.deletedAt) &&
    isDateLike(value.createdAt) &&
    isDateLike(value.updatedAt) &&
    isArrayOf(value.roles, isRole)
  );
}

export interface SessionPayload {
  user: UserWithRoles | null;
}

export function parseSessionPayload(data: unknown): SessionPayload {
  if (!isRecord(data) || !('user' in data)) invalidContract('session');
  const { user } = data;
  if (user !== null && !isUserWithRoles(user)) invalidContract('session');
  return { user };
}

export interface StaffCreateResult {
  staff: { name: string };
  setupUrl: string | null;
  emailSent: boolean;
}

export function parseStaffCreateResult(data: unknown): StaffCreateResult {
  if (!isRecord(data) || !isRecord(data.staff)) invalidContract('staff create');
  const { staff, setupUrl, emailSent } = data;
  if (
    typeof staff.name !== 'string' ||
    !isStringOrNull(setupUrl) ||
    typeof emailSent !== 'boolean'
  ) {
    invalidContract('staff create');
  }
  return { staff: { name: staff.name }, setupUrl, emailSent };
}

function isCustomerAddress(value: unknown): value is CustomerAddress {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.address === 'string' &&
    typeof value.directions === 'string' &&
    typeof value.isDefault === 'boolean'
  );
}

export function isCustomerRecord(value: unknown): value is CustomerRecord {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    isStringOrNull(value.phoneNumber) &&
    Array.isArray(value.addresses) &&
    value.addresses.every(isCustomerAddress) &&
    value.addresses.filter((address) => address.isDefault).length <= 1
  );
}

export function parseCustomerSearchResult(data: unknown): CustomerRecord[] {
  if (!isRecord(data) || !Array.isArray(data.customers)) {
    invalidContract('customer search');
  }
  if (!data.customers.every(isCustomerRecord)) {
    invalidContract('customer search');
  }
  return data.customers;
}

export function parseDuplicateCustomer(details: unknown): CustomerRecord | undefined {
  if (!isRecord(details) || !isCustomerRecord(details.customer)) return undefined;
  return details.customer;
}

export type CustomerMergeField = 'phoneNumber' | 'addresses';

export interface CustomerMergePreview {
  winner: { id: string; name: string };
  loser: { id: string; name: string };
  ordersMoving: number;
  fieldsFilling: CustomerMergeField[];
}

const CUSTOMER_MERGE_FIELDS = [
  'phoneNumber',
  'addresses',
] as const satisfies readonly CustomerMergeField[];

export function parseCustomerMergePreview(data: unknown): CustomerMergePreview {
  if (
    !isRecord(data) ||
    !isNamedRecord(data.winner) ||
    !isNamedRecord(data.loser) ||
    !isFiniteNumber(data.ordersMoving) ||
    !Array.isArray(data.fieldsFilling) ||
    !data.fieldsFilling.every((field) => isOneOf(field, CUSTOMER_MERGE_FIELDS))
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

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_KEY_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

function isDateKeyOrNull(value: unknown): value is string | null {
  return value === null || isDateKey(value);
}

function isForecastWindow(value: unknown): boolean {
  return (
    isRecord(value) &&
    isDateKey(value.previousStart) &&
    isDateKey(value.previousEnd) &&
    isDateKey(value.currentStart) &&
    isDateKey(value.currentEnd) &&
    isDateKey(value.nextStart) &&
    isDateKey(value.nextEnd)
  );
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
    isForecastWindow(forecast.window) &&
    isFiniteNumber(summary.totalRevenue) &&
    isFiniteNumber(summary.orderCount) &&
    isNumberOrNull(summary.previousRevenue) &&
    isNumberOrNull(summary.revenueChange) &&
    isDateKeyOrNull(summary.rangeStart) &&
    isDateKey(summary.rangeEnd) &&
    isDateKeyOrNull(summary.dataAvailableFrom)
  );
}

export function parseDashboardChartsPayload(data: unknown): DashboardChartsPayload {
  if (!isDashboardChartsPayload(data)) invalidContract('dashboard charts');
  return data;
}

function parseDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseDashboardSummary(data: unknown): DashboardSummary {
  if (!isRecord(data)) invalidContract('dashboard summary');
  const {
    ordersToday,
    pending,
    preparing,
    ready,
    completedToday,
    cancelledToday,
    activeQueueTotal,
    activeQueue,
    needsAttention,
    recentOrders,
  } = data;
  if (
    !isFiniteNumber(ordersToday) ||
    !isFiniteNumber(pending) ||
    !isFiniteNumber(preparing) ||
    !isFiniteNumber(ready) ||
    !isFiniteNumber(completedToday) ||
    !isFiniteNumber(cancelledToday) ||
    !isFiniteNumber(activeQueueTotal)
  ) {
    invalidContract('dashboard summary');
  }
  if (!isRecord(needsAttention)) invalidContract('dashboard summary');
  if (
    !isFiniteNumber(needsAttention.missingFee) ||
    !isFiniteNumber(needsAttention.unassignedDriver) ||
    !isFiniteNumber(needsAttention.lowStock)
  ) {
    invalidContract('dashboard summary');
  }
  if (!Array.isArray(activeQueue)) invalidContract('dashboard summary');
  const parsedActiveQueue = activeQueue.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      !isOrderStatus(item.status) ||
      typeof item.contactName !== 'string'
    ) {
      invalidContract('dashboard summary');
    }
    const createdAt = parseDate(item.createdAt);
    if (!createdAt) invalidContract('dashboard summary');
    return {
      id: item.id,
      status: item.status,
      contactName: item.contactName,
      createdAt,
    };
  });
  if (!Array.isArray(recentOrders)) invalidContract('dashboard summary');
  const parsedRecentOrders = recentOrders.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      typeof item.status !== 'string' ||
      typeof item.contactName !== 'string' ||
      !isFiniteNumber(item.total) ||
      !isOrderType(item.orderType)
    ) {
      invalidContract('dashboard summary');
    }
    const createdAt = parseDate(item.createdAt);
    if (!createdAt) invalidContract('dashboard summary');
    return {
      id: item.id,
      status: item.status,
      contactName: item.contactName,
      orderType: item.orderType,
      total: item.total,
      createdAt,
    };
  });
  return {
    ordersToday,
    pending,
    preparing,
    ready,
    completedToday,
    cancelledToday,
    activeQueueTotal,
    activeQueue: parsedActiveQueue,
    needsAttention: {
      missingFee: needsAttention.missingFee,
      unassignedDriver: needsAttention.unassignedDriver,
      lowStock: needsAttention.lowStock,
    },
    recentOrders: parsedRecentOrders,
  };
}

function isNullableOrderActor(value: unknown): value is OrderActor | null {
  return value === null || isNamedRecord(value);
}

function isStatusHistoryView(value: unknown): value is OrderStatusHistoryView {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.orderId === 'string' &&
    isOrderStatus(value.status) &&
    typeof value.changedById === 'string' &&
    isDateLike(value.createdAt) &&
    isDateLike(value.updatedAt) &&
    (value.changedBy === null || isNamedRecord(value.changedBy))
  );
}

function isOrderStatus(value: unknown): value is OrderStatus {
  return isOneOf(value, Object.values(ORDER_STATUS));
}

function isOrderType(value: unknown): value is OrderType {
  return isOneOf(value, Object.values(ORDER_TYPE));
}

function isOrderSource(value: unknown): value is OrderSource {
  return isOneOf(value, Object.values(ORDER_SOURCE));
}

function isPaymentMethod(value: unknown): value is PaymentMethod {
  return isOneOf(value, Object.values(PAYMENT_METHOD));
}

function isPaymentStatus(value: unknown): value is PaymentStatus {
  return isOneOf(value, Object.values(PAYMENT_STATUS));
}

function isPaymentHistoryView(value: unknown): value is OrderPaymentHistoryView {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.orderId === 'string' &&
    isPaymentStatus(value.paymentStatus) &&
    isDateLike(value.createdAt) &&
    (value.changedBy === null || isNamedRecord(value.changedBy))
  );
}

function isOrderItemView(value: unknown): value is OrderProductView {
  return (
    isRecord(value) &&
    isFiniteNumber(value.id) &&
    typeof value.name === 'string' &&
    isFiniteNumber(value.quantity) &&
    typeof value.subtotal === 'string'
  );
}

function isDashboardOrderView(value: unknown): value is OrderHistoryResult['orders'][number] {
  if (!isRecord(value) || !isRecord(value.order) || !isArrayOf(value.items, isOrderItemView)) {
    return false;
  }
  const { order } = value;
  return (
    typeof order.id === 'string' &&
    isOrderStatus(order.status) &&
    typeof order.customerId === 'string' &&
    typeof order.subtotal === 'string' &&
    isStringOrNull(order.deliveryFee) &&
    typeof order.total === 'string' &&
    isOrderType(order.orderType) &&
    isOrderSource(order.source) &&
    (order.paymentMethod === null || isPaymentMethod(order.paymentMethod)) &&
    isPaymentStatus(order.paymentStatus) &&
    typeof order.contactName === 'string' &&
    typeof order.contactPhone === 'string' &&
    typeof order.deliveryAddress === 'string' &&
    typeof order.deliveryDirections === 'string' &&
    typeof order.deliveryNotes === 'string' &&
    typeof order.notes === 'string' &&
    isDateLike(order.createdAt) &&
    isDateLike(order.updatedAt) &&
    isNullableOrderActor(order.takenBy) &&
    isNullableOrderActor(order.deliveredBy) &&
    isArrayOf(order.statusHistory, isStatusHistoryView) &&
    isArrayOf(order.paymentHistory, isPaymentHistoryView)
  );
}

function isDriverOption(value: unknown): value is OrderHistoryDriverOption {
  return isNamedRecord(value);
}

function isDriverEarningsTotal(value: unknown): value is DriverEarningsTotal {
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

function isProductCatalogItem(value: unknown): value is ProductCatalogItem {
  return (
    isRecord(value) &&
    isFiniteNumber(value.id) &&
    typeof value.name === 'string' &&
    isStringOrNull(value.description) &&
    typeof value.price === 'string' &&
    typeof value.available === 'boolean' &&
    Array.isArray(value.ingredients) &&
    value.ingredients.every((ingredient) => typeof ingredient === 'string') &&
    Array.isArray(value.ingredientIds) &&
    value.ingredientIds.every((id) => isFiniteNumber(id) && Number.isInteger(id))
  );
}

export function parseProductsList(data: unknown): ProductCatalogItem[] {
  if (!Array.isArray(data) || !data.every(isProductCatalogItem)) {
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
    !isOrderType(data.orderType) ||
    !isOrderSource(data.source) ||
    !(data.paymentMethod === null || isPaymentMethod(data.paymentMethod)) ||
    !isPaymentStatus(data.paymentStatus)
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
