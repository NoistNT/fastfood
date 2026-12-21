import type { CustomerRecord } from '@/modules/customers/types';

import { and, eq, ne, notInArray, sql, type SQL } from 'drizzle-orm';
import { revalidateTag } from 'next/cache';

import { db } from '@/db/drizzle';
import {
  customerAddresses,
  customers,
  orderItem,
  orderPaymentHistory,
  orderStatusHistory,
  orders,
  roles,
  userRoles,
  users,
} from '@/db/schema';
import { isWriteConflictAbort } from '@/lib/db-errors';
import { deductInventoryForOrder } from '@/lib/inventory-management';
import { errorMeta, logError } from '@/lib/log-error';
import { InvalidMoneyError, isValidDeliveryFee, normalizeMoney, orderTotal } from '@/lib/money';
import { USER_ROLES } from '@/types/auth';
import { findExactSavedAddress } from '@/modules/customers/addresses';
import {
  duplicatePhoneErrorFromWrite,
  findCustomerForWrite,
  prepareNewCustomer,
  type CustomerInput,
  type CustomerWriteState,
  type NewCustomerPrepared,
} from '@/modules/customers/customers';
import {
  CUSTOMER_WRITE_MAX_ATTEMPTS,
  guardedAddressInsertSql,
  guardedRevisionUpdateSql,
} from '@/modules/customers/write-guards';
import {
  TERMINAL_ORDER_STATUSES,
  canTransition,
  isPaymentMethodMissingForStatus,
  isTerminalStatus,
  normalizePaymentMethodForStatus,
} from '@/modules/orders/helpers';
import {
  getSavedAddressSelectionError,
  hasPhoneNumber,
  hasStoredCustomerPhone,
  isDeliveryOrder,
  requiresPhone,
} from '@/modules/orders/intake-contract';
import { priceOrderItems } from '@/modules/orders/pricing';
import { isActiveDeliveryDriver } from '@/modules/orders/queries';
import {
  DELIVERY_DRIVER_REQUIRED_NEXT_STATUSES,
  DELIVERY_FEE_REQUIRED_NEXT_STATUSES,
  deliveryDriverRequiredForStatus,
  deliveryFeeRequiredForStatus,
} from '@/modules/orders/requirements';
import { deliveryFeePresentSql, orderStatusListSql } from '@/modules/orders/requirements-sql';
import {
  ORDER_STATUS,
  ORDER_TYPE,
  type OrderSource,
  type OrderStatus,
  type OrderType,
  type PaymentMethod,
  type PaymentStatus,
} from '@/modules/orders/types';

export type OrderWriteFailure =
  | 'orderNotFound'
  | 'invalidTransition'
  | 'deliveryFeeRequired'
  | 'deliveryDriverRequired'
  | 'deliveryDriverInvalid'
  | 'assignmentNotDelivery'
  | 'assignmentLocked'
  | 'notAssignedToDriver'
  | 'unauthorized'
  | 'invalidDeliveryFee'
  | 'deliveryFeeLocked'
  | 'paymentMethodRequired'
  | 'writeFailed';

export type OrderWriteResult = { ok: true } | { ok: false; reason: OrderWriteFailure };

export type DeliveryFeeWriteResult =
  | { ok: true; deliveryFee: string | null; total: string }
  | { ok: false; reason: OrderWriteFailure };

export interface IntakePersonInput extends CustomerInput {
  name: string;
}

export interface IntakeItemInput {
  productId: number;
  quantity: number;
}

export interface IntakeOrderInput {
  /** Existing selected customer, or inline `customer` details for a new one. */
  customerId?: string | null;
  customer?: IntakePersonInput | null;
  items: IntakeItemInput[];
  orderType: OrderType;
  source: OrderSource;
  paymentMethod: PaymentMethod | null;
  paymentStatus: PaymentStatus;
  savedAddressId?: string | null;
  saveAddress?: boolean;
  deliveryAddress?: string | null;
  deliveryDirections?: string | null;
  deliveryNotes?: string | null;
  deliveryFee?: string | null;
  notes?: string | null;
  /** Staff account transcribing the order; set server-side from the session. */
  takenById: string;
}

