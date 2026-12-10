import { and, eq, lte, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { orderItems, orders, paymentAttempts } from '../../db/schema.js';
import { AppError, ConflictError, NotFoundError } from '../../shared/errors.js';
import { createId } from '../../shared/ids.js';
import { CatalogRepository } from '../catalog/catalog.repository.js';
import { CustomersRepository } from '../customers/customers.repository.js';
import { JobsRepository } from '../jobs/jobs.repository.js';
import { OrdersRepository } from '../orders/orders.repository.js';
import { mapOrder } from '../orders/order.mapper.js';

export class PaymentsService {
  constructor(
    private readonly ordersRepo: OrdersRepository,
    private readonly customersRepo: CustomersRepository,
    private readonly catalogRepo: CatalogRepository,
    private readonly jobsRepo: JobsRepository,
  ) {}

  async simulate(orderId: string, outcome: 'success' | 'failure') {
    if (outcome === 'failure') return this.simulateFailure(orderId);
    return this.simulateSuccess(orderId);
  }

  private async simulateFailure(orderId: string) {
    await db.transaction(async (tx) => {
      const current = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      const order = current[0];
      if (!order) throw new NotFoundError(`Order ${orderId} not found`, 'ORDER_NOT_FOUND');

      const now = new Date();
      if (
        order.paymentStatus !== 'pending' ||
        order.status !== 'awaiting_payment' ||
        now.getTime() >= order.expiresAt.getTime()
      ) {
        throw new AppError(
          'ORDER_NOT_PAYABLE',
          'Order is not payable in its current state',
          409,
        );
      }

      await tx.insert(paymentAttempts).values({
        id: createId('pa'),
        orderId,
        outcome: 'failure',
      });
    });

    const row = await this.ordersRepo.findById(orderId);
    return mapOrder(row!.order, row!.items, row!.attempts, row!.refunds);
  }

  private async simulateSuccess(orderId: string) {
    await db.transaction(async (tx) => {
      const current = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      const order = current[0];
      if (!order) throw new NotFoundError(`Order ${orderId} not found`, 'ORDER_NOT_FOUND');

      if (order.paymentStatus === 'paid' && order.status === 'paid') {
        throw new ConflictError('Order is already paid', 'PAYMENT_ALREADY_COMPLETED');
      }

      const now = new Date();
      if (
        order.paymentStatus !== 'pending' ||
        order.status !== 'awaiting_payment' ||
        now.getTime() >= order.expiresAt.getTime()
      ) {
        throw new AppError(
          'ORDER_NOT_PAYABLE',
          'Order is not payable in its current state',
          409,
        );
      }

      if (order.couponId) {
        const claimed = await this.customersRepo.consumeCoupon(tx, order.couponId, now);
        if (!claimed) {
          throw new ConflictError(
            'Coupon was already consumed by another order',
            'COUPON_ALREADY_CONSUMED',
          );
        }
      }

      const updated = await tx.execute(sql`
        UPDATE orders
        SET status = 'paid',
            payment_status = 'paid',
            paid_at = ${now},
            updated_at = ${now}
        WHERE id = ${orderId}
          AND status = 'awaiting_payment'
          AND payment_status = 'pending'
          AND expires_at > ${now}
      `);
      if ((updated.rowCount ?? 0) !== 1) {
        throw new AppError(
          'ORDER_NOT_PAYABLE',
          'Order is not payable in its current state',
          409,
        );
      }

      await tx.insert(paymentAttempts).values({
        id: createId('pa'),
        orderId,
        outcome: 'success',
      });

      await this.customersRepo.incrementCompleted(tx, order.customerId);

      await this.jobsRepo.enqueue(tx, {
        type: 'send_confirmation_email',
        payload: { orderId },
        runAt: now,
        dedupeKey: `send_confirmation_email:${orderId}`,
      });
    });

    const row = await this.ordersRepo.findById(orderId);
    return mapOrder(row!.order, row!.items, row!.attempts, row!.refunds);
  }

  async expireIfDue(orderId: string): Promise<boolean> {
    return db.transaction(async (tx) => {
      const now = new Date();
      const updated = await tx.execute(sql`
        UPDATE orders
        SET status = 'cancelled',
            payment_status = 'expired',
            cancelled_at = ${now},
            updated_at = ${now}
        WHERE id = ${orderId}
          AND status = 'awaiting_payment'
          AND payment_status = 'pending'
          AND expires_at <= ${now}
      `);
      if ((updated.rowCount ?? 0) !== 1) return false;

      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));
      for (const item of items) {
        await this.catalogRepo.incrementStock(tx, item.productId, item.quantity);
      }

      const orderRows = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      await this.customersRepo.incrementAbandoned(tx, orderRows[0]!.customerId);
      return true;
    });
  }

  async sweepExpired(): Promise<number> {
    const now = new Date();
    const due = await db
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(
          eq(orders.status, 'awaiting_payment'),
          eq(orders.paymentStatus, 'pending'),
          lte(orders.expiresAt, now),
        ),
      )
      .limit(100);

    let count = 0;
    for (const row of due) {
      if (await this.expireIfDue(row.id)) count += 1;
    }
    return count;
  }
}
