import { HttpError } from '../lib/http.js';

/**
 * Fixed-window, in-memory rate limiter.
 *
 * State lives in the process, so on serverless platforms each warm instance counts separately:
 * it stops bursts from one client against one instance, not a distributed attack. For that,
 * back it with a shared store (e.g. Redis/Upstash) using the same interface.
 *
 * @param {object} options
 * @param {string} options.name        label used in the key, so limiters never share counters
 * @param {number} options.windowMs    window length
 * @param {number} options.max         requests allowed per key per window
 * @param {(req) => string|null} [options.key] defaults to the client IP; return null to skip
 * @param {string} [options.message]
 * @param {number} [options.maxKeys]   memory guard
 */
export const createRateLimiter = ({
  name,
  windowMs,
  max,
  key = (req) => req.ip,
  message = 'Too many requests. Please wait a moment and try again.',
  maxKeys = 50_000,
}) => {
  const hits = new Map();
  let nextSweep = Date.now() + windowMs;

  const sweep = (now) => {
    for (const [k, entry] of hits) if (entry.resetAt <= now) hits.delete(k);
    // Still too big (many distinct clients inside one window): drop the oldest entries.
    if (hits.size > maxKeys) {
      let excess = hits.size - maxKeys;
      for (const k of hits.keys()) {
        if (excess-- <= 0) break;
        hits.delete(k);
      }
    }
    nextSweep = now + windowMs;
  };

  const limiter = (req, res, next) => {
    const id = key(req);
    if (id === null || id === undefined || id === '') return next();

    const now = Date.now();
    if (now >= nextSweep || hits.size > maxKeys) sweep(now);

    const mapKey = `${name}:${id}`;
    let entry = hits.get(mapKey);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(mapKey, entry);
    }
    entry.count += 1;

    const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    res.set({
      'RateLimit-Limit': String(max),
      'RateLimit-Remaining': String(Math.max(0, max - entry.count)),
      'RateLimit-Reset': String(resetSeconds),
    });

    if (entry.count > max) {
      res.set('Retry-After', String(resetSeconds));
      return next(new HttpError(429, message, { code: 'RATE_LIMITED' }));
    }
    return next();
  };

  limiter.reset = () => hits.clear();
  return limiter;
};

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const byUser = (req) => req.auth?.user?.id || null;
const byEmail = (req) => {
  const email = req.body?.email;
  return typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : null;
};

/**
 * The limits the API applies. A fresh set per app instance keeps tests independent.
 * Per-user limiters must run after requireUser.
 */
export const createRateLimits = () => ({
  // Every API call except the Paystack webhook.
  global: createRateLimiter({ name: 'global', windowMs: MINUTE, max: 300 }),

  register: createRateLimiter({
    name: 'register', windowMs: HOUR, max: 10,
    message: 'Too many sign-up attempts from this network. Please try again later.',
  }),
  // Finishing a pharmacy application; separate so it doesn't use up sign-up attempts.
  registrationComplete: createRateLimiter({ name: 'register-complete', windowMs: HOUR, max: 30 }),
  passwordResetByIp: createRateLimiter({
    name: 'reset-ip', windowMs: 15 * MINUTE, max: 5,
    message: 'Too many password reset requests. Please wait 15 minutes and try again.',
  }),
  passwordResetByEmail: createRateLimiter({
    name: 'reset-email', windowMs: HOUR, max: 3, key: byEmail,
    message: 'We’ve already sent reset links to this address. Check your inbox and spam folder.',
  }),
  contact: createRateLimiter({
    name: 'contact', windowMs: HOUR, max: 10,
    message: 'You’ve sent several messages already. Our team will reply soon.',
  }),

  checkout: createRateLimiter({ name: 'checkout', windowMs: 10 * MINUTE, max: 30, key: byUser }),
  finalize: createRateLimiter({ name: 'finalize', windowMs: 10 * MINUTE, max: 60, key: byUser }),
  pharmacyActions: createRateLimiter({ name: 'pharmacy-actions', windowMs: MINUTE, max: 120, key: byUser }),
  prescriptionFiles: createRateLimiter({ name: 'rx-files', windowMs: MINUTE, max: 60, key: byUser }),
  admin: createRateLimiter({ name: 'admin', windowMs: HOUR, max: 300, key: byUser }),

  dataExport: createRateLimiter({
    name: 'export', windowMs: HOUR, max: 5, key: byUser,
    message: 'You can download your data up to 5 times an hour.',
  }),
  accountDeletion: createRateLimiter({
    name: 'delete-account', windowMs: HOUR, max: 5, key: byUser,
    message: 'Too many attempts. Please wait an hour and try again.',
  }),
});