export interface IntakeOrderResult {
  id: string;
  customerId: string;
  subtotal: string;
  deliveryFee: string | null;
  total: string;
  status: typeof ORDER_STATUS.PENDING;
  orderType: OrderType;
  source: OrderSource;
  paymentMethod: PaymentMethod | null;
  paymentStatus: PaymentStatus;
}

export class PaymentMethodRequiredError extends Error {
  constructor() {
    super('A payment method is required when marking an order paid');
    this.name = 'PaymentMethodRequiredError';
  }
}

export class CustomerPhoneRequiredError extends Error {
  constructor() {
    super('A phone number is required for phone/text orders and deliveries');
    this.name = 'CustomerPhoneRequiredError';
  }
}

export class CustomerNotFoundError extends Error {
  constructor() {
    super('Customer not found');
    this.name = 'CustomerNotFoundError';
  }
}

export class SavedAddressNotFoundError extends Error {
  constructor() {
    super('Saved address not found for the selected customer');
    this.name = 'SavedAddressNotFoundError';
  }
}

/**
 * Immediate expiration of the tagged orders board. `expire: 0` expires
 * server data immediately and (inside Server Actions) triggers the same
 * client refresh/invalidation as `updateTag`, while remaining callable from
 * route handlers too.
 */
function expireOrdersBoard(): void {
  revalidateTag('orders', { expire: 0 });
}

/** Write-time liveness predicate: active (not deactivated) delivery-role account. */
function activeDeliveryDriverExists(driverId: SQL): SQL {
  return sql`EXISTS (
    SELECT 1
    FROM ${users}
    INNER JOIN ${userRoles} ON ${userRoles.userId} = ${users.id}
    INNER JOIN ${roles} ON ${roles.id} = ${userRoles.roleId}
    WHERE ${users.id} = ${driverId}
      AND ${users.deletedAt} IS NULL
      AND ${roles.name} = ${USER_ROLES.DELIVERY}
  )`;
}

async function resolveCustomer(input: IntakeOrderInput): Promise<{
  customer: CustomerRecord;
  newCustomer: NewCustomerPrepared | null;
  writeState: CustomerWriteState | null;
}> {
  const needsPhone = requiresPhone(input.source, input.orderType);

  if (input.customerId) {
    const writeState = await findCustomerForWrite(input.customerId);
    if (!writeState) throw new CustomerNotFoundError();
    const customer = writeState.customer;
    if (needsPhone && !hasStoredCustomerPhone(customer.phoneNumber)) {
      throw new CustomerPhoneRequiredError();
    }
    return { customer, newCustomer: null, writeState };
  }

  if (!input.customer) {
    throw new CustomerNotFoundError();
  }

  if (needsPhone && !hasPhoneNumber(input.customer.phoneNumber)) {
    throw new CustomerPhoneRequiredError();
  }

  const prepared = await prepareNewCustomer(input.customer);
  return { customer: prepared.customer, newCustomer: prepared, writeState: null };
}

/**
 * Creates an order transcribed by operational staff (phone, text, walk-in):
 * resolves the selected customer or explicitly creates a new one, computes the
 * total server-side from catalog prices (never trusting the client), stamps the
 * immutable contact snapshot, and records the kitchen status history. Expires
 * the orders board tag and applies post-intake stock deduction best-effort.
 */
