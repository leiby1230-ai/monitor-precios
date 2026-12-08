// Rutas HTTP para gestionar alertas por umbral (/api/alerts).
import { Router } from 'express';
import { z } from 'zod';
import { AlertInput, AlertUpdateInput } from './alert.model.ts';
import type { AlertRepository } from './alert.repository.ts';

const IdParam = z.coerce.number().int().positive();

export function createAlertRouter(alerts: AlertRepository): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const onlyPending = req.query.pending === 'true';
    res.json(await alerts.list(onlyPending));
  });

  router.get('/:id', async (req, res) => {
    const alert = await alerts.findById(IdParam.parse(req.params.id));
    if (!alert) {
      res.status(404).json({ error: 'Alert not found' });
      return;
    }
    res.json(alert);
  });

  router.post('/', async (req, res) => {
    const input = AlertInput.parse(req.body);
    res.status(201).json(await alerts.create(input));
  });

  router.put('/:id', async (req, res) => {
    const alert = await alerts.update(
      IdParam.parse(req.params.id),
      AlertUpdateInput.parse(req.body),
    );
    if (!alert) {
      res.status(404).json({ error: 'Alert not found' });
      return;
    }
    res.json(alert);
  });

  router.delete('/:id', async (req, res) => {
    const removed = await alerts.remove(IdParam.parse(req.params.id));
    res.status(removed ? 204 : 404).end();
  });

  return router;
}
