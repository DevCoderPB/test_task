import { desc, eq } from 'drizzle-orm';
import type { Db, Tx } from '../../db/client.js';
import {
  orderItems,
  orders,
  paymentAttempts,
  refunds,
} from '../../db/schema.js';

export class OrdersRepository {
  constructor(private readonly db: Db) {}

  async insertOrder(
    tx: Tx,
    order: typeof orders.$inferInsert,
    items: Array<typeof orderItems.$inferInsert>,
  ) {
    await tx.insert(orders).values(order);
    if (items.length > 0) {
      await tx.insert(orderItems).values(items);
    }
  }

  async findById(id: string) {
    const orderRows = await this.db.select().from(orders).where(eq(orders.id, id)).limit(1);
    const order = orderRows[0];
    if (!order) return null;
    const items = await this.db.select().from(orderItems).where(eq(orderItems.orderId, id));
    const attempts = await this.db
      .select()
      .from(paymentAttempts)
      .where(eq(paymentAttempts.orderId, id));
    const refundRows = await this.db.select().from(refunds).where(eq(refunds.orderId, id));
    return { order, items, attempts, refunds: refundRows };
  }

  async list() {
    const orderRows = await this.db.select().from(orders).orderBy(desc(orders.createdAt));
    const result = [];
    for (const order of orderRows) {
      const items = await this.db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, order.id));
      const attempts = await this.db
        .select()
        .from(paymentAttempts)
        .where(eq(paymentAttempts.orderId, order.id));
      const refundRows = await this.db
        .select()
        .from(refunds)
        .where(eq(refunds.orderId, order.id));
      result.push({ order, items, attempts, refunds: refundRows });
    }
    return result;
  }
}