export async function createIntakeOrder(input: IntakeOrderInput): Promise<IntakeOrderResult> {
  // Validate catalog items and money inputs before any customer write so
  // invalid input cannot leave an orphan inline customer behind.
  const { subtotal, items: pricedItems } = await priceOrderItems(input.items);
  const isDelivery = isDeliveryOrder(input.orderType);
  const feeInput = input.deliveryFee?.trim();
  const deliveryFee = !isDelivery
    ? '0.00'
    : feeInput && feeInput.length > 0
      ? normalizeMoney(feeInput)
      : null;
  const total = orderTotal(subtotal, deliveryFee);
  const paymentMethod = normalizePaymentMethodForStatus(input.paymentStatus, input.paymentMethod);
  if (isPaymentMethodMissingForStatus(input.paymentStatus, paymentMethod)) {
    throw new PaymentMethodRequiredError();
  }
  if (
    getSavedAddressSelectionError(input.orderType, input.savedAddressId, input.customerId) !== null
  ) {
    throw new SavedAddressNotFoundError();
  }

  const enteredDeliveryAddress = isDelivery ? (input.deliveryAddress?.trim() ?? '') : '';
  const enteredDeliveryDirections = isDelivery ? (input.deliveryDirections?.trim() ?? '') : '';
  const shouldSaveEnteredAddress =
    isDelivery &&
    Boolean(input.saveAddress) &&
    !input.savedAddressId &&
    enteredDeliveryAddress.length > 0;

  // For first-time delivery customers the delivery destination path is the
  // single address source; only save it to customer_addresses when requested.
  const customerInput =
    isDelivery && input.customer
      ? {
          ...input.customer,
          ...(shouldSaveEnteredAddress || input.customer.addresses !== undefined
            ? {
                addresses: shouldSaveEnteredAddress
                  ? [{ address: enteredDeliveryAddress, directions: enteredDeliveryDirections }]
                  : [],
              }
            : {}),
        }
      : input.customer;

  const deliveryNotes = isDelivery ? (input.deliveryNotes?.trim() ?? '') : '';
  // neon-http has no interactive transactions; db.batch() is the atomic
  // unit — all statements succeed together or none do. The order id
  // is pre-generated so dependents can be built in the same batch.
  const orderId = crypto.randomUUID();

  let savedForCustomer: CustomerRecord | null = null;
  for (let attempt = 0; attempt < CUSTOMER_WRITE_MAX_ATTEMPTS; attempt += 1) {
    const { customer, newCustomer, writeState } = await resolveCustomer({
      ...input,
      customer: customerInput,
    });

    let deliveryAddress = '';
    let deliveryDirections = '';
    if (isDelivery) {
      if (input.savedAddressId) {
        const savedAddress = customer.addresses.find(
          (address) => address.id === input.savedAddressId
        );
        if (!savedAddress) throw new SavedAddressNotFoundError();
        deliveryAddress = savedAddress.address;
        deliveryDirections = savedAddress.directions;
      } else {
        deliveryAddress = enteredDeliveryAddress;
        deliveryDirections = enteredDeliveryDirections;
      }
    }
    const savingExistingCustomerAddress =
      !newCustomer &&
      shouldSaveEnteredAddress &&
      findExactSavedAddress(customer.addresses, enteredDeliveryAddress) === undefined;
    let existingAddressDirections = enteredDeliveryDirections;
    let clearPendingDirections = false;
    if (
      savingExistingCustomerAddress &&
      customer.addresses.length === 0 &&
      writeState?.pendingDirections
    ) {
      clearPendingDirections = true;
      const cleanedPending = writeState.pendingDirections.trim();
      if (existingAddressDirections.length === 0 && cleanedPending.length > 0) {
        existingAddressDirections = cleanedPending;
        if (deliveryDirections.length === 0) deliveryDirections = cleanedPending;
      }
    }

    const existingCustomerSavedAddresses = savingExistingCustomerAddress
      ? (() => {
          const expectedRevision = writeState?.revision ?? 0;
          const nextRevision = expectedRevision + 1;
          const setFragments: SQL[] = [
            sql`updated_at = now()`,
            sql`addresses_revision = addresses_revision + 1`,
          ];
          if (clearPendingDirections) setFragments.push(sql`pending_directions = NULL`);
          return [
            db.execute(guardedRevisionUpdateSql(customer.id, expectedRevision, setFragments)),
            db.execute(
              guardedAddressInsertSql(
                customer.id,
                [
                  {
                    id: crypto.randomUUID(),
                    address: enteredDeliveryAddress,
                    directions: existingAddressDirections,
                    isDefault: customer.addresses.length === 0,
                  },
                ],
                nextRevision,
                { onConflictDoNothing: true }
              )
            ),
          ];
        })()
      : [];

    const orderStatements = [
      db.insert(orders).values({
        id: orderId,
        customerId: customer.id,
        takenById: input.takenById,
        subtotal,
        deliveryFee,
        total,
        orderType: input.orderType,
        source: input.source,
        paymentMethod,
        paymentStatus: input.paymentStatus,
        contactName: customer.name,
        contactPhone: customer.phoneNumber ?? '',
        deliveryAddress,
        deliveryDirections,
        deliveryNotes,
        notes: input.notes?.trim() ?? '',
      }),
      db.insert(orderStatusHistory).values({
        orderId,
        status: ORDER_STATUS.PENDING,
        changedById: input.takenById,
      }),
      db.insert(orderPaymentHistory).values({
        orderId,
        paymentStatus: input.paymentStatus,
        changedById: input.takenById,
      }),
      db.insert(orderItem).values(
        pricedItems.map(({ productId, quantity, unitPrice }) => ({
          orderId,
          productId,
          quantity,
          unitPrice,
        }))
      ),
    ] as const;

    const statements = [
      ...(newCustomer ? [db.insert(customers).values(newCustomer.customerValues)] : []),
      ...(newCustomer && newCustomer.addressValues.length > 0
        ? [db.insert(customerAddresses).values(newCustomer.addressValues)]
        : []),
      ...existingCustomerSavedAddresses,
      ...orderStatements,
    ];

    try {
      await db.batch(statements as never);
      savedForCustomer = customer;
      break;
    } catch (error) {
      const duplicate = await duplicatePhoneErrorFromWrite(
        error,
        newCustomer?.customer.phoneNumber
      );
      if (duplicate) throw duplicate;
      if (isWriteConflictAbort(error) && attempt < CUSTOMER_WRITE_MAX_ATTEMPTS - 1) {
        continue;
      }
      throw error;
    }
  }
  if (!savedForCustomer) throw new Error('Order intake customer write conflicted; please retry');

  // The orders board reads from the tagged `unstable_cache`; expire it
  // immediately so a newly taken order shows up when staff navigate back.
  expireOrdersBoard();

  try {
    const { shortfalls } = await deductInventoryForOrder(orderId);
    if (shortfalls.length > 0) {
      logError('orders', 'Order transcribed with insufficient inventory', {
        orderId,
        shortfallCount: shortfalls.length,
      });
    }
  } catch (error) {
    logError(
      'orders',
      'Inventory deduction failed for transcribed order',
      errorMeta(error, { orderId })
    );
  }

  return {
    id: orderId,
    customerId: savedForCustomer.id,
    subtotal,
    deliveryFee,
    total,
    status: ORDER_STATUS.PENDING,
    orderType: input.orderType,
    source: input.source,
    paymentMethod,
    paymentStatus: input.paymentStatus,
  };
}

