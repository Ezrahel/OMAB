import { createClient } from '@supabase/supabase-js';
import { config } from '../config.js';

const serverAuthOptions = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

let serviceClient;

/**
 * Service-role client. Bypasses RLS — use only for operations the server has already
 * authorised itself (payment bookkeeping, registration, admin actions).
 */
export const getServiceClient = () => {
  if (!serviceClient) {
    serviceClient = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, { auth: serverAuthOptions });
  }
  return serviceClient;
};

/** Anonymous client, used for auth flows that must send Supabase's own emails (sign-up, reset). */
export const createAnonClient = () =>
  createClient(config.supabaseUrl, config.supabaseAnonKey, { auth: serverAuthOptions });

/** Client acting as the calling user, so RLS and auth.uid() apply. */
export const createUserClient = (accessToken) =>
  createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: serverAuthOptions,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
