// Modelo de la funcionalidad "alerts": tipos estrictos y validación Zod para alertas de precio.
import { z } from 'zod';

/** Datos enviados para crear una nueva alerta por umbral. */
export const AlertInput = z.object({
  productId: z.number().int().positive('Product id must be a positive integer'),
  userEmail: z
    .string()
    .trim()
    .email('User email must be valid')
    .min(5, 'Minimum 5 characters')
    .max(254, 'Maximum 254 characters'),
  targetPrice: z.number().positive('Target price must be greater than zero'),
});

export type AlertInput = z.infer<typeof AlertInput>;

/** Datos enviados para actualizar el umbral o estado de disparo de una alerta. */
export const AlertUpdateInput = z.object({
  targetPrice: z.number().positive('Target price must be greater than zero'),
  triggered: z.boolean().default(false),
});

export type AlertUpdateInput = z.infer<typeof AlertUpdateInput>;

/** Alerta devuelta por la API. */
export type Alert = {
  id: number;
  productId: number;
  userEmail: string;
  targetPrice: number;
  triggered: boolean;
  triggeredAt: string | null;
  createdAt: string;
};