export async function changeOrderStatus(input: {
  orderId: string;
  newStatus: OrderStatus;
  actorId: string;
}): Promise<OrderWriteResult> {
  const { orderId, newStatus, actorId } = input;

  let order: Awaited<ReturnType<typeof db.query.orders.findFirst>>;
  try {
    order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  } catch (_error) {
    return { ok: false, reason: 'writeFailed' };
  }
  if (!order) return { ok: false, reason: 'orderNotFound' };
  if (!canTransition(order.status, newStatus)) {
    return { ok: false, reason: 'invalidTransition' };
  }
  if (isDeliveryOrder(order.orderType)) {
    if (order.deliveryFee === null && deliveryFeeRequiredForStatus(newStatus)) {
      return { ok: false, reason: 'deliveryFeeRequired' };
    }
    if (deliveryDriverRequiredForStatus(newStatus)) {
      if (!order.deliveredById) return { ok: false, reason: 'deliveryDriverRequired' };
      if (!(await isActiveDeliveryDriver(order.deliveredById))) {
        return { ok: false, reason: 'deliveryDriverInvalid' };
      }
    }
  }

  try {
    // Single data-modifying CTE: the conditional UPDATE re-guards status,
    // fee, and driver at write time and feeds the history INSERT (neon-http
    // has no interactive transactions).
    const result = await db.execute(sql`
      WITH updated AS (
        UPDATE ${orders}
        SET status = CAST(${newStatus} AS order_status), updated_at = now()
        WHERE ${orders.id} = ${orderId}
          AND ${orders.status} = CAST(${order.status} AS order_status)
          AND (
            CAST(${newStatus} AS order_status) NOT IN (${orderStatusListSql(DELIVERY_FEE_REQUIRED_NEXT_STATUSES)})
            OR ${orders.orderType} <> CAST(${ORDER_TYPE.DELIVERY} AS order_type)
            OR ${orders.deliveryFee} IS NOT NULL
          )
          AND (
            CAST(${newStatus} AS order_status) NOT IN (${orderStatusListSql(DELIVERY_DRIVER_REQUIRED_NEXT_STATUSES)})
            OR ${orders.orderType} <> CAST(${ORDER_TYPE.DELIVERY} AS order_type)
            OR (
              ${orders.deliveredById} IS NOT NULL
              AND ${activeDeliveryDriverExists(sql`${orders.deliveredById}`)}
            )
          )
        RETURNING id
      )
      INSERT INTO ${orderStatusHistory} (order_id, status, changed_by_id)
      SELECT id, CAST(${newStatus} AS order_status), ${actorId} FROM updated
      RETURNING order_id
    `);
    if (result.rows.length === 0) return { ok: false, reason: 'invalidTransition' };
  } catch (_error) {
    return { ok: false, reason: 'writeFailed' };
  }

  expireOrdersBoard();
  return { ok: true };
}

