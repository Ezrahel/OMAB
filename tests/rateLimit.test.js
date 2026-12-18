import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter } from '../server/middleware/rateLimit.js';

const fakeRes = () => {
  const headers = {};
  return { headers, set: (name, value) => (typeof name === 'object' ? Object.assign(headers, name) : (headers[name] = value)) };
};

const run = (limiter, req) => new Promise((resolve) => {
  const res = fakeRes();
  limiter(req, res, (err) => resolve({ err, res }));
});

describe('createRateLimiter', () => {
  it('allows up to max requests per window, then answers 429 with Retry-After', async () => {
    const limiter = createRateLimiter({ name: 't', windowMs: 60_000, max: 2 });
    const req = { ip: '1.1.1.1' };
    assert.equal((await run(limiter, req)).err, undefined);
    const second = await run(limiter, req);
    assert.equal(second.err, undefined);
    assert.equal(second.res.headers['RateLimit-Remaining'], '0');

    const third = await run(limiter, req);
    assert.equal(third.err.status, 429);
    assert.equal(third.err.code, 'RATE_LIMITED');
    assert.ok(Number(third.res.headers['Retry-After']) > 0);
  });

  it('counts each key separately and skips requests without a key', async () => {
    const limiter = createRateLimiter({ name: 't', windowMs: 60_000, max: 1, key: (req) => req.user });
    assert.equal((await run(limiter, { user: 'a' })).err, undefined);
    assert.equal((await run(limiter, { user: 'b' })).err, undefined);
    assert.equal((await run(limiter, { user: 'a' })).err.status, 429);
    for (let i = 0; i < 5; i += 1) assert.equal((await run(limiter, { user: null })).err, undefined);
  });

  it('starts a new window once the old one expires', async () => {
    const limiter = createRateLimiter({ name: 't', windowMs: 20, max: 1 });
    const req = { ip: '2.2.2.2' };
    await run(limiter, req);
    assert.equal((await run(limiter, req)).err.status, 429);
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal((await run(limiter, req)).err, undefined);
  });

  it('bounds memory when many clients appear at once', async () => {
    const limiter = createRateLimiter({ name: 't', windowMs: 60_000, max: 1, maxKeys: 10 });
    for (let i = 0; i < 100; i += 1) await run(limiter, { ip: `10.0.0.${i}` });
    // The newest client is still tracked.
    assert.equal((await run(limiter, { ip: '10.0.0.99' })).err.status, 429);
  });
});
