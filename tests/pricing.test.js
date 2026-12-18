import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hasBulkTier, resolveUnitPrice, roundNaira, toKobo } from '../shared/pricing.js';

describe('resolveUnitPrice', () => {
  const offer = { price: 1000, bulk_price: 800, bulk_min_quantity: 10 };

  it('charges retail below the wholesale minimum', () => {
    assert.deepEqual(resolveUnitPrice(offer, 9), { unitPrice: 1000, isBulk: false });
  });

  it('applies the wholesale price at and above the minimum', () => {
    assert.deepEqual(resolveUnitPrice(offer, 10), { unitPrice: 800, isBulk: true });
    assert.deepEqual(resolveUnitPrice(offer, 250), { unitPrice: 800, isBulk: true });
  });

  it('ignores incomplete or invalid tiers', () => {
    assert.equal(resolveUnitPrice({ price: 1000, bulk_price: null, bulk_min_quantity: 10 }, 50).unitPrice, 1000);
    assert.equal(resolveUnitPrice({ price: 1000, bulk_price: 800, bulk_min_quantity: null }, 50).unitPrice, 1000);
    assert.equal(resolveUnitPrice({ price: 1000, bulk_price: 0, bulk_min_quantity: 10 }, 50).unitPrice, 1000);
    assert.equal(resolveUnitPrice({ price: 1000, bulk_price: 800, bulk_min_quantity: 1 }, 50).unitPrice, 1000);
  });

  it('accepts numeric strings as returned by Postgres numeric columns', () => {
    assert.deepEqual(resolveUnitPrice({ price: '1200.50', bulk_price: '999.99', bulk_min_quantity: 5 }, 5), { unitPrice: 999.99, isBulk: true });
  });

  it('rejects offers without a valid price', () => {
    assert.throws(() => resolveUnitPrice({ price: null }, 1));
    assert.throws(() => resolveUnitPrice({ price: -5 }, 1));
  });
});

describe('money helpers', () => {
  it('rounds to kobo precision and converts to integer kobo', () => {
    assert.equal(roundNaira(0.1 + 0.2), 0.3);
    assert.equal(toKobo(1234.56), 123456);
    assert.equal(toKobo(0.1 + 0.2), 30);
  });

  it('detects bulk tiers', () => {
    assert.equal(hasBulkTier({ bulk_price: 10, bulk_min_quantity: 2 }), true);
    assert.equal(hasBulkTier({}), false);
  });
});
