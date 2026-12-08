// Pruebas unitarias de los esquemas Zod y tipos estrictos de stores, products y alerts.
import { describe, expect, it } from 'vitest';
import { AlertInput, AlertUpdateInput } from '../../src/alerts/alert.model.ts';
import {
  PriceReadingInput,
  ProductInput,
  ProductListQuery,
  ProductPatchInput,
} from '../../src/products/product.model.ts';
import { StoreInput } from '../../src/stores/store.model.ts';

describe('StoreInput', () => {
  it('normalizes countryCode and currency defaults', () => {
    const parsed = StoreInput.parse({
      name: '  Amazon US  ',
      domain: 'www.amazon.com',
      countryCode: 'us',
      currency: 'usd',
    });
    expect(parsed).toEqual({
      name: 'Amazon US',
      domain: 'www.amazon.com',
      countryCode: 'US',
      currency: 'USD',
    });
  });

  it('rejects invalid currency codes', () => {
    const result = StoreInput.safeParse({
      name: 'Store',
      domain: 'example.com',
      currency: 'US',
    });
    expect(result.success).toBe(false);
  });
});

describe('ProductInput and PriceReadingInput', () => {
  it('accepts valid product input', () => {
    const parsed = ProductInput.parse({
      storeId: 1,
      name: 'Sony WH-1000XM5',
      productUrl: 'https://www.amazon.com/dp/B09XS7JWHH',
      category: 'Audio',
      currentPrice: 349.99,
    });
    expect(parsed.currentPrice).toBe(349.99);
  });

  it('rejects non-http URLs and non-positive prices', () => {
    expect(
      ProductInput.safeParse({
        storeId: 1,
        name: 'Item',
        productUrl: 'ftp://example.com/item',
        category: 'Audio',
        currentPrice: 10,
      }).success,
    ).toBe(false);

    expect(PriceReadingInput.safeParse({ price: 0 }).success).toBe(false);
  });

  it('validates partial PATCH payloads and list query defaults', () => {
    expect(ProductPatchInput.parse({ currentPrice: 129.99 })).toEqual({ currentPrice: 129.99 });
    expect(ProductPatchInput.safeParse({}).success).toBe(false);

    expect(ProductListQuery.parse({})).toEqual({ limit: 200, offset: 0 });
    expect(ProductListQuery.parse({ storeId: '2', limit: '25', offset: '5' })).toEqual({
      storeId: 2,
      limit: 25,
      offset: 5,
    });
  });
});

describe('AlertInput and AlertUpdateInput', () => {
  it('validates alert creation and update payloads', () => {
    const created = AlertInput.parse({
      productId: 42,
      userEmail: 'buyer@precioalerta.test',
      targetPrice: 199.5,
    });
    expect(created.targetPrice).toBe(199.5);

    const updated = AlertUpdateInput.parse({ targetPrice: 175 });
    expect(updated).toEqual({ targetPrice: 175, triggered: false });
  });

  it('rejects malformed email addresses', () => {
    expect(
      AlertInput.safeParse({
        productId: 1,
        userEmail: 'not-an-email',
        targetPrice: 50,
      }).success,
    ).toBe(false);
  });
});
