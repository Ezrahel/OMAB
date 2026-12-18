import express from 'express';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { errorHandler } from './lib/http.js';
import { apiRouter } from './routes/index.js';

const distDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const securityHeaders = (_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  next();
};

export const createApp = ({ serveStatic = true, limits } = {}) => {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(securityHeaders);

  // Keep the raw body: Paystack webhook signatures are computed over the exact bytes received.
  app.use(express.json({
    limit: '64kb',
    verify: (req, _res, buf) => { req.rawBody = buf; },
  }));

  app.use('/api', apiRouter({ limits }));
  app.use('/api', (_req, res) => res.status(404).json({ message: 'Not found' }));

  if (serveStatic) {
    app.use(express.static(distDir, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => res.sendFile(join(distDir, 'index.html')));
  }

  app.use(errorHandler);
  return app;
};
