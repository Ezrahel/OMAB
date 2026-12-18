import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { assessPayment, isValidWebhookSignature } from '../server/services/paystack.js';
import { emailTemplates, escapeHtml } from '../server/services/emailTemplates.js';
import { canTransitionOrder, isPasswordValid, isPhoneLike, nextOrderStatuses, validateContactRequest, validatePharmacyDocuments } from '../shared/validation.js';

const SECRET = 'sk_test_unit_secret';

describe('Paystack webhook signature', () => {
  const body = Buffer.from(JSON.stringify({ event: 'charge.success', data: { reference: 'OMAB-1' } }));
  const signature = createHmac('sha512', SECRET).update(body).digest('hex');

  it('accepts a correctly signed payload', () => {
    assert.equal(isValidWebhookSignature(body, signature, SECRET), true);
  });

  it('rejects tampered bodies, wrong secrets and missing signatures', () => {
    assert.equal(isValidWebhookSignature(Buffer.from(`${body} `), signature, SECRET), false);
    assert.equal(isValidWebhookSignature(body, signature, 'sk_test_other'), false);
    assert.equal(isValidWebhookSignature(body, undefined, SECRET), false);
    assert.equal(isValidWebhookSignature(undefined, signature, SECRET), false);
  });
});

describe('assessPayment', () => {
  const good = { reference: 'OMAB-1', status: 'success', currency: 'NGN', amount: 250000 };

  it('accepts an exact NGN success', () => {
    assert.equal(assessPayment(good, { reference: 'OMAB-1', amountKobo: 250000 }), null);
  });

  it('rejects underpayment, wrong currency, wrong reference and incomplete payments', () => {
    assert.match(assessPayment({ ...good, amount: 100 }, { reference: 'OMAB-1', amountKobo: 250000 }), /amount/);
    assert.match(assessPayment({ ...good, currency: 'USD' }, { reference: 'OMAB-1', amountKobo: 250000 }), /currency/);
    assert.match(assessPayment(good, { reference: 'OMAB-2', amountKobo: 250000 }), /reference/);
    assert.match(assessPayment({ ...good, status: 'abandoned' }, { reference: 'OMAB-1', amountKobo: 250000 }), /abandoned/);
  });
});

describe('email templates', () => {
  it('escapes user-supplied text', () => {
    assert.equal(escapeHtml('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
    const { html } = emailTemplates.prescriptionUpdate({ status: 'rejected', notes: '<script>x</script>', appUrl: 'https://omab.example' });
    assert.ok(!html.includes('<script>'));
    assert.ok(html.includes('&lt;script&gt;'));
  });
});

describe('shared validation', () => {
  it('enforces password rules', () => {
    assert.equal(isPasswordValid('Str0ng!pass'), true);
    for (const weak of ['short1!', 'alllowercase1!', 'ALLUPPER1!', 'NoDigits!!', 'NoSpecial11', undefined]) {
      assert.equal(isPasswordValid(weak), false, String(weak));
    }
  });

  it('validates pharmacy documents before upload', () => {
    const pdf = { name: 'licence.pdf', type: 'application/pdf', size: 1024 };
    assert.equal(validatePharmacyDocuments([pdf]), null);
    assert.match(validatePharmacyDocuments([]), /upload/);
    assert.match(validatePharmacyDocuments([{ ...pdf, type: 'application/x-msdownload' }]), /unsupported/);
    assert.match(validatePharmacyDocuments([{ ...pdf, size: 50 * 1024 * 1024 }]), /MB/);
    assert.match(validatePharmacyDocuments(Array(6).fill(pdf)), /at most 5/);
  });

  it('models the order lifecycle', () => {
    assert.equal(canTransitionOrder('pending', 'processing'), true);
    assert.equal(canTransitionOrder('processing', 'dispatched'), true);
    assert.equal(canTransitionOrder('pending', 'delivered'), false);
    assert.equal(canTransitionOrder('delivered', 'cancelled'), false);
    assert.equal(canTransitionOrder('cancelled', 'pending'), false);
  });

  it('models the pickup lifecycle separately', () => {
    assert.deepEqual(nextOrderStatuses('processing', 'pickup'), ['ready_for_pickup', 'cancelled']);
    assert.equal(canTransitionOrder('processing', 'dispatched', 'pickup'), false);
    assert.equal(canTransitionOrder('processing', 'ready_for_pickup', 'delivery'), false);
    assert.equal(canTransitionOrder('ready_for_pickup', 'delivered', 'pickup'), true);
    assert.equal(canTransitionOrder('ready_for_pickup', 'cancelled', 'pickup'), true);
  });

  it('recognises Nigerian phone numbers', () => {
    for (const ok of ['08031234567', '+2348031234567', '2349031234567', '0703 123 4567']) assert.equal(isPhoneLike(ok), true, ok);
    for (const bad of ['12345', '0603123456', '+447911123456', '']) assert.equal(isPhoneLike(bad), false, bad);
  });

  it('validates contact requests', () => {
    const good = { name: 'Ada', email: 'ada@x.io', topic: 'order', message: 'Where is my order please?' };
    assert.equal(validateContactRequest(good), null);
    assert.match(validateContactRequest({ ...good, topic: 'hack' }), /choose/);
    assert.match(validateContactRequest({ ...good, message: 'hi' }), /detail/);
    assert.match(validateContactRequest({ ...good, phone: '123' }), /phone/);
  });
});
