// Entry point for local/self-hosted runs and for the @vercel/node function (see vercel.json).
import process from 'node:process';
import dotenv from 'dotenv';
import { config } from './server/config.js';
import { createApp } from './server/app.js';

dotenv.config({ path: '.env.local', quiet: true });

const app = createApp();

export default app;

if (!config.isProduction && !process.env.VERCEL) {
  app.listen(config.port, '0.0.0.0', () => {
    console.log(`OMAB API listening on http://localhost:${config.port}`);
  });
}
