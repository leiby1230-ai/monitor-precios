// Rutas HTTP REST para gestionar productos e histórico de precios (/api/products).
//
//   GET    /api/products             200 lista (filtros: category, storeId, search, limit, offset)
//   GET    /api/products/:id         200 un producto · 400 id inválido · 404 si no existe
//   POST   /api/products             201 creado · 400 datos inválidos · 409 URL duplicada
//   PUT    /api/products/:id         200 reemplazo completo · 400 · 404 · 409
//   PATCH  /api/products/:id         200 edición parcial · 400 · 404 · 409
//   DELETE /api/products/:id         204 eliminado · 400 · 404
//   GET    /api/products/:id/history 200 lecturas de precio · 404
//   POST   /api/products/:id/history 201 registra lectura y actualiza current_price · 400 · 404
import { Router } from 'express';
import { z } from 'zod';
import {
  PriceReadingInput,
  ProductInput,
  ProductListQuery,
  ProductPatchInput,
} from './product.model.ts';
import type { ProductRepository } from './product.repository.ts';

const IdParam = z.coerce.number().int().positive();

function queryString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export function createProductRouter(products: ProductRepository): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const filters = ProductListQuery.parse({
      category: queryString(req.query.category),
      storeId: queryString(req.query.storeId),
      search: queryString(req.query.search),
      limit: queryString(req.query.limit),
      offset: queryString(req.query.offset),
    });
    res.json(await products.list(filters));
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

  router.patch('/:id', async (req, res) => {
    const product = await products.patch(
      IdParam.parse(req.params.id),
      ProductPatchInput.parse(req.body),
    );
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
