// Rutas HTTP para gestionar productos e histórico de precios (/api/products).
import { Router } from 'express';
import { z } from 'zod';
import { PriceReadingInput, ProductInput } from './product.model.ts';
import type { ProductRepository } from './product.repository.ts';

const IdParam = z.coerce.number().int().positive();
const CategoryQuery = z.string().trim().min(1).max(80).optional();

export function createProductRouter(products: ProductRepository): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const rawCategory = typeof req.query.category === 'string' ? req.query.category : undefined;
    const category = CategoryQuery.parse(rawCategory);
    res.json(await products.list(category));
  });

  router.get('/:id', async (req, res) => {
    const product = await products.findById(IdParam.parse(req.params.id));
    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json(product);
  });

  router.post('/', async (req, res) => {
    const input = ProductInput.parse(req.body);
    res.status(201).json(await products.create(input));
  });

  router.put('/:id', async (req, res) => {
    const product = await products.update(IdParam.parse(req.params.id), ProductInput.parse(req.body));
    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json(product);
  });

  router.delete('/:id', async (req, res) => {
    const removed = await products.remove(IdParam.parse(req.params.id));
    res.status(removed ? 204 : 404).end();
  });

  router.get('/:id/history', async (req, res) => {
    const productId = IdParam.parse(req.params.id);
    const product = await products.findById(productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json(await products.listPriceHistory(productId));
  });

  router.post('/:id/history', async (req, res) => {
    const reading = await products.recordPrice(
      IdParam.parse(req.params.id),
      PriceReadingInput.parse(req.body),
    );
    if (!reading) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.status(201).json(reading);
  });

  return router;
}
