// Datos de prueba para Monitor de Precios (PrecioAlerta · historia H10.3).
// Ejecuta: npm run seed
//
// Inserta 10.000 registros principales (2.000 products, 6.000 price_history y 2.000 alerts),
// además de stores, tags y product_tags, usando generate_series en PostgreSQL para que sea
// rápido e idempotente (ON CONFLICT DO NOTHING).
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const PRODUCTS_COUNT = 2_000;
const HISTORY_PER_PRODUCT = 3; // 2.000 * 3 = 6.000 lecturas en price_history
const ALERTS_COUNT = 2_000;
const TAGS_PER_PRODUCT = 2; // 2.000 * 2 = 4.000 asignaciones en product_tags

export interface SeedSummary {
  inserted: {
    stores: number;
    tags: number;
    products: number;
    priceHistory: number;
    alerts: number;
    productTags: number;
  };
  totals: {
    stores: number;
    tags: number;
    products: number;
    priceHistory: number;
    alerts: number;
    productTags: number;
  };
  durationMs: number;
}

interface CountRow {
  stores: string;
  tags: string;
  products: string;
  price_history: string;
  alerts: string;
  product_tags: string;
}

export async function seed(databaseUrl: string): Promise<SeedSummary> {
  const startedAt = Date.now();
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    await client.query('BEGIN');

    // 1. Tiendas base (6 registros)
    const storesResult = await client.query(
      `INSERT INTO stores (name, domain, country_code, currency)
       VALUES
         ('Amazon US', 'www.amazon.com', 'US', 'USD'),
         ('Best Buy', 'www.bestbuy.com', 'US', 'USD'),
         ('Newegg', 'www.newegg.com', 'US', 'USD'),
         ('Walmart', 'www.walmart.com', 'US', 'USD'),
         ('Target', 'www.target.com', 'US', 'USD'),
         ('Mercado Libre', 'www.mercadolibre.com', 'VE', 'USD')
       ON CONFLICT DO NOTHING`,
    );

    // 2. Etiquetas base (8 registros)
    const tagsResult = await client.query(
      `INSERT INTO tags (name, slug, color)
       VALUES
         ('Oferta', 'oferta', '#16a34a'),
         ('Mínimo histórico', 'minimo-historico', '#2563eb'),
         ('Tecnología', 'tecnologia', '#4f46e5'),
         ('Gaming', 'gaming', '#9333ea'),
         ('Hogar', 'hogar', '#d97706'),
         ('Destacado', 'destacado', '#dc2626'),
         ('Bajada reciente', 'bajada-reciente', '#0891b2'),
         ('Envío gratis', 'envio-gratis', '#059669')
       ON CONFLICT DO NOTHING`,
    );

    // 3. Productos (2.000 registros generados con generate_series)
    const productsResult = await client.query(
      `WITH ordered_stores AS (
         SELECT id, domain, row_number() OVER (ORDER BY id) AS rn, count(*) OVER () AS total
         FROM stores
       ),
       categories AS (
         SELECT ARRAY[
           'Tecnología',
           'Audio',
           'Computación',
           'Gaming',
           'Hogar',
           'Fotografía',
           'Periféricos',
           'Accesorios'
         ] AS items
       )
       INSERT INTO products (store_id, name, product_url, category, current_price, created_at, updated_at)
       SELECT
         s.id,
         'Producto PrecioAlerta #' || lpad(n::text, 4, '0'),
         'https://' || s.domain || '/dp/pa-' || lpad(n::text, 5, '0'),
         c.items[((n - 1) % array_length(c.items, 1)) + 1],
         round((19.99 + ((n * 17) % 1480) + ((n % 99) / 100.0))::numeric, 2),
         TIMESTAMPTZ '2026-09-01 00:00:00+00' + ((n % 60) || ' days')::interval,
         TIMESTAMPTZ '2026-11-15 00:00:00+00' - ((n % 48) || ' hours')::interval
       FROM generate_series(1, $1::int) AS n
       CROSS JOIN categories AS c
       JOIN ordered_stores AS s
         ON s.rn = ((n - 1) % s.total) + 1
       ON CONFLICT (product_url) DO NOTHING`,
      [PRODUCTS_COUNT],
    );

    // 4. Histórico de precios (6.000 registros: 3 lecturas por producto usando generate_series)
    const historyResult = await client.query(
      `WITH seeded_products AS (
         SELECT
           id,
           current_price,
           row_number() OVER (ORDER BY product_url) AS rn
         FROM products
         WHERE product_url LIKE 'https://%/dp/pa-%'
         ORDER BY product_url
         LIMIT $1::int
       ),
       candidates AS (
         SELECT
           sp.id AS product_id,
           CASE step
             WHEN 1 THEN greatest(1.00, round((sp.current_price * 1.15)::numeric, 2))
             WHEN 2 THEN greatest(1.00, round((sp.current_price * (0.92 + ((sp.rn % 15) * 0.01)))::numeric, 2))
             ELSE sp.current_price
           END AS price,
           TIMESTAMPTZ '2026-11-15 12:00:00+00'
             - (((3 - step) * 30) || ' days')::interval
             - ((sp.rn % 24) || ' hours')::interval AS recorded_at
         FROM seeded_products AS sp
         CROSS JOIN generate_series(1, $2::int) AS step
       )
       INSERT INTO price_history (product_id, price, recorded_at)
       SELECT c.product_id, c.price, c.recorded_at
       FROM candidates AS c
       WHERE NOT EXISTS (
         SELECT 1
         FROM price_history AS ph
         WHERE ph.product_id = c.product_id
           AND ph.recorded_at = c.recorded_at
       )
       ON CONFLICT DO NOTHING`,
      [PRODUCTS_COUNT, HISTORY_PER_PRODUCT],
    );

    // 5. Alertas por umbral (2.000 registros: 1 alerta por producto usando generate_series)
    const alertsResult = await client.query(
      `WITH seeded_products AS (
         SELECT
           id,
           current_price,
           row_number() OVER (ORDER BY product_url) AS rn
         FROM products
         WHERE product_url LIKE 'https://%/dp/pa-%'
         ORDER BY product_url
         LIMIT $1::int
       ),
       candidates AS (
         SELECT
           sp.id AS product_id,
           'usuario' || ((n - 1) % 200 + 1) || '@precioalerta.test' AS user_email,
           CASE
             WHEN n % 4 = 0 THEN round((sp.current_price * 1.05)::numeric, 2)
             ELSE greatest(1.00, round((sp.current_price * 0.85)::numeric, 2))
           END AS target_price,
           (n % 4 = 0) AS triggered,
           CASE
             WHEN n % 4 = 0 THEN TIMESTAMPTZ '2026-11-15 12:00:00+00' - ((n % 72) || ' hours')::interval
             ELSE NULL
           END AS triggered_at,
           TIMESTAMPTZ '2026-10-01 00:00:00+00' + ((n % 30) || ' days')::interval AS created_at
         FROM generate_series(1, $1::int) AS n
         JOIN seeded_products AS sp
           ON sp.rn = n
       )
       INSERT INTO alerts (product_id, user_email, target_price, triggered, triggered_at, created_at)
       SELECT c.product_id, c.user_email, c.target_price, c.triggered, c.triggered_at, c.created_at
       FROM candidates AS c
       WHERE NOT EXISTS (
         SELECT 1
         FROM alerts AS a
         WHERE a.product_id = c.product_id
           AND a.user_email = c.user_email
       )
       ON CONFLICT DO NOTHING`,
      [ALERTS_COUNT],
    );

    // 6. Relación N:M products <-> tags (4.000 asignaciones: 2 etiquetas por producto)
    const productTagsResult = await client.query(
      `WITH seeded_products AS (
         SELECT
           id,
           row_number() OVER (ORDER BY product_url) AS rn
         FROM products
         WHERE product_url LIKE 'https://%/dp/pa-%'
         ORDER BY product_url
         LIMIT $1::int
       ),
       ordered_tags AS (
         SELECT id, row_number() OVER (ORDER BY id) AS rn, count(*) OVER () AS total
         FROM tags
       )
       INSERT INTO product_tags (product_id, tag_id, assigned_at)
       SELECT
         sp.id,
         t.id,
         TIMESTAMPTZ '2026-11-01 00:00:00+00' + ((sp.rn % 14) || ' days')::interval
       FROM seeded_products AS sp
       CROSS JOIN generate_series(0, $2::int - 1) AS tag_offset
       JOIN ordered_tags AS t
         ON t.rn = (((sp.rn - 1) + tag_offset * 3) % t.total) + 1
       ON CONFLICT (product_id, tag_id) DO NOTHING`,
      [PRODUCTS_COUNT, TAGS_PER_PRODUCT],
    );

    const { rows } = await client.query<CountRow>(
      `SELECT
         (SELECT count(*) FROM stores) AS stores,
         (SELECT count(*) FROM tags) AS tags,
         (SELECT count(*) FROM products) AS products,
         (SELECT count(*) FROM price_history) AS price_history,
         (SELECT count(*) FROM alerts) AS alerts,
         (SELECT count(*) FROM product_tags) AS product_tags`,
    );

    await client.query('COMMIT');

    const counts = rows[0];
    return {
      inserted: {
        stores: storesResult.rowCount ?? 0,
        tags: tagsResult.rowCount ?? 0,
        products: productsResult.rowCount ?? 0,
        priceHistory: historyResult.rowCount ?? 0,
        alerts: alertsResult.rowCount ?? 0,
        productTags: productTagsResult.rowCount ?? 0,
      },
      totals: {
        stores: Number(counts.stores),
        tags: Number(counts.tags),
        products: Number(counts.products),
        priceHistory: Number(counts.price_history),
        alerts: Number(counts.alerts),
        productTags: Number(counts.product_tags),
      },
      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('Falta DATABASE_URL. Copia .env.example a .env.');
    process.exit(1);
  }

  try {
    const result = await seed(url);
    const coreTotal = result.totals.products + result.totals.priceHistory + result.totals.alerts;
    console.log(
      [
        `Seed completado en ${result.durationMs} ms.`,
        `Insertados esta ejecución -> stores: ${result.inserted.stores}, tags: ${result.inserted.tags}, products: ${result.inserted.products}, price_history: ${result.inserted.priceHistory}, alerts: ${result.inserted.alerts}, product_tags: ${result.inserted.productTags}`,
        `Totales en BD -> stores: ${result.totals.stores}, tags: ${result.totals.tags}, products: ${result.totals.products}, price_history: ${result.totals.priceHistory}, alerts: ${result.totals.alerts}, product_tags: ${result.totals.productTags} (core: ${coreTotal.toLocaleString('es-VE')} registros)`,
      ].join('\n'),
    );
  } catch (error) {
    console.error('No se pudieron cargar los datos:', (error as Error).message);
    process.exit(1);
  }
}
