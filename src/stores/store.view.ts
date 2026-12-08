// Vista DOM de la funcionalidad "stores" usando textContent (sin innerHTML para evitar XSS).
import { storeApi } from './store.api.ts';
import type { Store } from './store.model.ts';

export function renderStoreList(container: HTMLElement, stores: Store[]): void {
  if (stores.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'No hay tiendas registradas todavía.';
    container.replaceChildren(empty);
    return;
  }

  const list = document.createElement('ul');
  list.className = 'store-list';

  for (const store of stores) {
    const item = document.createElement('li');
    item.className = 'store-item';

    const name = document.createElement('strong');
    name.textContent = store.name;

    const meta = document.createElement('span');
    meta.textContent = ` · ${store.domain} (${store.countryCode}/${store.currency})`;

    item.append(name, meta);
    list.append(item);
  }

  container.replaceChildren(list);
}

export async function startStoreView(container: HTMLElement): Promise<void> {
  const stores = await storeApi.list();
  renderStoreList(container, stores);
}
