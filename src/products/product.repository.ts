// Repositorio SQL de "products" y su histórico de precios (consultas parametrizadas a mano).
import type { Pool } from '../shared/db.ts';
import type { PriceReading, PriceReadingInput, Product, ProductInput } from './product.model.ts';

type ProductRow = {
  id: number;
  store_id: number;
  name: string;
  product_url: string;
  category: string;
  current_price: string;
  created_at: Date;
  updated_at: Date;
};

type PriceReadingRow = {
  id: number;
  product_id: number;
  price: string;
  recorded_at: Date;
};

const PRODUCT_COLUMNS =
  'id, store_id, name, product_url, category, current_price, created_at, updated_at';

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    storeId: row.store_id,
    name: row.name,
    productUrl: row.product_url,
    category: row.category,
    currentPrice: Number(row.current_price),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function toPriceReading(row: PriceReadingRow): PriceReading {
  return {
    id: row.id,
    productId: row.product_id,
    price: Number(row.price),
    recordedAt: row.recorded_at.toISOString(),
  };
}

export function createProductRepository(pool: Pool) {
  return {
    async list(category?: string): Promise<Product[]> {
      if (category) {
        const { rows } = await pool.query<ProductRow>(
          `SELECT ${PRODUCT_COLUMNS}
           FROM products
           WHERE category = $1
           ORDER BY updated_at DESC, id DESC
           LIMIT 200`,
          [category],
        );
        return rows.map(toProduct);
      }
      const { rows } = await pool.query<ProductRow>(
        `SELECT ${PRODUCT_COLUMNS}
         FROM products
         ORDER BY updated_at DESC, id DESC
         LIMIT 200`,
      );
      return rows.map(toProduct);
    },

    async findById(id: number): Promise<Product | null> {
      const { rows } = await pool.query<ProductRow>(
        `SELECT ${PRODUCT_COLUMNS} FROM products WHERE id = $1`,
        [id],
      );
      const row = rows[0];
      return row ? toProduct(row) : null;
    },

    async create(input: ProductInput): Promise<Product> {
      const { rows } = await pool.query<ProductRow>(
        `INSERT INTO products (store_id, name, product_url, category, current_price)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${PRODUCT_COLUMNS}`,
        [input.storeId, input.name, input.productUrl, input.category, input.currentPrice],
      );
      return toProduct(rows[0]!);
    },

    async update(id: number, input: ProductInput): Promise<Product | null> {
      const { rows } = await pool.query<ProductRow>(
        `UPDATE products
         SET store_id = $2, name = $3, product_url = $4, category = $5, current_price = $6, updated_at = now()
         WHERE id = $1
         RETURNING ${PRODUCT_COLUMNS}`,
        [id, input.storeId, input.name, input.productUrl, input.category, input.currentPrice],
      );
      const row = rows[0];
      return row ? toProduct(row) : null;
    },

    async remove(id: number): Promise<boolean> {
      const result = await pool.query('DELETE FROM products WHERE id = $1', [id]);
      return (result.rowCount ?? 0) > 0;
    },

    async listPriceHistory(productId: number): Promise<PriceReading[]> {
      const { rows } = await pool.query<PriceReadingRow>(
        `SELECT id, product_id, price, recorded_at
         FROM price_history
         WHERE product_id = $1
         ORDER BY recorded_at DESC, id DESC
         LIMIT 500`,
        [productId],
      );
      return rows.map(toPriceReading);
    },

    async recordPrice(productId: number, input: PriceReadingInput): Promise<PriceReading | null> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const updated = await client.query(
          'UPDATE products SET current_price = $2, updated_at = now() WHERE id = $1',
          [productId, input.price],
        );
        if ((updated.rowCount ?? 0) === 0) {
          await client.query('ROLLBACK');
          return null;
        }
        const { rows } = await client.query<PriceReadingRow>(
          `INSERT INTO price_history (product_id, price)
           VALUES ($1, $2)
           RETURNING id, product_id, price, recorded_at`,
          [productId, input.price],
        );
        await client.query('COMMIT');
        return toPriceReading(rows[0]!);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

export type ProductRepository = ReturnType<typeof createProductRepository>;
