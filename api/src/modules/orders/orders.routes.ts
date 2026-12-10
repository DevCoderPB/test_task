import { Router } from 'express';
import { z } from 'zod';
import type { PaymentsService } from '../payments/payments.service.js';
import type { RefundsService } from '../refunds/refunds.service.js';
import type { OrdersService } from './orders.service.js';

const createDeskOrderSchema = z.object({
  shopperEmail: z.email(),
  lines: z
    .array(
      z.object({
        skuId: z.string().min(1),
        qty: z.number().int().positive(),
      }),
    )
    .min(1),
  promoCode: z.string().min(1).optional(),
});

const settleSchema = z.object({
  result: z.enum(['ok', 'fail']),
});

export function ordersRoutes(
  ordersService: OrdersService,
  paymentsService: PaymentsService,
  refundsService: RefundsService,
) {
  const router = Router();

  router.post('/', async (req, res, next) => {
    try {
      const body = createDeskOrderSchema.parse(req.body);
      const order = await ordersService.create({
        email: body.shopperEmail,
        items: body.lines.map((line) => ({
          productId: line.skuId,
          quantity: line.qty,
        })),
        couponCode: body.promoCode,
      });
      res.status(201).json(order);
    } catch (error) {
      next(error);
    }
  });

  router.get('/', async (_req, res, next) => {
    try {
      res.json(await ordersService.list());
    } catch (error) {
      next(error);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      res.json(await ordersService.getById(req.params.id));
    } catch (error) {
      next(error);
    }
  });

  router.post('/:id/settle', async (req, res, next) => {
    try {
      const body = settleSchema.parse(req.body);
      const outcome = body.result === 'ok' ? 'success' : 'failure';
      const order = await paymentsService.simulate(req.params.id, outcome);
      res.status(201).json(order);
    } catch (error) {
      next(error);
    }
  });

  router.post('/:id/credit', async (req, res, next) => {
    try {
      const order = await refundsService.requestFullRefund(req.params.id);
      res.status(201).json(order);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
