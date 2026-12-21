import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import {
  ORDER_SOURCE,
  ORDER_STATUS,
  ORDER_TYPE,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
} from '@/modules/orders/types';

export const orderStatusEnum = pgEnum('order_status', [
  ORDER_STATUS.PENDING,
  ORDER_STATUS.PREPARING,
  ORDER_STATUS.READY,
  ORDER_STATUS.COMPLETED,
  ORDER_STATUS.CANCELLED,
]);

export const orderTypeEnum = pgEnum('order_type', [ORDER_TYPE.PICKUP, ORDER_TYPE.DELIVERY]);

export const orderSourceEnum = pgEnum('order_source', [
  ORDER_SOURCE.PHONE,
  ORDER_SOURCE.TEXT,
  ORDER_SOURCE.WALK_IN,
  ORDER_SOURCE.OTHER,
]);

export const paymentMethodEnum = pgEnum('payment_method', [
  PAYMENT_METHOD.CASH,
  PAYMENT_METHOD.TRANSFER,
]);

export const paymentStatusEnum = pgEnum('payment_status', [
  PAYMENT_STATUS.UNPAID,
  PAYMENT_STATUS.PAID,
]);

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    email: text('email').unique(),
    // Nullable: staff added through the Staff page receive a setup link and
    // cannot sign in until they set a password.
    passwordHash: text('password_hash'),
    lastLoginAt: timestamp('last_login_at'),
    // Deactivated staff keep their row so historical orders and audit trails
    // stay intact; reactivation clears this timestamp.
    deletedAt: timestamp('deleted_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [index('email_idx').on(table.email)]
);

export const usersRelations = relations(users, ({ many }) => ({
  ordersTaken: many(orders, { relationName: 'orderTakenBy' }),
  ordersDelivered: many(orders, { relationName: 'orderDeliveredBy' }),
  statusHistoryChanges: many(orderStatusHistory, { relationName: 'orderStatusChangedBy' }),
  paymentHistoryChanges: many(orderPaymentHistory, { relationName: 'orderPaymentChangedBy' }),
  userRoles: many(userRoles),
}));

export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description'),
});

export const rolesRelations = relations(roles, ({ many }) => ({
  userRoles: many(userRoles),
}));

export const userRoles = pgTable(
  'user_roles',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleId: integer('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
  },
  (table) => [unique('user_roles_user_id_role_id_unique').on(table.userId, table.roleId)]
);

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  role: one(roles, {
    fields: [userRoles.roleId],
    references: [roles.id],
  }),
  user: one(users, {
    fields: [userRoles.userId],
    references: [users.id],
  }),
}));

export const customers = pgTable(
  'customers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    // Normalized digits-only phone; optional on the contact, required for
    // phone/text and delivery orders. Unique among live customers.
    phoneNumber: text('phone_number'),
    // Legacy customer notes kept until the first saved address consumes them as directions.
    pendingDirections: text('pending_directions'),
    deletedAt: timestamp('deleted_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('customers_phone_number_unique_idx')
      .on(table.phoneNumber)
      .where(sql`${table.phoneNumber} is not null and ${table.deletedAt} is null`),
    index('customers_name_idx').on(table.name),
  ]
);

export const customersRelations = relations(customers, ({ many }) => ({
  orders: many(orders),
  addresses: many(customerAddresses),
}));

export const customerAddresses = pgTable(
  'customer_addresses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    address: text('address').notNull(),
    directions: text('directions').notNull().default(''),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('customer_addresses_customer_id_idx').on(table.customerId),
    uniqueIndex('customer_addresses_one_default_idx')
      .on(table.customerId)
      .where(sql`${table.isDefault}`),
  ]
);

export const customerAddressesRelations = relations(customerAddresses, ({ one }) => ({
  customer: one(customers, {
    fields: [customerAddresses.customerId],
    references: [customers.id],
  }),
}));

export const productIngredients = pgTable(
  'product_ingredients',
  {
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    ingredientId: integer('ingredient_id')
      .notNull()
      .references(() => ingredients.id, { onDelete: 'cascade' }),
  },
  (table) => [
    index('product_ingredients_product_id_ingredient_id_index').on(
      table.productId,
      table.ingredientId
    ),
  ]
);

