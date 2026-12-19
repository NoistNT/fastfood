// Shared Drizzle relation shape for order views. Keeps actor, delivery, and
// payment history included everywhere an order is read.
export const orderWith = {
  orderItems: {
    columns: { quantity: true, unitPrice: true },
    with: { product: { columns: { id: true, name: true } } },
  },
  statusHistory: {
    columns: {
      status: true,
      createdAt: true,
      id: true,
      orderId: true,
      updatedAt: true,
      changedById: true,
    },
    with: { changedBy: { columns: { id: true, name: true } } },
  },
  paymentHistory: {
    columns: { id: true, orderId: true, paymentStatus: true, createdAt: true },
    with: { changedBy: { columns: { id: true, name: true } } },
  },
  takenBy: {
    columns: { id: true, name: true },
  },
  deliveredBy: {
    columns: { id: true, name: true },
  },
} as const;
