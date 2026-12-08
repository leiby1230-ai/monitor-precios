// Modelo de la funcionalidad "stores": tipos estrictos y esquemas Zod compartidos entre API y frontend.
import { z } from 'zod';

/** Datos requeridos para crear o actualizar una tienda monitoreada. */
export const StoreInput = z.object({
  name: z.string().trim().min(1, 'Store name is required').max(120, 'Maximum 120 characters'),
  domain: z.string().trim().min(3, 'Store domain is required').max(255, 'Maximum 255 characters'),
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'Country code must be 2 uppercase letters (ISO 3166-1)')
    .default('US'),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'Currency must be 3 uppercase letters (ISO 4217)')
    .default('USD'),
});

export type StoreInput = z.infer<typeof StoreInput>;

/** Representación de una tienda devuelta por la API. */
export type Store = {
  id: number;
  name: string;
  domain: string;
  countryCode: string;
  currency: string;
  createdAt: string;
};