export const productIngredientsRelations = relations(productIngredients, ({ one }) => ({
  product: one(products, {
    fields: [productIngredients.productId],
    references: [products.id],
  }),
  ingredient: one(ingredients, {
    fields: [productIngredients.ingredientId],
    references: [ingredients.id],
  }),
}));

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  price: numeric('price', { precision: 10, scale: 2 }).notNull(),
  available: boolean('available').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const productRelations = relations(products, ({ many }) => ({
  orders: many(orders),
  orderItems: many(orderItem),
  ingredients: many(productIngredients),
}));

export const ingredients = pgTable(
  'ingredients',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    unit: text('unit').notNull(),
    price: numeric('price', { precision: 10, scale: 2 }).notNull(),
    isAvailable: boolean('is_available').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  // Case-insensitive uniqueness: matchers lowercase everywhere, so the
  // database must reject what the application pre-check would miss on a
  // race — otherwise the isUniqueViolation handler below is dead code.
  (table) => [uniqueIndex('ingredients_name_unique_idx').on(sql`lower(${table.name})`)]
);

export const ingredientRelations = relations(ingredients, ({ many, one }) => ({
  productIngredients: many(productIngredients),
  inventory: one(inventory, {
    fields: [ingredients.id],
    references: [inventory.ingredientId],
  }),
}));

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    // Staff account that transcribed the order (server-set from the session).
    takenById: uuid('taken_by_id').references(() => users.id, { onDelete: 'set null' }),
    // Active delivery-role account assigned to deliver this order.
    deliveredById: uuid('delivered_by_id').references(() => users.id, { onDelete: 'restrict' }),
    subtotal: numeric('subtotal', { precision: 10, scale: 2 }).notNull(),
    // NULL on delivery orders means the fee has not been detailed yet.
    deliveryFee: numeric('delivery_fee', { precision: 10, scale: 2 }),
    total: numeric('total', { precision: 10, scale: 2 }).notNull(),
    status: orderStatusEnum('status').notNull().default(ORDER_STATUS.PENDING),
    orderType: orderTypeEnum('order_type').notNull().default(ORDER_TYPE.PICKUP),
    source: orderSourceEnum('source').notNull().default(ORDER_SOURCE.PHONE),
    // Payment method is known only after payment is recorded; unpaid orders keep it NULL.
    paymentMethod: paymentMethodEnum('payment_method'),
    paymentStatus: paymentStatusEnum('payment_status').notNull().default(PAYMENT_STATUS.UNPAID),
    // Immutable contact snapshot — the person's details may change later,
    // but an order must preserve who it belonged to when placed.
    contactName: text('contact_name').notNull().default(''),
    contactPhone: text('contact_phone').notNull().default(''),
    deliveryAddress: text('delivery_address').notNull().default(''),
    // Snapshot of the chosen destination's address directions. Order-specific
    // delivery instructions live in deliveryNotes; kitchen notes stay in notes.
    deliveryDirections: text('delivery_directions').notNull().default(''),
    deliveryNotes: text('delivery_notes').notNull().default(''),
    notes: text('notes').notNull().default(''),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('customer_id_idx').on(table.customerId),
    index('taken_by_id_idx').on(table.takenById),
    index('delivered_by_id_idx').on(table.deliveredById),
    index('created_at_idx').on(table.createdAt),
  ]
);

export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
  takenBy: one(users, {
    fields: [orders.takenById],
    references: [users.id],
    relationName: 'orderTakenBy',
  }),
  deliveredBy: one(users, {
    fields: [orders.deliveredById],
    references: [users.id],
    relationName: 'orderDeliveredBy',
  }),
  orderItems: many(orderItem),
  statusHistory: many(orderStatusHistory),
  paymentHistory: many(orderPaymentHistory),
}));

export const orderItem = pgTable('order_item', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id')
    .notNull()
    .references(() => orders.id, { onDelete: 'cascade' }),
  productId: integer('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  // Price snapshot at intake — later edits to products.price never rewrite
  // historical line items or orders.subtotal.
  unitPrice: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
  quantity: integer('quantity').notNull(),
});

export const orderItemsRelations = relations(orderItem, ({ one }) => ({
  order: one(orders, {
    fields: [orderItem.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItem.productId],
    references: [products.id],
  }),
}));