export async function assignOrderDeliveryDriver(input: {
  orderId: string;
  driverId: string | null;
}): Promise<OrderWriteResult> {
  const { orderId, driverId } = input;

  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!order) return { ok: false, reason: 'orderNotFound' };
  if (!isDeliveryOrder(order.orderType)) {
    return { ok: false, reason: 'assignmentNotDelivery' };
  }
  if (isTerminalStatus(order.status)) {
    return { ok: false, reason: 'assignmentLocked' };
  }

  if (driverId && !(await isActiveDeliveryDriver(driverId))) {
    return { ok: false, reason: 'deliveryDriverInvalid' };
  }

  let updatedIds: unknown[];
  try {
    // Re-guard terminal state and active-driver liveness inside the write so a
    // concurrent completion/deactivation cannot slip between check and update.
    const result = await db.execute(sql`
      UPDATE ${orders}
      SET delivered_by_id = ${driverId}, updated_at = now()
      WHERE ${orders.id} = ${orderId}
        AND ${orders.orderType} = CAST(${ORDER_TYPE.DELIVERY} AS order_type)
        AND ${orders.status} NOT IN (${orderStatusListSql(TERMINAL_ORDER_STATUSES)})
        AND (
          ${driverId}::uuid IS NULL
          OR ${activeDeliveryDriverExists(sql`${driverId}`)}
        )
      RETURNING id
    `);
    updatedIds = result.rows;
  } catch (_error) {
    return { ok: false, reason: 'writeFailed' };
  }
  if (updatedIds.length === 0) return { ok: false, reason: 'assignmentLocked' };

  expireOrdersBoard();
  return { ok: true };
}

export async function completeDelivery(input: {
  orderId: string;
  driverId: string;
}): Promise<OrderWriteResult> {
  const { orderId, driverId } = input;

  if (!(await isActiveDeliveryDriver(driverId))) {
    return { ok: false, reason: 'unauthorized' };
  }

  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!order) return { ok: false, reason: 'orderNotFound' };
  if (order.deliveredById !== driverId) {
    return { ok: false, reason: 'notAssignedToDriver' };
  }
  if (!isDeliveryOrder(order.orderType)) {
    return { ok: false, reason: 'assignmentNotDelivery' };
  }
  if (order.deliveryFee === null && deliveryFeeRequiredForStatus(ORDER_STATUS.COMPLETED)) {
    return { ok: false, reason: 'deliveryFeeRequired' };
  }
  if (!canTransition(order.status, ORDER_STATUS.COMPLETED)) {
    return { ok: false, reason: 'invalidTransition' };
  }

  try {
    const result = await db.execute(sql`
      WITH updated AS (
        UPDATE ${orders}
        SET status = CAST(${ORDER_STATUS.COMPLETED} AS order_status), updated_at = now()
        WHERE ${orders.id} = ${orderId}
          AND ${orders.deliveredById} = ${driverId}
          AND ${orders.orderType} = CAST(${ORDER_TYPE.DELIVERY} AS order_type)
          AND ${orders.status} = CAST(${ORDER_STATUS.READY} AS order_status)
          AND ${deliveryFeePresentSql()}
          AND ${activeDeliveryDriverExists(sql`${driverId}`)}
        RETURNING id
      )
      INSERT INTO ${orderStatusHistory} (order_id, status, changed_by_id)
      SELECT id, CAST(${ORDER_STATUS.COMPLETED} AS order_status), ${driverId} FROM updated
      RETURNING order_id
    `);
    if (result.rows.length === 0) return { ok: false, reason: 'invalidTransition' };
  } catch (_error) {
    return { ok: false, reason: 'writeFailed' };
  }

  expireOrdersBoard();
  return { ok: true };
}

