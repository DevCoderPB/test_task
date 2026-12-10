import { createId } from '../shared/ids.js';
import { db, pool } from './client.js';
import {
  backgroundJobs,
  customerCoupons,
  customers,
  emailDeliveryLogs,
  orderItems,
  orders,
  paymentAttempts,
  products,
  refunds,
} from './schema.js';

async function main() {
  await db.delete(emailDeliveryLogs);
  await db.delete(backgroundJobs);
  await db.delete(refunds);
  await db.delete(paymentAttempts);
  await db.delete(orderItems);
  await db.delete(orders);
  await db.delete(customerCoupons);
  await db.delete(customers);
  await db.delete(products);

  const noraId = createId('cus');
  const declanId = createId('cus');

  // Exactly two customers; counters deliberately uneven
  await db.insert(customers).values([
    {
      id: noraId,
      name: 'Nora Ellison',
      email: 'nora@rivermark-shop.local',
      deliveryCountry: 'GB',
      orderCurrency: 'GBP',
      completedOrdersCount: 1,
      abandonedOrdersCount: 3,
    },
    {
      id: declanId,
      name: 'Declan Keane',
      email: 'declan.keane@email.ie',
      deliveryCountry: 'IE',
      orderCurrency: 'EUR',
      completedOrdersCount: 2,
      abandonedOrdersCount: 0,
    },
  ]);

  // Four coupons total; odd percentages; no "10/15/5/25" mirror
  await db.insert(customerCoupons).values([
    {
      id: createId('cpn'),
      customerId: noraId,
      code: 'RM12',
      expired: false,
      discountPercentage: 12,
      category: null,
    },
    {
      id: createId('cpn'),
      customerId: noraId,
      code: 'CABINET25',
      expired: false,
      discountPercentage: 25,
      category: 'furniture',
    },
    {
      id: createId('cpn'),
      customerId: noraId,
      code: 'archive',
      expired: true,
      discountPercentage: 40,
      category: null,
    },
    {
      id: createId('cpn'),
      customerId: declanId,
      code: 'PIXELS',
      expired: false,
      discountPercentage: 6,
      category: 'electronics',
    },
  ]);

  // Eight SKUs — denser catalogue than Meridian, different mix
  await db.insert(products).values([
    {
      id: createId('prd'),
      name: 'Ash Console Table',
      shortDescription: 'Drawer + cable cutout.',
      inStock: 6,
      allowSellingWhenOutOfStock: false,
      category: 'furniture',
      gbpMinor: 28900,
      eurMinor: 33500,
    },
    {
      id: createId('prd'),
      name: 'Kneeling Chair',
      shortDescription: 'Forward-tilt posture seat.',
      inStock: 9,
      allowSellingWhenOutOfStock: false,
      category: 'furniture',
      gbpMinor: 14900,
      eurMinor: 16900,
    },
    {
      id: createId('prd'),
      name: 'Bookshelf 5-tier',
      shortDescription: 'Particleboard with oak veneer.',
      inStock: 4,
      allowSellingWhenOutOfStock: false,
      category: 'furniture',
      gbpMinor: 9900,
      eurMinor: 11200,
    },
    {
      id: createId('prd'),
      name: 'Studio Headphones',
      shortDescription: 'Closed-back monitoring cans.',
      inStock: 14,
      allowSellingWhenOutOfStock: false,
      category: 'electronics',
      gbpMinor: 15900,
      eurMinor: 17900,
    },
    {
      id: createId('prd'),
      name: 'Ultrawide 34"',
      shortDescription: 'WQHD curved display.',
      inStock: 4,
      allowSellingWhenOutOfStock: false,
      category: 'electronics',
      gbpMinor: 45900,
      eurMinor: 51900,
    },
    {
      id: createId('prd'),
      name: 'HDMI Switch',
      shortDescription: '3-in-1 passive switcher.',
      inStock: 3,
      allowSellingWhenOutOfStock: false,
      category: 'electronics',
      gbpMinor: 2900,
      eurMinor: 3300,
    },
    {
      id: createId('prd'),
      name: 'Floor Lamp',
      shortDescription: 'Arched shade; backorder allowed.',
      inStock: 0,
      allowSellingWhenOutOfStock: true,
      category: 'furniture',
      gbpMinor: 7900,
      eurMinor: 8900,
    },
    {
      id: createId('prd'),
      name: 'Gift Card Sleeve',
      shortDescription: 'GBP packaging SKU without EUR price.',
      inStock: 100,
      allowSellingWhenOutOfStock: false,
      category: null,
      gbpMinor: 150,
      eurMinor: null,
    },
  ]);

  await db.insert(backgroundJobs).values({
    id: createId('job'),
    type: 'sweep_expired_orders',
    payload: {},
    runAt: new Date(),
    dedupeKey: 'sweep_expired_orders',
    maxAttempts: 100000,
    status: 'pending',
  });

  console.log('Seeded: nora@rivermark-shop.local, declan.keane@email.ie');
  console.log('Seeded products: 8');
  await pool.end();
}

main().catch(async (error) => {
  console.error(error);
  await pool.end();
  process.exit(1);
});
