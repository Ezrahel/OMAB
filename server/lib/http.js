import { ConfigError } from '../config.js';

/** An error whose message is safe to show to the client. */
export class HttpError extends Error {
  constructor(status, message, { code, cause, details } = {}) {
    super(message, { cause });
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message, opts) => new HttpError(400, message, opts);
export const unauthorized = (message = 'Authentication required', opts) => new HttpError(401, message, opts);
export const forbidden = (message = 'You are not allowed to perform this action', opts) => new HttpError(403, message, opts);
export const notFound = (message = 'Not found', opts) => new HttpError(404, message, opts);
export const conflict = (message, opts) => new HttpError(409, message, opts);

/** Wraps an async route handler so rejections reach the error middleware. */
export const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

/**
 * Translates a Postgres/PostgREST error raised by one of our RPCs into an HttpError.
 * Our SQL functions raise with explicit SQLSTATEs (see migration 018) so the mapping is precise:
 *   P0001 business rule violation -> 400, 42501 insufficient privilege -> 403, P0002 not found -> 404
 */
export const fromDatabaseError = (error, fallback = 'Request failed') => {
  if (!error) return null;
  const message = error.message || fallback;
  switch (error.code) {
    case '42501': return forbidden(message, { cause: error });
    case 'P0002': return notFound(message, { cause: error });
    case '23505': return conflict(message, { cause: error });
    case 'P0001':
    case '22023':
    case '23514': return badRequest(message, { cause: error });
    default: return new HttpError(500, fallback, { cause: error });
  }
};

// Express identifies error middleware by its four-argument arity.
export const errorHandler = (err, req, res, _next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request body is too large.' });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Malformed JSON body.' });
  }
  if (err instanceof HttpError) {
    if (err.status >= 500) console.error(`[${req.method} ${req.path}]`, err.cause || err);
    return res.status(err.status).json({
      message: err.message,
      ...(err.code ? { code: err.code } : {}),
      ...(err.details ? { details: err.details } : {}),
    });
  }
  if (err instanceof ConfigError) {
    console.error(`[${req.method} ${req.path}] configuration error:`, err.message);
    return res.status(503).json({ message: 'This service is temporarily unavailable.' });
  }

  console.error(`[${req.method} ${req.path}] unhandled error:`, err);
  return res.status(500).json({ message: 'Something went wrong. Please try again.' });
};
