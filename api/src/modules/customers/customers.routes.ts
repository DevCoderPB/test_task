import { Router } from 'express';
import { z } from 'zod';
import type { CustomersService } from './customers.service.js';

const querySchema = z.object({
  email: z.email(),
});

export function customersRoutes(service: CustomersService) {
  const router = Router();

  // GET /api/shoppers?email=
  router.get('/', async (req, res, next) => {
    try {
      const { email } = querySchema.parse(req.query);
      res.json(await service.findByEmail(email));
    } catch (error) {
      next(error);
    }
  });

  return router;
}
