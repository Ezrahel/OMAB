import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

// HTTP-level tests for request validation and authorisation gates. None of these paths
// reach Supabase or Paystack, so dummy configuration is enough.
process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:9';
process.env.VITE_SUPABASE_ANON_KEY = 'anon-test-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-test-key';
process.env.PAYSTACK_SECRET_KEY = 'sk_test_api_secret';

const { createApp } = await import('../server/app.js');

let server;
let baseUrl;

before(async () => {
  server = createApp({ serveStatic: false }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

const post = (path, body, headers = {}) =>
  fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

describe('API gates', () => {
  it('reports health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  });

  it('requires a bearer token for protected routes', async () => {
    for (const path of ['/api/checkout-session', '/api/finalize-order', '/api/admin/create-account',
      '/api/orders/11111111-1111-4111-8111-111111111111/status', '/api/account/delete',
      '/api/prescriptions/11111111-1111-4111-8111-111111111111/review', '/api/pharmacy/reapply',
      '/api/admin/pharmacies/11111111-1111-4111-8111-111111111111/status']) {
      const res = await post(path, {});
      assert.equal(res.status, 401, path);
    }
    for (const path of ['/api/account/export', '/api/prescriptions/11111111-1111-4111-8111-111111111111/files']) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, 401, path);
    }
  });

  it('rate-limits password reset requests per address', async () => {
    const statuses = [];
    for (let i = 0; i < 4; i += 1) {
      statuses.push((await post('/api/auth/reset-password', { email: 'not-an-email-at-all' })).status);
    }
    assert.equal(statuses.at(-1), 429);
    assert.ok(statuses.slice(0, 3).every((s) => s !== 429), statuses.join(','));
    const limited = await post('/api/auth/reset-password', { email: 'not-an-email-at-all' });
    assert.ok(Number(limited.headers.get('retry-after')) > 0);
    assert.equal((await limited.json()).code, 'RATE_LIMITED');
  });

  it('returns JSON 404 for unknown API routes', async () => {
    const res = await post('/api/nope', {});
    assert.equal(res.status, 404);
    assert.equal((await res.json()).message, 'Not found');
  });

  it('rejects malformed and oversized bodies', async () => {
    assert.equal((await post('/api/auth/register-customer', '{bad json')).status, 400);
    assert.equal((await post('/api/auth/register-customer', { blob: 'x'.repeat(100_000) })).status, 413);
  });

  it('validates registration input before touching Supabase', async () => {
    const noConsent = await post('/api/auth/register-customer', { email: 'a@b.co', password: 'Str0ng!pass', fullName: 'Ada' });
    assert.equal(noConsent.status, 400);
    assert.match((await noConsent.json()).message, /Terms/);

    const weak = await post('/api/auth/register-customer', { email: 'a@b.co', password: 'weak', fullName: 'Ada', acceptTerms: true });
    assert.equal(weak.status, 400);
    assert.match((await weak.json()).message, /Password/);

    const badEmail = await post('/api/auth/register-customer', { email: 'not-an-email', password: 'Str0ng!pass', fullName: 'Ada', acceptTerms: true });
    assert.equal(badEmail.status, 400);

    const noDocs = await post('/api/auth/register-pharmacy', {
      email: 'rx@b.co',
      password: 'Str0ng!pass',
      pharmacyData: { pharmacyName: 'Rx', licenseNumber: 'L1', address: '1 Long Street', phone: '08012345678' },
      documents: [],
      acceptTerms: true,
    });
    assert.equal(noDocs.status, 400);

    const badApplication = await post('/api/auth/register-pharmacy/not-a-uuid/complete', {});
    assert.equal(badApplication.status, 400);
  });

  it('validates contact requests and silently drops honeypot submissions', async () => {
    const invalid = await post('/api/contact', { name: 'A', email: 'nope', topic: 'order', message: 'hi' });
    assert.equal(invalid.status, 400);

    const badTopic = await post('/api/contact', { name: 'Ada', email: 'ada@x.io', topic: 'refund-me', message: 'Where is my order please?' });
    assert.equal(badTopic.status, 400);

    // Bots fill the hidden field: respond as if successful, store nothing (no DB is reachable here, so success proves no write was attempted).
    const bot = await post('/api/contact', { name: 'Ada', email: 'ada@x.io', topic: 'order', message: 'Where is my order please?', website: 'http://spam' });
    assert.equal(bot.status, 200);
    assert.equal((await bot.json()).success, true);
  });

  it('rejects unsigned and mis-signed Paystack webhooks', async () => {
    const payload = JSON.stringify({ event: 'charge.success', data: { reference: 'OMAB-x' } });
    assert.equal((await post('/api/webhooks/paystack', payload)).status, 401);
    assert.equal((await post('/api/webhooks/paystack', payload, { 'x-paystack-signature': 'deadbeef' })).status, 401);
  });

  it('acknowledges correctly signed events it does not handle', async () => {
    const payload = JSON.stringify({ event: 'transfer.success', data: {} });
    const signature = createHmac('sha512', process.env.PAYSTACK_SECRET_KEY).update(payload).digest('hex');
    const res = await post('/api/webhooks/paystack', payload, { 'x-paystack-signature': signature });
    assert.equal(res.status, 200);
  });
});
