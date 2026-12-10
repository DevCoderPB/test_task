import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const deliveryCountryEnum = pgEnum('delivery_country', ['GB', 'IE']);
export const orderCurrencyEnum = pgEnum('order_currency', ['GBP', 'EUR']);
export const productCategoryEnum = pgEnum('product_category', [
  'furniture',
  'electronics',
]);
export const orderStatusEnum = pgEnum('order_status', [
  'awaiting_payment',
  'paid',
  'cancelled',
  'refunded',
]);
export const paymentStatusEnum = pgEnum('payment_status', [
  'pending',
  'paid',
  'expired',
  'refunded',
]);
export const paymentAttemptOutcomeEnum = pgEnum('payment_attempt_outcome', [
  'success',
  'failure',
]);
export const refundStatusEnum = pgEnum('refund_status', ['completed']);
export const jobStatusEnum = pgEnum('job_status', [
  'pending',
  'processing',
  'completed',
  'dead',
]);
export const jobTypeEnum = pgEnum('job_type', [
  'expire_order',
  'sweep_expired_orders',
  'send_confirmation_email',
  'simulate_refund',
]);

export const customers = pgTable('customers', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  deliveryCountry: deliveryCountryEnum('delivery_country').notNull(),
  orderCurrency: orderCurrencyEnum('order_currency').notNull(),
  completedOrdersCount: integer('completed_orders_count').notNull().default(0),
  abandonedOrdersCount: integer('abandoned_orders_count').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const customerCoupons = pgTable(
  'customer_coupons',
  {
    id: text('id').primaryKey(),
    customerId: text('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    expired: boolean('expired').notNull().default(false),
    discountPercentage: integer('discount_percentage').notNull(),
    category: productCategoryEnum('category'),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('customer_coupons_customer_code_uidx').on(t.customerId, t.code),
    index('customer_coupons_customer_idx').on(t.customerId),
  ],
);

export const products = pgTable('products', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  shortDescription: text('short_description').notNull(),
  inStock: integer('in_stock').notNull(),
  allowSellingWhenOutOfStock: boolean('allow_selling_when_out_of_stock')
    .notNull()
    .default(false),
  category: productCategoryEnum('category'),
  gbpMinor: integer('gbp_minor'),
  eurMinor: integer('eur_minor'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const orders = pgTable(
  'orders',
  {
    id: text('id').primaryKey(),
    customerId: text('customer_id')
      .notNull()
      .references(() => customers.id),
    customerEmail: text('customer_email').notNull(),
    customerName: text('customer_name').notNull(),
    deliveryCountry: deliveryCountryEnum('delivery_country').notNull(),
    currency: orderCurrencyEnum('currency').notNull(),
    status: orderStatusEnum('status').notNull().default('awaiting_payment'),
    paymentStatus: paymentStatusEnum('payment_status').notNull().default('pending'),
    vatRateBps: integer('vat_rate_bps').notNull(),
    itemsNetMinor: integer('items_net_minor').notNull(),
    discountTotalMinor: integer('discount_total_minor').notNull(),
    netAfterDiscountMinor: integer('net_after_discount_minor').notNull(),
    taxTotalMinor: integer('tax_total_minor').notNull(),
    payableMinor: integer('payable_minor').notNull(),
    couponCode: text('coupon_code'),
    couponPercent: integer('coupon_percent'),
    couponId: text('coupon_id'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    refundedAt: timestamp('refunded_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('orders_payment_expires_idx').on(t.paymentStatus, t.expiresAt),
    index('orders_created_at_idx').on(t.createdAt),
    index('orders_customer_email_idx').on(t.customerEmail),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: text('product_id').notNull(),
    productName: text('product_name').notNull(),
    productCategory: productCategoryEnum('product_category'),
    quantity: integer('quantity').notNull(),
    unitPriceMinor: integer('unit_price_minor').notNull(),
    lineNetMinor: integer('line_net_minor').notNull(),
    lineDiscountMinor: integer('line_discount_minor').notNull(),
    discountedNetMinor: integer('discounted_net_minor').notNull(),
    lineVatMinor: integer('line_vat_minor').notNull(),
    lineGrossMinor: integer('line_gross_minor').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('order_items_order_idx').on(t.orderId)],
);

export const paymentAttempts = pgTable(
  'payment_attempts',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    outcome: paymentAttemptOutcomeEnum('outcome').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('payment_attempts_order_idx').on(t.orderId)],
);

export const refunds = pgTable('refunds', {
  id: text('id').primaryKey(),
  orderId: text('order_id')
    .notNull()
    .unique()
    .references(() => orders.id, { onDelete: 'cascade' }),
  amountMinor: integer('amount_minor').notNull(),
  status: refundStatusEnum('status').notNull().default('completed'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const backgroundJobs = pgTable(
  'background_jobs',
  {
    id: text('id').primaryKey(),
    type: jobTypeEnum('type').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    runAt: timestamp('run_at', { withTimezone: true }).notNull(),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(5),
    status: jobStatusEnum('status').notNull().default('pending'),
    lastError: text('last_error'),
    dedupeKey: text('dedupe_key'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('background_jobs_dedupe_uidx').on(t.dedupeKey),
    index('background_jobs_claim_idx').on(t.status, t.runAt),
  ],
);

export const emailDeliveryLogs = pgTable(
  'email_delivery_logs',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id').notNull(),
    toEmail: text('to_email').notNull(),
    subject: text('subject').notNull(),
    body: text('body').notNull(),
    status: text('status').notNull(),
    attempt: integer('attempt').notNull(),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('email_delivery_logs_order_idx').on(t.orderId, t.status)],
);
