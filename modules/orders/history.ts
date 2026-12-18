import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  isNotNull,
  lt,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/drizzle';
import { orders, roles, userRoles, users } from '@/db/schema';
import { USER_ROLES } from '@/types/auth';
import { businessDayFromKey } from '@/lib/dates';
import { mapOrder } from '@/modules/orders/mappers';
import { orderWith } from '@/modules/orders/order-query';
import {
  ORDER_SOURCE,
  ORDER_STATUS,
  ORDER_TYPE,
  PAYMENT_STATUS,
  type DashboardOrderView,
  type OrderSource,
  type OrderStatus,
  type PaymentStatus,
} from '@/modules/orders/types';

export const ORDER_HISTORY_PAGE_SIZE = 20;

export interface OrderHistoryFilters {
  q: string;
  status?: OrderStatus;
  source?: OrderSource;
  paymentStatus?: PaymentStatus;
  driverId?: string;
  from?: string;
  to?: string;
  page: number;
}

export interface OrderHistoryDriverOption {
  id: string;
  name: string;
}

export interface DriverEarningsTotal {
  driverId: string;
  driverName: string;
  completedCount: number;
  totalEarned: string;
}

export interface OrderHistoryResult {
  orders: DashboardOrderView[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  drivers: OrderHistoryDriverOption[];
  driverTotals: DriverEarningsTotal[];
}

type RawHistoryParam = string | number | string[] | undefined;

function firstParam(value: RawHistoryParam): string | number | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function parsePageParam(value: RawHistoryParam): number {
  const raw = firstParam(value);
  if (typeof raw === 'number') {
    return Number.isInteger(raw) && raw > 1 ? raw : 1;
  }
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return 1;
  const parsed = Number.parseInt(raw, 10);
  return parsed > 1 ? parsed : 1;
}

/** Normalizes request filters into validated history filters (no partial numeric parsing). */
export function parseOrderHistoryParams(
  params: Record<string, RawHistoryParam>
): OrderHistoryFilters {
  const qRaw = firstParam(params.q);
  const q = (typeof qRaw === 'string' ? qRaw.trim() : '').slice(0, 120);
  const statusValue = firstParam(params.status);
  const sourceValue = firstParam(params.source);
  const paymentValue = firstParam(params.paymentStatus);
  const driverValue = firstParam(params.driverId);
  const fromValue = firstParam(params.from);
  const toValue = firstParam(params.to);

  const status = Object.values(ORDER_STATUS).includes(statusValue as OrderStatus)
    ? (statusValue as OrderStatus)
    : undefined;
  const source = Object.values(ORDER_SOURCE).includes(sourceValue as OrderSource)
    ? (sourceValue as OrderSource)
    : undefined;
  const paymentStatus = Object.values(PAYMENT_STATUS).includes(paymentValue as PaymentStatus)
    ? (paymentValue as PaymentStatus)
    : undefined;
  const driverId =
    typeof driverValue === 'string' && z.uuid().safeParse(driverValue).success
      ? driverValue
      : undefined;
  const from =
    typeof fromValue === 'string' && businessDayFromKey(fromValue) ? fromValue : undefined;
  const to = typeof toValue === 'string' && businessDayFromKey(toValue) ? toValue : undefined;

  return {
    q,
    status,
    source,
    paymentStatus,
    driverId,
    from,
    to,
    page: parsePageParam(params.page),
  };
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

function buildDateConditions(filters: Pick<OrderHistoryFilters, 'from' | 'to'>): SQL[] {
  const conditions: SQL[] = [];
  const fromWindow = filters.from ? businessDayFromKey(filters.from) : null;
  const toWindow = filters.to ? businessDayFromKey(filters.to) : null;
  if (fromWindow) conditions.push(gte(orders.createdAt, fromWindow.start));
  if (toWindow) conditions.push(lt(orders.createdAt, toWindow.end));
  return conditions;
}

function buildHistoryWhere(filters: OrderHistoryFilters): SQL | undefined {
  const conditions: SQL[] = [...buildDateConditions(filters)];
  if (filters.status) conditions.push(eq(orders.status, filters.status));
  if (filters.source) conditions.push(eq(orders.source, filters.source));
  if (filters.paymentStatus) conditions.push(eq(orders.paymentStatus, filters.paymentStatus));
  if (filters.driverId) conditions.push(eq(orders.deliveredById, filters.driverId));
  if (filters.q) {
    const pattern = `%${escapeLike(filters.q)}%`;
    conditions.push(
      or(
        ilike(orders.contactName, pattern),
        ilike(orders.contactPhone, pattern),
        ilike(orders.notes, pattern),
        sql`${orders.id}::text ilike ${pattern}`
      ) as SQL
    );
  }
  return conditions.length > 0 ? and(...conditions) : undefined;
}

/** Every delivery-role account (including deactivated) for historical filters. */
export async function listHistoryDrivers(): Promise<OrderHistoryDriverOption[]> {
  const rows = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .innerJoin(userRoles, eq(users.id, userRoles.userId))
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(roles.name, USER_ROLES.DELIVERY))
    .orderBy(asc(users.name));

  const drivers = new Map<string, OrderHistoryDriverOption>();
  for (const row of rows) drivers.set(row.id, row);
  return Array.from(drivers.values());
}

/**
 * Completed delivery fees per driver for the selected date range/driver.
 * Cancelled/unassigned/uncompleted orders never count toward payouts.
 */
export async function findDriverEarningsTotals(
  filters: Pick<OrderHistoryFilters, 'from' | 'to' | 'driverId'>
): Promise<DriverEarningsTotal[]> {
  const conditions: SQL[] = [
    eq(orders.orderType, ORDER_TYPE.DELIVERY),
    eq(orders.status, ORDER_STATUS.COMPLETED),
    isNotNull(orders.deliveredById),
    ...buildDateConditions(filters),
  ];
  if (filters.driverId) conditions.push(eq(orders.deliveredById, filters.driverId));

  const rows = await db
    .select({
      driverId: orders.deliveredById,
      driverName: users.name,
      completedCount: count(),
      totalEarned: sql<string>`coalesce(sum(${orders.deliveryFee}), 0)`,
    })
    .from(orders)
    .innerJoin(users, eq(orders.deliveredById, users.id))
    .where(and(...conditions))
    .groupBy(orders.deliveredById, users.name)
    .orderBy(asc(users.name));

  return rows
    .filter((row): row is typeof row & { driverId: string } => row.driverId !== null)
    .map((row) => {
      const amount = Number.parseFloat(row.totalEarned ?? '0');
      return {
        driverId: row.driverId,
        driverName: row.driverName,
        completedCount: Number(row.completedCount),
        totalEarned: (Number.isFinite(amount) ? amount : 0).toFixed(2),
      };
    });
}

/** Server-side paginated/filterable admin order history with actor timelines. */
export async function findOrderHistory(filters: OrderHistoryFilters): Promise<OrderHistoryResult> {
  const where = buildHistoryWhere(filters);
  const [totalRows, driverTotals, drivers] = await Promise.all([
    db.select({ value: count() }).from(orders).where(where),
    findDriverEarningsTotals(filters),
    listHistoryDrivers(),
  ]);

  const total = Number(totalRows[0]?.value ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / ORDER_HISTORY_PAGE_SIZE));
  const page = Math.min(filters.page, totalPages);
  const offset = (page - 1) * ORDER_HISTORY_PAGE_SIZE;

  const rows = await db.query.orders.findMany({
    where,
    with: orderWith,
    orderBy: [desc(orders.createdAt), desc(orders.id)],
    limit: ORDER_HISTORY_PAGE_SIZE,
    offset,
  });

  return {
    orders: rows.map(mapOrder),
    total,
    page,
    pageSize: ORDER_HISTORY_PAGE_SIZE,
    totalPages,
    drivers,
    driverTotals,
  };
}
