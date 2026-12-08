// Vista DOM de la funcionalidad "alerts" usando textContent (sin innerHTML para evitar XSS).
import { alertApi } from './alert.api.ts';
import type { Alert } from './alert.model.ts';

export function renderAlertList(container: HTMLElement, alerts: Alert[]): void {
  if (alerts.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'No hay alertas configuradas todavía.';
    container.replaceChildren(empty);
    return;
  }

  const list = document.createElement('ul');
  list.className = 'alert-list';

  for (const alert of alerts) {
    const item = document.createElement('li');
    item.className = alert.triggered ? 'alert-item triggered' : 'alert-item';

    const summary = document.createElement('strong');
    summary.textContent = `Producto #${alert.productId} · Objetivo $${alert.targetPrice.toFixed(2)}`;

    const status = document.createElement('span');
    status.textContent = alert.triggered ? ' · Disparada' : ' · Activa';

    item.append(summary, status);
    list.append(item);
  }

  container.replaceChildren(list);
}

export async function startAlertView(container: HTMLElement, onlyPending = false): Promise<void> {
  const alerts = await alertApi.list(onlyPending);
  renderAlertList(container, alerts);
}
