// Vista DOM de la funcionalidad "products" usando textContent (sin innerHTML para evitar XSS).
import { productApi } from './product.api.ts';
import type { Product } from './product.model.ts';

export function renderProductList(container: HTMLElement, products: Product[]): void {
  if (products.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'No hay productos monitoreados todavía.';
    container.replaceChildren(empty);
    return;
  }

  const list = document.createElement('ul');
  list.className = 'product-list';

  for (const product of products) {
    const item = document.createElement('li');
    item.className = 'product-item';

    const title = document.createElement('strong');
    title.textContent = product.name;

    const details = document.createElement('span');
    details.textContent = ` · ${product.category} · $${product.currentPrice.toFixed(2)}`;

    item.append(title, details);
    list.append(item);
  }

  container.replaceChildren(list);
}

export async function startProductView(container: HTMLElement, category?: string): Promise<void> {
  const products = await productApi.list(category ? { category } : {});
  renderProductList(container, products);
}
