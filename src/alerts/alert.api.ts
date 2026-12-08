// Cliente HTTP del frontend para la funcionalidad "alerts".
import { request } from '../shared/http-client.ts';
import type { Alert, AlertInput, AlertUpdateInput } from './alert.model.ts';

export const alertApi = {
  list: (onlyPending = false) => request<Alert[]>(onlyPending ? '/alerts?pending=true' : '/alerts'),
  findById: (id: number) => request<Alert>(`/alerts/${id}`),
  create: (input: AlertInput) =>
    request<Alert>('/alerts', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: number, input: AlertUpdateInput) =>
    request<Alert>(`/alerts/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  remove: (id: number) => request<void>(`/alerts/${id}`, { method: 'DELETE' }),
};
