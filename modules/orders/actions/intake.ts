import { db } from '@/db/drizzle';
import { orderItem, orderStatusHistory, orders } from '@/db/schema';
import { findOrCreatePerson } from '@/modules/users/persons';
import { computeOrderTotal } from '@/modules/orders/pricing';
import {
  ORDER_STATUS,
  ORDER_TYPE,
  type OrderSource,
  type OrderType,
  type PaymentMethod,
  type PaymentStatus,
} from '@/modules/orders/types';

export interface IntakePersonInput {
  name: string;
  phoneNumber?: string | null;
}

export interface IntakeItemInput {
  productId: number;
  quantity: number;
}

export interface IntakeOrderInput {
  person: IntakePersonInput;
  items: IntakeItemInput[];
  orderType: OrderType;
  source: OrderSource;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  deliveryAddress?: string | null;
  notes?: string | null;
  /** Staff account transcribing the order; set server-side from the session. */
  takenById?: string | null;
}

export interface IntakeOrderResult {
  id: string;
  userId: string;
  total: string;
  status: typeof ORDER_STATUS.PENDING;
  orderType: OrderType;
  source: OrderSource;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
}

/**
 * Creates an order transcribed by operational staff (phone, text, walk-in):
 * resolves/creates the customer through the shared dedupe path, computes the
 * total server-side from catalog prices (never trusting the client), stamps
 * the immutable contact snapshot, and records the kitchen status history.
 */
export async function createIntakeOrder(input: IntakeOrderInput): Promise<IntakeOrderResult> {
  const person = await findOrCreatePerson(input.person);
  const total = await computeOrderTotal(input.items);

  const isDelivery = input.orderType === ORDER_TYPE.DELIVERY;
  // neon-http has no interactive transactions; db.batch() is the atomic
  // unit — all three statements succeed together or none do. The order id
  // is pre-generated so dependents can be built in the same batch.
  const orderId = crypto.randomUUID();

  await db.batch([
    db.insert(orders).values({
      id: orderId,
      userId: person.id,
      takenById: input.takenById ?? null,
      total,
      orderType: input.orderType,
      source: input.source,
      paymentMethod: input.paymentMethod,
      paymentStatus: input.paymentStatus,
      contactName: person.name,
      contactPhone: person.phoneNumber ?? '',
      deliveryAddress: isDelivery ? (input.deliveryAddress?.trim() ?? '') : '',
      notes: input.notes?.trim() ?? '',
    }),
    db.insert(orderStatusHistory).values({
      orderId,
      status: ORDER_STATUS.PENDING,
    }),
    db.insert(orderItem).values(
      input.items.map(({ productId, quantity }) => ({
        orderId,
        productId,
        quantity,
      }))
    ),
  ]);

  return {
    id: orderId,
    userId: person.id,
    total,
    status: ORDER_STATUS.PENDING,
    orderType: input.orderType,
    source: input.source,
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentStatus,
  };
}
