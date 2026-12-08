// Cliente HTTP del frontend para la funcionalidad "products".
import { request } from '../shared/http-client.ts';
import type { PriceReading, PriceReadingInput, Product, ProductInput } from './product.model.ts';

export const productApi = {
  list: (category?: string) => {
    const query = category ? `?category=${encodeURIComponent(category)}` : '';
    return request<Product[]>(`/products${query}`);
  },
  findById: (id: number) => request<Product>(`/products/${id}`),
  create: (input: ProductInput) =>
    request<Product>('/products', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: number, input: ProductInput) =>
    request<Product>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  remove: (id: number) => request<void>(`/products/${id}`, { method: 'DELETE' }),
  listHistory: (productId: number) => request<PriceReading[]>(`/products/${productId}/history`),
  recordPrice: (productId: number, input: PriceReadingInput) =>
    request<PriceReading>(`/products/${productId}/history`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
