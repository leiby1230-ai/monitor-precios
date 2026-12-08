// Pruebas de integración de la API REST de productos (/api/products) contra PostgreSQL real (base app_test).
// Requisito: la base debe estar corriendo →  docker compose up -d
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

let defaultStoreId = 0;

beforeEach(async () => {
  await pool.query(
    'TRUNCATE product_tags, alerts, price_history, products, tags, stores RESTART IDENTITY CASCADE',
  );
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO stores (name, domain, country_code, currency)
     VALUES ('Amazon US', 'www.amazon.com', 'US', 'USD')
     RETURNING id`,
  );
  defaultStoreId = rows[0]!.id;
});

afterAll(async () => {
  await pool.end();
});

describe('API /api/products', () => {
  it('creates a product with POST and retrieves it with GET list and GET by id', async () => {
    const created = await request(app).post('/api/products').send({
      storeId: defaultStoreId,
      name: 'Teclado Mecánico 75%',
      productUrl: 'https://www.amazon.com/dp/B000KEYB01',
      category: 'Periféricos',
      currentPrice: 89.99,
    });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      id: 1,
      storeId: defaultStoreId,
      name: 'Teclado Mecánico 75%',
      category: 'Periféricos',
      currentPrice: 89.99,
    });

    const list = await request(app).get('/api/products');
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);

    const byId = await request(app).get('/api/products/1');
    expect(byId.status).toBe(200);
    expect(byId.body.productUrl).toBe('https://www.amazon.com/dp/B000KEYB01');
  });

  it('filters products by category, storeId, search, and pagination', async () => {
    await request(app).post('/api/products').send({
      storeId: defaultStoreId,
      name: 'Sony WH-1000XM5',
      productUrl: 'https://www.amazon.com/dp/B000AUDIO1',
      category: 'Audio',
      currentPrice: 349.99,
    });
    await request(app).post('/api/products').send({
      storeId: defaultStoreId,
      name: 'Logitech MX Master 3S',
      productUrl: 'https://www.amazon.com/dp/B000MOUSE1',
      category: 'Periféricos',
      currentPrice: 99.99,
    });

    const byCategory = await request(app).get('/api/products?category=Audio');
    expect(byCategory.status).toBe(200);
    expect(byCategory.body).toHaveLength(1);
    expect(byCategory.body[0].name).toBe('Sony WH-1000XM5');

    const bySearch = await request(app).get('/api/products?search=master');
    expect(bySearch.status).toBe(200);
    expect(bySearch.body).toHaveLength(1);
    expect(bySearch.body[0].name).toBe('Logitech MX Master 3S');

    const paginated = await request(app).get(`/api/products?storeId=${defaultStoreId}&limit=1&offset=1`);
    expect(paginated.status).toBe(200);
    expect(paginated.body).toHaveLength(1);
  });

  it('replaces a product with PUT and partially updates with PATCH', async () => {
    await request(app).post('/api/products').send({
      storeId: defaultStoreId,
      name: 'Monitor 24 pulgadas',
      productUrl: 'https://www.amazon.com/dp/B000MON024',
      category: 'Computación',
      currentPrice: 179.99,
    });

    const putRes = await request(app).put('/api/products/1').send({
      storeId: defaultStoreId,
      name: 'Monitor 27 pulgadas QHD',
      productUrl: 'https://www.amazon.com/dp/B000MON027',
      category: 'Computación',
      currentPrice: 259.5,
    });
    expect(putRes.status).toBe(200);
    expect(putRes.body).toMatchObject({
      id: 1,
      name: 'Monitor 27 pulgadas QHD',
      productUrl: 'https://www.amazon.com/dp/B000MON027',
      currentPrice: 259.5,
    });

    const patchRes = await request(app).patch('/api/products/1').send({
      currentPrice: 229.0,
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body).toMatchObject({
      id: 1,
      name: 'Monitor 27 pulgadas QHD',
      category: 'Computación',
      currentPrice: 229.0,
    });

    const emptyPatch = await request(app).patch('/api/products/1').send({});
    expect(emptyPatch.status).toBe(400);
  });

  it('deletes a product with DELETE and returns 404 afterwards', async () => {
    await request(app).post('/api/products').send({
      storeId: defaultStoreId,
      name: 'Webcam Full HD',
      productUrl: 'https://www.amazon.com/dp/B000WEBCAM',
      category: 'Periféricos',
      currentPrice: 49.99,
    });

    const deleted = await request(app).delete('/api/products/1');
    expect(deleted.status).toBe(204);

    expect((await request(app).get('/api/products/1')).status).toBe(404);
    expect((await request(app).delete('/api/products/1')).status).toBe(404);
  });

  it('validates errors: 400 on invalid input/id, 404 on unknown id, 409 on duplicate URL', async () => {
    expect((await request(app).get('/api/products/abc')).status).toBe(400);
    expect((await request(app).get('/api/products/9999')).status).toBe(404);

    const badStore = await request(app).post('/api/products').send({
      storeId: 9999,
      name: 'Sin tienda',
      productUrl: 'https://www.amazon.com/dp/B000NOSTOR',
      category: 'Audio',
      currentPrice: 25,
    });
    expect(badStore.status).toBe(400);

    await request(app).post('/api/products').send({
      storeId: defaultStoreId,
      name: 'Original',
      productUrl: 'https://www.amazon.com/dp/B000DUPURL',
      category: 'Audio',
      currentPrice: 40,
    });
    const duplicate = await request(app).post('/api/products').send({
      storeId: defaultStoreId,
      name: 'Duplicado',
      productUrl: 'https://www.amazon.com/dp/B000DUPURL',
      category: 'Audio',
      currentPrice: 45,
    });
    expect(duplicate.status).toBe(409);
  });

  it('prevents SQL injection in product name and search query', async () => {
    const malicious = "Laptop'); DROP TABLE products; --";
    const created = await request(app).post('/api/products').send({
      storeId: defaultStoreId,
      name: malicious,
      productUrl: 'https://www.amazon.com/dp/B000SQLINJ',
      category: 'Computación',
      currentPrice: 799.99,
    });
    expect(created.status).toBe(201);
    expect(created.body.name).toBe(malicious);

    const search = await request(app).get(`/api/products?search=${encodeURIComponent("' OR 1=1 --")}`);
    expect(search.status).toBe(200);
    expect(search.body).toEqual([]);

    const all = await request(app).get('/api/products');
    expect(all.body).toHaveLength(1);
  });
});
