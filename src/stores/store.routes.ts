// Rutas HTTP para gestionar tiendas (/api/stores).
import { Router } from 'express';
import { z } from 'zod';
import { StoreInput } from './store.model.ts';
import type { StoreRepository } from './store.repository.ts';

const IdParam = z.coerce.number().int().positive();

export function createStoreRouter(stores: StoreRepository): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    res.json(await stores.list());
  });

  router.get('/:id', async (req, res) => {
    const store = await stores.findById(IdParam.parse(req.params.id));
    if (!store) {
      res.status(404).json({ error: 'Store not found' });
      return;
    }
    res.json(store);
  });

  router.post('/', async (req, res) => {
    const input = StoreInput.parse(req.body);
    res.status(201).json(await stores.create(input));
  });

  router.put('/:id', async (req, res) => {
    const store = await stores.update(IdParam.parse(req.params.id), StoreInput.parse(req.body));
    if (!store) {
      res.status(404).json({ error: 'Store not found' });
      return;
    }
    res.json(store);
  });

  router.delete('/:id', async (req, res) => {
    const removed = await stores.remove(IdParam.parse(req.params.id));
    res.status(removed ? 204 : 404).end();
  });

  return router;
}