export const orderStatusHistory = pgTable('order_status_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id')
    .notNull()
    .references(() => orders.id, { onDelete: 'cascade' }),
  status: orderStatusEnum('status').notNull(),
  changedById: uuid('changed_by_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const orderStatusHistoryRelations = relations(orderStatusHistory, ({ one }) => ({
  order: one(orders, {
    fields: [orderStatusHistory.orderId],
    references: [orders.id],
  }),
  changedBy: one(users, {
    fields: [orderStatusHistory.changedById],
    references: [users.id],
    relationName: 'orderStatusChangedBy',
  }),
}));

export const orderPaymentHistory = pgTable(
  'order_payment_history',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    paymentStatus: paymentStatusEnum('payment_status').notNull(),
    changedById: uuid('changed_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('order_payment_history_order_id_idx').on(table.orderId)]
);

export const orderPaymentHistoryRelations = relations(orderPaymentHistory, ({ one }) => ({
  order: one(orders, {
    fields: [orderPaymentHistory.orderId],
    references: [orders.id],
  }),
  changedBy: one(users, {
    fields: [orderPaymentHistory.changedById],
    references: [users.id],
    relationName: 'orderPaymentChangedBy',
  }),
}));

export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
});

export const passwordResetTokensRelations = relations(passwordResetTokens, ({ one }) => ({
  user: one(users, { fields: [passwordResetTokens.userId], references: [users.id] }),
}));

// Inventory Management System
export const inventory = pgTable(
  'inventory',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ingredientId: integer('ingredient_id')
      .notNull()
      .references(() => ingredients.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull().default(0),
    minThreshold: integer('min_threshold').notNull().default(10),
    unit: text('unit').notNull().default('pieces'), // pieces, kg, liters, etc.
    lastUpdated: timestamp('last_updated').notNull().defaultNow(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('inventory_ingredient_id_idx').on(table.ingredientId),
    index('inventory_quantity_idx').on(table.quantity),
  ]
);

export const inventoryRelations = relations(inventory, ({ one, many }) => ({
  ingredient: one(ingredients, {
    fields: [inventory.ingredientId],
    references: [ingredients.id],
  }),
  movements: many(inventoryMovements),
  alerts: many(inventoryAlerts),
}));

export const inventoryMovements = pgTable(
  'inventory_movements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    inventoryId: uuid('inventory_id')
      .notNull()
      .references(() => inventory.id, { onDelete: 'cascade' }),
    type: text('type').notNull(), // 'in', 'out', 'adjustment', 'order'
    quantity: integer('quantity').notNull(), // positive for in, negative for out
    reason: text('reason'), // order_id, manual_adjustment, etc.
    referenceId: text('reference_id'), // order ID, adjustment ID, etc.
    createdAt: timestamp('created_at').notNull().defaultNow(),
    createdBy: uuid('created_by').references(() => users.id),
  },
  (table) => [
    index('inventory_movements_inventory_id_idx').on(table.inventoryId),
    index('inventory_movements_type_idx').on(table.type),
    index('inventory_movements_created_at_idx').on(table.createdAt),
  ]
);

export const inventoryMovementsRelations = relations(inventoryMovements, ({ one }) => ({
  inventory: one(inventory, {
    fields: [inventoryMovements.inventoryId],
    references: [inventory.id],
  }),
  createdByUser: one(users, {
    fields: [inventoryMovements.createdBy],
    references: [users.id],
  }),
}));

// Add inventory alerts table
export const inventoryAlerts = pgTable(
  'inventory_alerts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    inventoryId: uuid('inventory_id')
      .notNull()
      .references(() => inventory.id, { onDelete: 'cascade' }),
    type: text('type').notNull(), // 'low_stock', 'out_of_stock', 'expired'
    message: text('message').notNull(),
    isResolved: boolean('is_resolved').notNull().default(false),
    resolvedAt: timestamp('resolved_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('inventory_alerts_inventory_id_idx').on(table.inventoryId),
    index('inventory_alerts_type_idx').on(table.type),
    index('inventory_alerts_resolved_idx').on(table.isResolved),
  ]
);

export const inventoryAlertsRelations = relations(inventoryAlerts, ({ one }) => ({
  inventory: one(inventory, {
    fields: [inventoryAlerts.inventoryId],
    references: [inventory.id],
  }),
}));
