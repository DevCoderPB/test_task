import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { db } from './db/client.js';
import { CatalogRepository } from './modules/catalog/catalog.repository.js';
import { catalogRoutes } from './modules/catalog/catalog.routes.js';
import { CatalogService } from './modules/catalog/catalog.service.js';
import { CustomersRepository } from './modules/customers/customers.repository.js';
import { customersRoutes } from './modules/customers/customers.routes.js';
import { CustomersService } from './modules/customers/customers.service.js';
import { JobsRepository } from './modules/jobs/jobs.repository.js';
import { ordersRoutes } from './modules/orders/orders.routes.js';
import { OrdersRepository } from './modules/orders/orders.repository.js';
import { OrdersService } from './modules/orders/orders.service.js';
import { PaymentsService } from './modules/payments/payments.service.js';
import { RefundsService } from './modules/refunds/refunds.service.js';
import { errorHandler } from './shared/error-handler.js';

export function createApp() {
  const catalogRepo = new CatalogRepository(db);
  const customersRepo = new CustomersRepository(db);
  const ordersRepo = new OrdersRepository(db);
  const jobsRepo = new JobsRepository(db);

  const catalogService = new CatalogService(catalogRepo);
  const customersService = new CustomersService(customersRepo);
  const ordersService = new OrdersService(
    ordersRepo,
    customersRepo,
    catalogRepo,
    jobsRepo,
  );
  const paymentsService = new PaymentsService(
    ordersRepo,
    customersRepo,
    catalogRepo,
    jobsRepo,
  );
  const refundsService = new RefundsService(ordersRepo, jobsRepo);

  const app = express();
  app.use(cors({ origin: env.CORS_ORIGIN }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'rivermark-desk' });
  });

  // Desk-oriented paths (not the generic /products|/orders REST shape)
  app.use('/api/catalog', catalogRoutes(catalogService));
  app.use('/api/shoppers', customersRoutes(customersService));
  app.use(
    '/api/desk/orders',
    ordersRoutes(ordersService, paymentsService, refundsService),
  );

  app.use(errorHandler);
  return { app, paymentsService, jobsRepo };
}
