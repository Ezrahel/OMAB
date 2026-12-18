import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildQuote, parseCartItems, parseFulfilment, parseShippingAddress } from '../server/services/checkout.js';
import { DELIVERY_FEE_NGN } from '../shared/pricing.js';

const ids = {
  inv1: '11111111-1111-4111-8111-111111111111',
  inv2: '22222222-2222-4222-8222-222222222222',
  prod1: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  prod2: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  pharmacyA: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  pharmacyB: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
};

const row = (overrides = {}) => ({
  id: ids.inv1,
  pharmacy_id: ids.pharmacyA,
  product_id: ids.prod1,
  stock_level: 100,
  is_available: true,
  price: '1000.00',
  bulk_price: null,
  bulk_min_quantity: null,
  product: { id: ids.prod1, name: 'Paracetamol', type: 'otc' },
  pharmacy: { id: ids.pharmacyA, status: 'approved' },
  ...overrides,
});

describe('parseCartItems', () => {
  it('merges duplicate lines', () => {
    const items = parseCartItems([
      { inventory_id: ids.inv1, product_id: ids.prod1, quantity: 2 },
      { inventory_id: ids.inv1, product_id: ids.prod1, quantity: 3 },
    ]);
    assert.deepEqual(items, [{ inventory_id: ids.inv1, product_id: ids.prod1, quantity: 5 }]);
  });

  it('rejects empty carts, bad ids, and bad quantities', () => {
    assert.throws(() => parseCartItems([]), { status: 400 });
    assert.throws(() => parseCartItems([{ inventory_id: 'x', product_id: ids.prod1, quantity: 1 }]), { status: 400 });
    for (const quantity of [0, -1, 1.5, '2', 10_001]) {
      assert.throws(() => parseCartItems([{ inventory_id: ids.inv1, product_id: ids.prod1, quantity }]), { status: 400 });
    }
  });

  it('rejects a duplicate inventory line pointing at another product', () => {
    assert.throws(() => parseCartItems([
      { inventory_id: ids.inv1, product_id: ids.prod1, quantity: 1 },
      { inventory_id: ids.inv1, product_id: ids.prod2, quantity: 1 },
    ]), { status: 400 });
  });
});

describe('parseShippingAddress', () => {
  it('requires a meaningful address', () => {
    assert.throws(() => parseShippingAddress('  short '), { status: 400 });
    assert.equal(parseShippingAddress('  12 Marina Road, Lagos Island  '), '12 Marina Road, Lagos Island');
  });
});

describe('buildQuote', () => {
  it('prices from the database, never from the client', () => {
    const quote = buildQuote([{ inventory_id: ids.inv1, product_id: ids.prod1, quantity: 3 }], [row()]);
    assert.equal(quote.subtotal, 3000);
    assert.equal(quote.deliveryFee, DELIVERY_FEE_NGN);
    assert.equal(quote.total, 3000 + DELIVERY_FEE_NGN);
    assert.equal(quote.lines[0].unit_price, 1000);
  });

  it('applies the wholesale tier at the minimum quantity', () => {
    const quote = buildQuote(
      [{ inventory_id: ids.inv1, product_id: ids.prod1, quantity: 10 }],
      [row({ bulk_price: '750.00', bulk_min_quantity: 10 })]
    );
    assert.equal(quote.lines[0].unit_price, 750);
    assert.equal(quote.lines[0].is_bulk_price, true);
    assert.equal(quote.subtotal, 7500);
  });

  it('flags prescription-only items', () => {
    const quote = buildQuote(
      [{ inventory_id: ids.inv1, product_id: ids.prod1, quantity: 1 }],
      [row({ product: { id: ids.prod1, name: 'Amoxicillin', type: 'pom' } })]
    );
    assert.equal(quote.requiresPrescription, true);
  });

  it('rejects stale, unavailable, understocked and unapproved items', () => {
    const item = [{ inventory_id: ids.inv1, product_id: ids.prod1, quantity: 5 }];
    assert.throws(() => buildQuote(item, []), { status: 400 });
    assert.throws(() => buildQuote(item, [row({ product_id: ids.prod2 })]), { status: 400 });
    assert.throws(() => buildQuote(item, [row({ is_available: false })]), { status: 400 });
    assert.throws(() => buildQuote(item, [row({ stock_level: 4 })]), /only has 4 units/);
    assert.throws(() => buildQuote(item, [row({ pharmacy: { status: 'pending' } })]), /not currently accepting orders/);
  });

  it('rejects mixed-pharmacy baskets', () => {
    assert.throws(() => buildQuote(
      [
        { inventory_id: ids.inv1, product_id: ids.prod1, quantity: 1 },
        { inventory_id: ids.inv2, product_id: ids.prod2, quantity: 1 },
      ],
      [
        row(),
        row({ id: ids.inv2, product_id: ids.prod2, pharmacy_id: ids.pharmacyB, product: { id: ids.prod2, name: 'B', type: 'otc' } }),
      ]
    ), /one pharmacy/);
  });
});

describe('parseFulfilment', () => {
  it('requires an address for delivery but not for pickup', () => {
    assert.throws(() => parseFulfilment({ fulfillmentMethod: 'delivery', shippingAddress: '' }), { status: 400 });
    assert.deepEqual(parseFulfilment({ fulfillmentMethod: 'pickup' }), { method: 'pickup', address: null, recipient: null });
  });

  it('rejects unknown methods', () => {
    assert.throws(() => parseFulfilment({ fulfillmentMethod: 'drone' }), { status: 400 });
  });

  it('validates and normalises the recipient', () => {
    const { recipient } = parseFulfilment({ fulfillmentMethod: 'pickup', recipient: { name: ' Mama Tolu ', phone: '0803 000 0000' } });
    assert.deepEqual(recipient, { name: 'Mama Tolu', phone: '08030000000' });
    assert.throws(() => parseFulfilment({ fulfillmentMethod: 'pickup', recipient: { name: 'Mama Tolu', phone: '12345' } }), { status: 400 });
    assert.throws(() => parseFulfilment({ fulfillmentMethod: 'pickup', recipient: { name: '', phone: '08030000000' } }), { status: 400 });
  });
});

describe('buildQuote fulfilment', () => {
  it('charges no delivery fee for pickup', () => {
    const quote = buildQuote([{ inventory_id: ids.inv1, product_id: ids.prod1, quantity: 2 }], [row()], 'pickup');
    assert.equal(quote.deliveryFee, 0);
    assert.equal(quote.total, 2000);
  });
});
