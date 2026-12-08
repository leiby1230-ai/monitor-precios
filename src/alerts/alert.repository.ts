// Repositorio SQL de "alerts": consultas escritas a mano y parametrizadas ($1, $2...).
import type { Pool } from '../shared/db.ts';
import type { Alert, AlertInput, AlertUpdateInput } from './alert.model.ts';

type AlertRow = {
  id: number;
  product_id: number;
  user_email: string;
  target_price: string;
  triggered: boolean;
  triggered_at: Date | null;
  created_at: Date;
};

const COLUMNS = 'id, product_id, user_email, target_price, triggered, triggered_at, created_at';

function toAlert(row: AlertRow): Alert {
  return {
    id: row.id,
    productId: row.product_id,
    userEmail: row.user_email,
    targetPrice: Number(row.target_price),
    triggered: row.triggered,
    triggeredAt: row.triggered_at ? row.triggered_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
  };
}

export function createAlertRepository(pool: Pool) {
  return {
    async list(onlyPending = false): Promise<Alert[]> {
      const { rows } = onlyPending
        ? await pool.query<AlertRow>(
            `SELECT ${COLUMNS} FROM alerts WHERE triggered = false ORDER BY created_at DESC, id DESC LIMIT 200`,
          )
        : await pool.query<AlertRow>(
            `SELECT ${COLUMNS} FROM alerts ORDER BY created_at DESC, id DESC LIMIT 200`,
          );
      return rows.map(toAlert);
    },

    async findById(id: number): Promise<Alert | null> {
      const { rows } = await pool.query<AlertRow>(`SELECT ${COLUMNS} FROM alerts WHERE id = $1`, [id]);
      const row = rows[0];
      return row ? toAlert(row) : null;
    },

    async create(input: AlertInput): Promise<Alert> {
      const { rows } = await pool.query<AlertRow>(
        `INSERT INTO alerts (product_id, user_email, target_price)
         VALUES ($1, $2, $3)
         RETURNING ${COLUMNS}`,
        [input.productId, input.userEmail, input.targetPrice],
      );
      return toAlert(rows[0]!);
    },

    async update(id: number, input: AlertUpdateInput): Promise<Alert | null> {
      const { rows } = await pool.query<AlertRow>(
        `UPDATE alerts
         SET target_price = $2,
             triggered = $3,
             triggered_at = CASE WHEN $3 THEN COALESCE(triggered_at, now()) ELSE NULL END
         WHERE id = $1
         RETURNING ${COLUMNS}`,
        [id, input.targetPrice, input.triggered],
      );
      const row = rows[0];
      return row ? toAlert(row) : null;
    },

    async remove(id: number): Promise<boolean> {
      const result = await pool.query('DELETE FROM alerts WHERE id = $1', [id]);
      return (result.rowCount ?? 0) > 0;
    },
  };
}

export type AlertRepository = ReturnType<typeof createAlertRepository>;
