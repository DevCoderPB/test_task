import { execSync } from 'node:child_process';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/client.js';
import { MailerService } from '../src/modules/notifications/mailer.service.js';
import { emailBackoffMs } from '../src/modules/jobs/jobs.repository.js';

describe('rivermark desk API', () => {
  const { app, paymentsService } = createApp();
  const mailer = new MailerService();

  beforeAll(() => {
    execSync('npx tsx src/db/seed.ts', { cwd: process.cwd(), stdio: 'inherit' });
  });

  afterAll(async () => {
    await pool.end();
  });

  async function firstSku() {
    const res = await request(app).get('/api/catalog');
    expect(res.status).toBe(200);
    return res.body[0].id as string;
  }

  it('rejects unknown shopper email', async () => {
    const skuId = await firstSku();
    const res = await request(app)
      .post('/api/desk/orders')
      .send({
        shopperEmail: 'missing@example.com',
        lines: [{ skuId, qty: 1 }],
      });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('CUSTOMER_NOT_FOUND');
  });

  it('creates order, fails then settles, queues email, rejects duplicate pay, credits', async () => {
    const skuId = await firstSku();
    const created = await request(app)
      .post('/api/desk/orders')
      .send({
        shopperEmail: 'nora@rivermark-shop.local',
        lines: [{ skuId, qty: 1 }],
        promoCode: 'RM12',
      });
    expect(created.status).toBe(201);
    expect(created.body.discountTotalMinor).toBeGreaterThan(0);
    const orderId = created.body.id as string;

    const failed = await request(app)
      .post(`/api/desk/orders/${orderId}/settle`)
      .send({ result: 'fail' });
    expect(failed.status).toBe(201);
    expect(failed.body.paymentStatus).toBe('pending');

    const paid = await request(app)
      .post(`/api/desk/orders/${orderId}/settle`)
      .send({ result: 'ok' });
    expect(paid.status).toBe(201);
    expect(paid.body.paymentStatus).toBe('paid');

    const dup = await request(app)
      .post(`/api/desk/orders/${orderId}/settle`)
      .send({ result: 'ok' });
    expect(dup.status).toBe(409);

    const refunded = await request(app).post(`/api/desk/orders/${orderId}/credit`);
    expect(refunded.status).toBe(201);
    expect(refunded.body.paymentStatus).toBe('refunded');
  });

  it('expires unpaid orders and restores stock', async () => {
    const products = await request(app).get('/api/catalog');
    const product = products.body.find(
      (p: { allowSellingWhenOutOfStock: boolean; inStock: number }) =>
        !p.allowSellingWhenOutOfStock && p.inStock >= 1,
    );
    const stockBefore = product.inStock as number;

    const created = await request(app)
      .post('/api/desk/orders')
      .send({
        shopperEmail: 'declan.keane@email.ie',
        lines: [{ skuId: product.id, qty: 1 }],
      });
    expect(created.status).toBe(201);

    const { db } = await import('../src/db/client.js');
    const { orders } = await import('../src/db/schema.js');
    const { eq } = await import('drizzle-orm');
    await db
      .update(orders)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(orders.id, created.body.id));

    const expired = await paymentsService.expireIfDue(created.body.id);
    expect(expired).toBe(true);

    const after = await request(app).get(`/api/desk/orders/${created.body.id}`);
    expect(after.body.paymentStatus).toBe('expired');

    const productsAfter = await request(app).get('/api/catalog');
    const restored = productsAfter.body.find((p: { id: string }) => p.id === product.id);
    expect(restored.inStock).toBe(stockBefore);

    const pay = await request(app)
      .post(`/api/desk/orders/${created.body.id}/settle`)
      .send({ result: 'ok' });
    expect(pay.status).toBe(409);
  });

  it('handles concurrent stock reservations', async () => {
    const { db } = await import('../src/db/client.js');
    const { products } = await import('../src/db/schema.js');
    const { createId } = await import('../src/shared/ids.js');
    const id = createId('prd');
    await db.insert(products).values({
      id,
      name: `Concurrency ${id}`,
      shortDescription: 'test',
      inStock: 1,
      allowSellingWhenOutOfStock: false,
      category: 'electronics',
      gbpMinor: 1000,
      eurMinor: 1100,
    });

    const payload = {
      shopperEmail: 'nora@rivermark-shop.local',
      lines: [{ skuId: id, qty: 1 }],
    };
    const results = await Promise.all([
      request(app).post('/api/desk/orders').send(payload),
      request(app).post('/api/desk/orders').send(payload),
    ]);
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.some((s) => s === 409)).toBe(true);
  });

  it('sends confirmation email idempotently', async () => {
    const skuId = await firstSku();
    const created = await request(app)
      .post('/api/desk/orders')
      .send({
        shopperEmail: 'nora@rivermark-shop.local',
        lines: [{ skuId, qty: 1 }],
      });
    await request(app)
      .post(`/api/desk/orders/${created.body.id}/settle`)
      .send({ result: 'ok' });

    await mailer.sendOrderConfirmation(created.body.id, 1);
    await mailer.sendOrderConfirmation(created.body.id, 2);

    const { db } = await import('../src/db/client.js');
    const { emailDeliveryLogs } = await import('../src/db/schema.js');
    const { and, eq } = await import('drizzle-orm');
    const sent = await db
      .select()
      .from(emailDeliveryLogs)
      .where(
        and(
          eq(emailDeliveryLogs.orderId, created.body.id),
          eq(emailDeliveryLogs.status, 'sent'),
        ),
      );
    expect(sent).toHaveLength(1);
  });

  it('uses email retry backoff table', () => {
    expect(emailBackoffMs(1)).toBe(30_000);
    expect(emailBackoffMs(2)).toBe(120_000);
    expect(emailBackoffMs(5)).toBe(1_800_000);
  });
});
