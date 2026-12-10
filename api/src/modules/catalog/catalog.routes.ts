import { Router } from 'express';
import type { CatalogService } from './catalog.service.js';

export function catalogRoutes(service: CatalogService) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      res.json(await service.list());
    } catch (error) {
      next(error);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      res.json(await service.getById(req.params.id));
    } catch (error) {
      next(error);
    }
  });

  return router;
}
