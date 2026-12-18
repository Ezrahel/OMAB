import process from 'node:process';

/**
 * Centralised, lazily-read configuration.
 * Values are read on access so serverless cold starts pick up the platform's env,
 * and missing secrets fail the specific request that needs them, not the whole process.
 */

const read = (name) => {
  const value = process.env[name];
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
};

export class ConfigError extends Error {}

const require = (name) => {
  const value = read(name);
  if (!value) throw new ConfigError(`${name} is not configured`);
  return value;
};

export const config = {
  get supabaseUrl() { return require('VITE_SUPABASE_URL'); },
  get supabaseAnonKey() { return require('VITE_SUPABASE_ANON_KEY'); },
  get supabaseServiceRoleKey() { return require('SUPABASE_SERVICE_ROLE_KEY'); },

  get paystackSecretKey() {
    const key = require('PAYSTACK_SECRET_KEY');
    if (key === 'sk_test_placeholder_key_please_replace' || key.includes('xxxxxxxx')) {
      throw new ConfigError('PAYSTACK_SECRET_KEY is a placeholder');
    }
    return key;
  },

  get resendApiKey() { return read('RESEND_API_KEY'); },
  get resendFromEmail() { return read('RESEND_FROM_EMAIL') || 'OMAB Pharma <onboarding@resend.dev>'; },

  /** Public base URL used for links in emails and auth redirects. */
  get appUrl() {
    const configured = read('APP_URL') || read('VITE_APP_URL') || read('SITE_URL') || read('VERCEL_URL');
    if (!configured) return null;
    const withScheme = /^https?:\/\//.test(configured) ? configured : `https://${configured}`;
    return withScheme.replace(/\/$/, '');
  },

  /**
   * Who hears about new pharmacy applications: a comma-separated list. When unset, every
   * admin and super admin account with an email address is told.
   */
  get adminNotificationEmails() {
    return (read('ADMIN_NOTIFICATION_EMAILS') || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  },

  get port() { return Number(read('PORT')) || 5001; },
  get isProduction() { return read('NODE_ENV') === 'production'; },
};
