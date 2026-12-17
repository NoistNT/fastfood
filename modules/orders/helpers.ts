import { ORDER_STATUS, type OrderStatus } from '@/modules/orders/types';

const statusTransitions: Record<OrderStatus, OrderStatus[]> = {
  [ORDER_STATUS.PENDING]: [ORDER_STATUS.PREPARING, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PREPARING]: [ORDER_STATUS.READY, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.READY]: [ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.COMPLETED]: [],
  [ORDER_STATUS.CANCELLED]: [],
};

export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  [ORDER_STATUS.PENDING]: ORDER_STATUS.PREPARING,
  [ORDER_STATUS.PREPARING]: ORDER_STATUS.READY,
  [ORDER_STATUS.READY]: ORDER_STATUS.COMPLETED,
};

export const canTransition = (currentStatus: OrderStatus, newStatus: OrderStatus) =>
  statusTransitions[currentStatus].includes(newStatus);

export const canCancel = (status: OrderStatus) => canTransition(status, ORDER_STATUS.CANCELLED);

export const isValidStatus = (status: string): status is OrderStatus => {
  return Object.values(ORDER_STATUS).includes(status as OrderStatus);
};

export const validateData = <T>(
  schema: {
    safeParse: (data: unknown) => {
      data?: T;
      error?: { issues: { message: string }[] };
      success: boolean;
    };
  },
  data: unknown
): T => {
  const { data: validatedData, error, success } = schema.safeParse(data);

  if (!success) throw new Error(error?.issues[0].message ?? 'Invalid data', { cause: error });

  return validatedData as T;
};
