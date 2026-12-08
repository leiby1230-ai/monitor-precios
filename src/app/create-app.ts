// Arma la aplicación Express: conecta las rutas de cada funcionalidad del producto.
// Recibe sus dependencias (el pool de la base de datos) en lugar de crearlas: así las
// pruebas de integración pueden pasar la base de pruebas.
import { existsSync } from 'node:fs';
import path from 'node:path';
import express, { type ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { isDebugEnabled, isProductionEnv } from '../shared/config.ts';
import type { Pool } from '../shared/db.ts';
import { logger } from '../shared/logger.ts';
import { createAlertRepository } from '../alerts/alert.repository.ts';
import { createAlertRouter } from '../alerts/alert.routes.ts';
import { createProductRepository } from '../products/product.repository.ts';
import { createProductRouter } from '../products/product.routes.ts';
import { createStoreRepository } from '../stores/store.repository.ts';
import { createStoreRouter } from '../stores/store.routes.ts';
import { createTaskRepository } from '../tasks/task.repository.ts';
import { createTaskRouter } from '../tasks/task.routes.ts';

const webDist = path.resolve(import.meta.dirname, '../../dist/web');

export type CreateAppOptions = {
  pool: Pool;
  debug?: boolean;
  isProduction?: boolean;
};

function createErrorHandler(debugMode: boolean): ErrorRequestHandler {
  return (error, _req, res, _next) => {
    if (error instanceof ZodError) {
      res.status(400).json({
        error: 'Datos no válidos',
        issues: error.issues.map(({ path: issuePath, message }) => ({
          path: issuePath,
          message,
        })),
      });
      return;
    }
    if (
      error instanceof SyntaxError &&
      'status' in error &&
      error.status === 400
    ) {
      res.status(400).json({ error: 'JSON no válido' });
      return;
    }
    const pgCode =
      typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : undefined;
    if (pgCode === '23505') {
      res.status(409).json({ error: 'El registro ya existe' });
      return;
    }
    if (pgCode === '23503') {
      res.status(400).json({ error: 'Referencia inválida' });
      return;
    }
    logger.error('Error no controlado', error);
    if (debugMode && error instanceof Error) {
      res.status(500).json({
        error: 'Error interno del servidor',
        debug: { name: error.name, message: error.message },
      });
      return;
    }
    res.status(500).json({ error: 'Error interno del servidor' });
  };
}

export function createApp({ pool, debug, isProduction }: CreateAppOptions) {
  const prodMode = isProduction ?? isProductionEnv();
  const debugMode = !prodMode && (debug ?? isDebugEnabled());

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.use((req, _res, next) => {
    if (debugMode) {
      logger.debug(`${req.method} ${req.url}`);
    }
    next();
  });

  app.get('/api/health', async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  });

  // Una línea por funcionalidad del negocio (screaming architecture).
  app.use('/api/stores', createStoreRouter(createStoreRepository(pool)));
  app.use('/api/products', createProductRouter(createProductRepository(pool)));
  app.use('/api/alerts', createAlertRouter(createAlertRepository(pool)));
  app.use('/api/tasks', createTaskRouter(createTaskRepository(pool)));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
  });

  // En producción el mismo servidor entrega el frontend ya construido (npm run build).
  if (existsSync(webDist)) {
    app.use(express.static(webDist));
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.sendFile(path.join(webDist, 'index.html'));
    });
  }

  app.use(createErrorHandler(debugMode));
  return app;
}
