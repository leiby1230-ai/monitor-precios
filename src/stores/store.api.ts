// Cliente HTTP del frontend para la funcionalidad "stores".
import { request } from '../shared/http-client.ts';
import type { Store, StoreInput } from './store.model.ts';

export const storeApi = {
  list: () => request<Store[]>('/stores'),
  findById: (id: number) => request<Store>(`/stores/${id}`),
  create: (input: StoreInput) => request<Store>('/stores', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: number, input: StoreInput) =>
    request<Store>(`/stores/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  remove: (id: number) => request<void>(`/stores/${id}`, { method: 'DELETE' }),
};
