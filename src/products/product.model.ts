// Modelo de la funcionalidad "products": tipos estrictos y validación Zod para productos e histórico de precios.
import { z } from 'zod';

/** Datos enviados para crear o actualizar un producto monitoreado. */
export const ProductInput = z.object({
  storeId: z.number().int().positive('Store id must be a positive integer'),
  name: z.string().trim().min(1, 'Product name is required').max(200, 'Maximum 200 characters'),
  productUrl: z
    .string()
    .trim()
    .url('Product URL must be valid')
    .refine((value) => /^https?:\/\//.test(value), 'Product URL must start with http:// or https://'),
  category: z.string().trim().min(1, 'Category is required').max(80, 'Maximum 80 characters'),
  currentPrice: z.number().positive('Current price must be greater than zero'),
});

export type ProductInput = z.infer<typeof ProductInput>;

/** Datos parciales enviados en PATCH /api/products/:id (requiere al menos un campo). */
export const ProductPatchInput = ProductInput.partial().refine(
  (data) => Object.keys(data).length > 0,
  'At least one field must be provided to update a product',
);

export type ProductPatchInput = z.infer<typeof ProductPatchInput>;

/** Filtros y paginación admitidos en GET /api/products. */
export const ProductListQuery = z.object({
  category: z.string().trim().min(1).max(80).optional(),
  storeId: z.coerce.number().int().positive().optional(),
  search: z.string().trim().min(1).max(120).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
  offset: z.coerce.number().int().min(0).default(0),
});

export type ProductListQuery = z.infer<typeof ProductListQuery>;

/** Datos para registrar una nueva lectura de precio en el histórico. */
export const PriceReadingInput = z.object({
  price: z.number().positive('Price must be greater than zero'),
});

export type PriceReadingInput = z.infer<typeof PriceReadingInput>;

/** Producto devuelto por la API. */
export type Product = {
  id: number;
  storeId: number;
  name: string;
  productUrl: string;
  category: string;
  currentPrice: number;
  createdAt: string;
  updatedAt: string;
};

/** Punto histórico de precio de un producto. */
export type PriceReading = {
  id: number;
  productId: number;
  price: number;
  recordedAt: string;
};
