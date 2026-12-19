import type { CustomerRecord } from '@/modules/customers/types';

import { db } from '@/db/drizzle';
import { orderItem, orderPaymentHistory, orderStatusHistory, orders } from '@/db/schema';
import { normalizeMoney, orderTotal } from '@/lib/money';
import { normalizePhoneNumber } from '@/lib/phone';
import {
  createCustomer,
  findCustomerById,
  type CustomerInput,
} from '@/modules/customers/customers';
import { priceOrderItems } from '@/modules/orders/pricing';
import {
  ORDER_STATUS,
  ORDER_TYPE,
  type OrderSource,
  type OrderType,
  type PaymentMethod,
  type PaymentStatus,
} from '@/modules/orders/types';
import { requiresPhone } from '@/modules/orders/validation';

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
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  deliveryAddress?: string | null;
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
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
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

async function resolveCustomer(input: IntakeOrderInput): Promise<CustomerRecord> {
  const needsPhone = requiresPhone(input.source, input.orderType);

  if (input.customerId) {
    const customer = await findCustomerById(input.customerId);
    if (!customer) throw new CustomerNotFoundError();
    if (needsPhone && !customer.phoneNumber) throw new CustomerPhoneRequiredError();
    return customer;
  }

  if (!input.customer) {
    throw new CustomerNotFoundError();
  }

  if (needsPhone && !normalizePhoneNumber(input.customer.phoneNumber)) {
    throw new CustomerPhoneRequiredError();
  }

  return createCustomer(input.customer);
}

/**
 * Creates an order transcribed by operational staff (phone, text, walk-in):
 * resolves the selected customer or explicitly creates a new one, computes the
 * total server-side from catalog prices (never trusting the client), stamps the
 * immutable contact snapshot, and records the kitchen status history.
 */
export async function createIntakeOrder(input: IntakeOrderInput): Promise<IntakeOrderResult> {
  // Validate catalog items and money inputs before any customer write so
  // invalid input cannot leave an orphan inline customer behind.
  const { subtotal, items: pricedItems } = await priceOrderItems(input.items);
  const isDelivery = input.orderType === ORDER_TYPE.DELIVERY;
  const feeInput = input.deliveryFee?.trim();
  const deliveryFee = !isDelivery
    ? '0.00'
    : feeInput && feeInput.length > 0
      ? normalizeMoney(feeInput)
      : null;
  const total = orderTotal(subtotal, deliveryFee);
  const customer = await resolveCustomer(input);

  // neon-http has no interactive transactions; db.batch() is the atomic
  // unit — all statements succeed together or none do. The order id
  // is pre-generated so dependents can be built in the same batch.
  const orderId = crypto.randomUUID();

  await db.batch([
    db.insert(orders).values({
      id: orderId,
      customerId: customer.id,
      takenById: input.takenById,
      subtotal,
      deliveryFee,
      total,
      orderType: input.orderType,
      source: input.source,
      paymentMethod: input.paymentMethod,
      paymentStatus: input.paymentStatus,
      contactName: customer.name,
      contactPhone: customer.phoneNumber ?? '',
      deliveryAddress: isDelivery ? (input.deliveryAddress?.trim() ?? '') : '',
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
  ]);

  return {
    id: orderId,
    customerId: customer.id,
    subtotal,
    deliveryFee,
    total,
    status: ORDER_STATUS.PENDING,
    orderType: input.orderType,
    source: input.source,
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentStatus,
  };
}
