// Repositorio SQL de "stores": todas las consultas son escritas a mano y parametrizadas ($1, $2...).
import type { Pool } from '../shared/db.ts';
import type { Store, StoreInput } from './store.model.ts';

type StoreRow = {
  id: number;
  name: string;
  domain: string;
  country_code: string;
  currency: string;
  created_at: Date;
};

const COLUMNS = 'id, name, domain, country_code, currency, created_at';

function toStore(row: StoreRow): Store {
  return {
    id: row.id,
    name: row.name,
    domain: row.domain,
    countryCode: row.country_code,
    currency: row.currency,
    createdAt: row.created_at.toISOString(),
  };
}

export function createStoreRepository(pool: Pool) {
  return {
    async list(): Promise<Store[]> {
      const { rows } = await pool.query<StoreRow>(
        `SELECT ${COLUMNS} FROM stores ORDER BY name ASC, id ASC LIMIT 200`,
      );
      return rows.map(toStore);
    },

    async findById(id: number): Promise<Store | null> {
      const { rows } = await pool.query<StoreRow>(`SELECT ${COLUMNS} FROM stores WHERE id = $1`, [id]);
      const row = rows[0];
      return row ? toStore(row) : null;
    },

    async create(input: StoreInput): Promise<Store> {
      const { rows } = await pool.query<StoreRow>(
        `INSERT INTO stores (name, domain, country_code, currency)
         VALUES ($1, $2, $3, $4)
         RETURNING ${COLUMNS}`,
        [input.name, input.domain, input.countryCode, input.currency],
      );
      return toStore(rows[0]!);
    },

    async update(id: number, input: StoreInput): Promise<Store | null> {
      const { rows } = await pool.query<StoreRow>(
        `UPDATE stores
         SET name = $2, domain = $3, country_code = $4, currency = $5
         WHERE id = $1
         RETURNING ${COLUMNS}`,
        [id, input.name, input.domain, input.countryCode, input.currency],
      );
      const row = rows[0];
      return row ? toStore(row) : null;
    },

    async remove(id: number): Promise<boolean> {
      const result = await pool.query('DELETE FROM stores WHERE id = $1', [id]);
      return (result.rowCount ?? 0) > 0;
    },
  };
}

export type StoreRepository = ReturnType<typeof createStoreRepository>;
