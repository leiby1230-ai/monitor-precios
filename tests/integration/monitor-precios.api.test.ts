// Pruebas de integración para las funcionalidades de PrecioAlerta: /api/stores, /api/products y /api/alerts.
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app/create-app.ts';
import { createPool } from '../../src/shared/db.ts';

try {
  process.loadEnvFile('.env');
} catch {
  // En CI no hay .env.
}

const pool = createPool(process.env.TEST_DATABASE_URL!);
const app = createApp({ pool });

beforeEach(async () => {
  await pool.query('TRUNCATE product_tags, alerts, price_history, products, tags, stores RESTART IDENTITY CASCADE');
});

afterAll(async () => {
  await pool.end();
});

describe('API PrecioAlerta (/api/stores, /api/products, /api/alerts)', () => {
  it('creates a store, a product with price history, and an alert', async () => {
    const storeRes = await request(app).post('/api/stores').send({
      name: 'Amazon US',
      domain: 'www.amazon.com',
      countryCode: 'US',
      currency: 'USD',
    });
    expect(storeRes.status).toBe(201);
    expect(storeRes.body).toMatchObject({ id: 1, name: 'Amazon US', currency: 'USD' });

    const productRes = await request(app).post('/api/products').send({
      storeId: 1,
      name: 'Monitor 27 pulgadas',
      productUrl: 'https://www.amazon.com/dp/monitor-27',
      category: 'Computación',
      currentPrice: 299.99,
    });
    expect(productRes.status).toBe(201);
    expect(productRes.body).toMatchObject({ id: 1, storeId: 1, currentPrice: 299.99 });

    const readingRes = await request(app).post('/api/products/1/history').send({ price: 249.5 });
    expect(readingRes.status).toBe(201);
    expect(readingRes.body).toMatchObject({ productId: 1, price: 249.5 });

    const historyRes = await request(app).get('/api/products/1/history');
    expect(historyRes.status).toBe(200);
    expect(historyRes.body).toHaveLength(1);

    const alertRes = await request(app).post('/api/alerts').send({
      productId: 1,
      userEmail: 'leiby@precioalerta.test',
      targetPrice: 220,
    });
    expect(alertRes.status).toBe(201);
    expect(alertRes.body).toMatchObject({ id: 1, productId: 1, triggered: false, triggeredAt: null });

    const triggeredRes = await request(app)
      .put('/api/alerts/1')
      .send({ targetPrice: 220, triggered: true });
    expect(triggeredRes.status).toBe(200);
    expect(triggeredRes.body.triggered).toBe(true);
    expect(triggeredRes.body.triggeredAt).not.toBeNull();
  });

  it('rejects invalid payloads with 400 and duplicate stores with 409', async () => {
    const invalidProduct = await request(app).post('/api/products').send({
      storeId: 1,
      name: '',
      productUrl: 'invalid-url',
      category: 'Audio',
      currentPrice: -10,
    });
    expect(invalidProduct.status).toBe(400);

    await request(app).post('/api/stores').send({ name: 'Best Buy', domain: 'www.bestbuy.com' });
    const duplicate = await request(app)
      .post('/api/stores')
      .send({ name: 'Best Buy', domain: 'www.bestbuy.com' });
    expect(duplicate.status).toBe(409);
  });
});
