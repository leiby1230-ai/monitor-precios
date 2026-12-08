// Pruebas de integración del manejo de errores y modo DEBUG en producción vs desarrollo (H2.2).
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app/create-app.ts';
import type { Pool } from '../../src/shared/db.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Debug mode & production error safety (H2.2)', () => {
  it('hides internal error details in production even when debug=true is passed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const failingPool = {
      query: vi.fn().mockRejectedValue(new Error('sensitive postgres password error')),
    } as unknown as Pool;

    const prodApp = createApp({ pool: failingPool, isProduction: true, debug: true });
    const prodRes = await request(prodApp).get('/api/health');

    expect(prodRes.status).toBe(500);
    expect(prodRes.body).toEqual({ error: 'Error interno del servidor' });
    expect(prodRes.headers['x-powered-by']).toBeUndefined();

    const badJsonRes = await request(prodApp)
      .post('/api/products')
      .set('Content-Type', 'application/json')
      .send('{invalid json');
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.body).toEqual({ error: 'JSON no válido' });
  });

  it('includes debug error context only outside production when debug=true', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const failingPool = {
      query: vi.fn().mockRejectedValue(new Error('database connection refused')),
    } as unknown as Pool;

    const devApp = createApp({ pool: failingPool, isProduction: false, debug: true });
    const devRes = await request(devApp).get('/api/health');

    expect(devRes.status).toBe(500);
    expect(devRes.body).toEqual({
      error: 'Error interno del servidor',
      debug: { name: 'Error', message: 'database connection refused' },
    });
  });
});
