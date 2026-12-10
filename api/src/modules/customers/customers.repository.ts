import { eq, sql } from 'drizzle-orm';
import type { Db, Tx } from '../../db/client.js';
import { customerCoupons, customers } from '../../db/schema.js';

export class CustomersRepository {
  constructor(private readonly db: Db) {}

  async findByEmailWithCoupons(email: string) {
    const rows = await this.db
      .select()
      .from(customers)
      .where(eq(customers.email, email))
      .limit(1);
    const customer = rows[0];
    if (!customer) return null;
    const coupons = await this.db
      .select()
      .from(customerCoupons)
      .where(eq(customerCoupons.customerId, customer.id));
    return { ...customer, coupons };
  }

  async incrementCompleted(tx: Tx, customerId: string) {
    await tx
      .update(customers)
      .set({
        completedOrdersCount: sql`${customers.completedOrdersCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(customers.id, customerId));
  }

  async incrementAbandoned(tx: Tx, customerId: string) {
    await tx
      .update(customers)
      .set({
        abandonedOrdersCount: sql`${customers.abandonedOrdersCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(customers.id, customerId));
  }

  async consumeCoupon(tx: Tx, couponId: string, consumedAt: Date) {
    const result = await tx.execute(sql`
      UPDATE customer_coupons
      SET consumed_at = ${consumedAt}, updated_at = ${consumedAt}
      WHERE id = ${couponId} AND consumed_at IS NULL AND expired = false
    `);
    return (result.rowCount ?? 0) === 1;
  }
}