export async function changePaymentStatus(input: {
  orderId: string;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod | null;
  actorId: string;
}): Promise<OrderWriteResult> {
  const { orderId, paymentStatus, paymentMethod: requestedMethod, actorId } = input;
  const paymentMethod = normalizePaymentMethodForStatus(paymentStatus, requestedMethod);
  if (isPaymentMethodMissingForStatus(paymentStatus, paymentMethod)) {
    return { ok: false, reason: 'paymentMethodRequired' };
  }

  try {
    const result = await db.execute(sql`
      WITH updated AS (
        UPDATE ${orders}
        SET payment_status = CAST(${paymentStatus} AS payment_status),
            payment_method = CAST(${paymentMethod} AS payment_method),
            updated_at = now()
        WHERE ${orders.id} = ${orderId}
        RETURNING id
      )
      INSERT INTO ${orderPaymentHistory} (order_id, payment_status, changed_by_id)
      SELECT id, CAST(${paymentStatus} AS payment_status), ${actorId} FROM updated
      RETURNING order_id
    `);
    if (result.rows.length === 0) return { ok: false, reason: 'orderNotFound' };
  } catch (_error) {
    return { ok: false, reason: 'writeFailed' };
  }

  expireOrdersBoard();
  return { ok: true };
}

export async function changeDeliveryFee(input: {
  orderId: string;
  deliveryFee: string | null;
}): Promise<DeliveryFeeWriteResult> {
  const { orderId, deliveryFee } = input;

  let order: Awaited<ReturnType<typeof db.query.orders.findFirst>>;
  try {
    order = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  } catch (_error) {
    return { ok: false, reason: 'writeFailed' };
  }
  if (!order) return { ok: false, reason: 'orderNotFound' };
  if (!isDeliveryOrder(order.orderType)) {
    return { ok: false, reason: 'invalidDeliveryFee' };
  }
  if (isTerminalStatus(order.status)) {
    return { ok: false, reason: 'deliveryFeeLocked' };
  }

  const trimmed = deliveryFee?.trim() ?? '';
  if (trimmed && !isValidDeliveryFee(trimmed)) {
    return { ok: false, reason: 'invalidDeliveryFee' };
  }
  const fee = trimmed ? normalizeMoney(trimmed) : null;
  if (fee === null && order.status === ORDER_STATUS.READY) {
    return { ok: false, reason: 'deliveryFeeRequired' };
  }
  let total: string;
  try {
    total = orderTotal(order.subtotal, fee);
  } catch (error) {
    if (error instanceof InvalidMoneyError) {
      return { ok: false, reason: 'invalidDeliveryFee' };
    }
    throw error;
  }

  let updatedIds: unknown[];
  try {
    const updated = await db
      .update(orders)
      .set({ deliveryFee: fee, total, updatedAt: new Date() })
      .where(
        and(
          eq(orders.id, orderId),
          eq(orders.orderType, ORDER_TYPE.DELIVERY),
          notInArray(orders.status, [...TERMINAL_ORDER_STATUSES]),
          fee === null ? ne(orders.status, ORDER_STATUS.READY) : undefined
        )
      )
      .returning({ id: orders.id });
    updatedIds = updated;
  } catch (_error) {
    return { ok: false, reason: 'writeFailed' };
  }
  if (updatedIds.length === 0) return { ok: false, reason: 'deliveryFeeLocked' };

  expireOrdersBoard();
  return { ok: true, deliveryFee: fee, total };
}
