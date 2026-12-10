import { and, eq } from 'drizzle-orm';
import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import { emailDeliveryLogs, orderItems, orders } from '../../db/schema.js';
import { formatMajor } from '../../domain/money.js';
import { createId } from '../../shared/ids.js';

export class MailerService {
  async sendOrderConfirmation(orderId: string, attempt: number) {
    const existing = await db
      .select()
      .from(emailDeliveryLogs)
      .where(
        and(
          eq(emailDeliveryLogs.orderId, orderId),
          eq(emailDeliveryLogs.status, 'sent'),
        ),
      )
      .limit(1);
    if (existing[0]) return { skipped: true };

    const orderRows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    const order = orderRows[0];
    if (!order) return { skipped: true };

    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
    const subject = `Order confirmation ${order.id}`;
    const lines = items
      .map(
        (item) =>
          `- ${item.productName} x${item.quantity} @ ${formatMajor(item.unitPriceMinor, order.currency)} = ${formatMajor(item.lineGrossMinor, order.currency)}`,
      )
      .join('\n');
    const body = [
      `Hello ${order.customerName},`,
      '',
      `Thank you for your order ${order.id}.`,
      `Delivery country: ${order.deliveryCountry}`,
      `Currency: ${order.currency}`,
      '',
      'Items:',
      lines,
      '',
      `Discount: ${formatMajor(order.discountTotalMinor, order.currency)}`,
      `VAT: ${formatMajor(order.taxTotalMinor, order.currency)}`,
      `Total payable: ${formatMajor(order.payableMinor, order.currency)}`,
      '',
      'Simulated Rivermark order confirmation (local only).',
    ].join('\n');

    if (env.EMAIL_SIMULATE_FAILURE_RATE > 0 && Math.random() < env.EMAIL_SIMULATE_FAILURE_RATE) {
      await db.insert(emailDeliveryLogs).values({
        id: createId('em'),
        orderId,
        toEmail: order.customerEmail,
        subject,
        body,
        status: 'failed',
        attempt,
        error: 'Simulated transient email failure',
      });
      throw new Error('Simulated transient email failure');
    }

    console.log(`[mailer] to=${order.customerEmail} subject=${subject}`);
    await db.insert(emailDeliveryLogs).values({
      id: createId('em'),
      orderId,
      toEmail: order.customerEmail,
      subject,
      body,
      status: 'sent',
      attempt,
    });
    return { skipped: false };
  }
}
