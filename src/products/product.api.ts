// Cliente HTTP del frontend para la funcionalidad "products".
import { request } from '../shared/http-client.ts';
import type {
  PriceReading,
  PriceReadingInput,
  Product,
  ProductInput,
  ProductListQuery,
  ProductPatchInput,
} from './product.model.ts';

export const productApi = {
  list: (filters: Partial<ProductListQuery> = {}) => {
    const params = new URLSearchParams();
    if (filters.category) params.set('category', filters.category);
    if (filters.storeId !== undefined) params.set('storeId', String(filters.storeId));
    if (filters.search) params.set('search', filters.search);
    if (filters.limit !== undefined) params.set('limit', String(filters.limit));
    if (filters.offset !== undefined) params.set('offset', String(filters.offset));
    const query = params.size > 0 ? `?${params.toString()}` : '';
    return request<Product[]>(`/products${query}`);
  },
  findById: (id: number) => request<Product>(`/products/${id}`),
  create: (input: ProductInput) =>
    request<Product>('/products', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: number, input: ProductInput) =>
    request<Product>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  patch: (id: number, input: ProductPatchInput) =>
    request<Product>(`/products/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  remove: (id: number) => request<void>(`/products/${id}`, { method: 'DELETE' }),
  listHistory: (productId: number) => request<PriceReading[]>(`/products/${productId}/history`),
  recordPrice: (productId: number, input: PriceReadingInput) =>
    request<PriceReading>(`/products/${productId}/history`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
