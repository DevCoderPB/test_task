import { eq, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { orders, refunds } from '../../db/schema.js';
import { AppError, ConflictError, NotFoundError } from '../../shared/errors.js';
import { createId } from '../../shared/ids.js';
import { JobsRepository } from '../jobs/jobs.repository.js';
import { mapOrder } from '../orders/order.mapper.js';
import { OrdersRepository } from '../orders/orders.repository.js';

export class RefundsService {
  constructor(
    private readonly ordersRepo: OrdersRepository,
    private readonly jobsRepo: JobsRepository,
  ) {}

  async requestFullRefund(orderId: string) {
    await db.transaction(async (tx) => {
      const rows = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      const order = rows[0];
      if (!order) throw new NotFoundError(`Order ${orderId} not found`, 'ORDER_NOT_FOUND');

      if (order.status === 'refunded' || order.paymentStatus === 'refunded') {
        throw new ConflictError('Order is already refunded', 'REFUND_ALREADY_COMPLETED');
      }
      if (order.status !== 'paid' || order.paymentStatus !== 'paid') {
        throw new AppError(
          'ORDER_NOT_REFUNDABLE',
          'Only successfully paid orders can be refunded',
          409,
        );
      }

      const now = new Date();
      const updated = await tx.execute(sql`
        UPDATE orders
        SET status = 'refunded',
            payment_status = 'refunded',
            refunded_at = ${now},
            updated_at = ${now}
        WHERE id = ${orderId}
          AND status = 'paid'
          AND payment_status = 'paid'
      `);
      if ((updated.rowCount ?? 0) !== 1) {
        throw new ConflictError(
          'Unable to refund order in its current state',
          'REFUND_CONFLICT',
        );
      }

      await tx.insert(refunds).values({
        id: createId('rf'),
        orderId,
        amountMinor: order.payableMinor,
        status: 'completed',
      });

      await this.jobsRepo.enqueue(tx, {
        type: 'simulate_refund',
        payload: { orderId, amountMinor: order.payableMinor },
        runAt: now,
        dedupeKey: `simulate_refund:${orderId}`,
      });
    });

    const row = await this.ordersRepo.findById(orderId);
    return mapOrder(row!.order, row!.items, row!.attempts, row!.refunds);
  }
}
