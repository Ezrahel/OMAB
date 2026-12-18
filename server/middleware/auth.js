import { asyncHandler, forbidden, unauthorized } from '../lib/http.js';
import { createUserClient, getServiceClient } from '../lib/supabase.js';

const bearerToken = (req) => {
  const header = req.get('authorization') || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : null;
};

/**
 * Resolves the Supabase user from the bearer token and attaches:
 *   req.auth = { user, profile, accessToken, db }
 * where `db` is a client acting as that user (RLS applies).
 */
export const requireUser = asyncHandler(async (req, _res, next) => {
  const accessToken = bearerToken(req);
  if (!accessToken) throw unauthorized();

  const { data, error } = await getServiceClient().auth.getUser(accessToken);
  if (error || !data?.user) throw unauthorized('Your session has expired. Please sign in again.');

  const { data: profile, error: profileError } = await getServiceClient()
    .from('profiles')
    .select('id, role, is_superadmin, email, full_name')
    .eq('id', data.user.id)
    .maybeSingle();
  if (profileError) throw profileError;

  req.auth = { user: data.user, profile, accessToken, db: createUserClient(accessToken) };
  next();
});

/**
 * Attaches req.auth when a valid bearer token is present; anonymous requests pass through.
 * An invalid token is treated as anonymous rather than rejected.
 */
export const optionalUser = asyncHandler(async (req, _res, next) => {
  const accessToken = bearerToken(req);
  if (accessToken) {
    const { data } = await getServiceClient().auth.getUser(accessToken);
    if (data?.user) req.auth = { user: data.user };
  }
  next();
});

/** Must run after requireUser. */
export const requireSuperadmin = (req, _res, next) => {
  if (!req.auth?.profile?.is_superadmin) {
    return next(forbidden('Only a super admin can perform this action.'));
  }
  return next();
};

/** Must run after requireUser. */
export const requireAdmin = (req, _res, next) => {
  const profile = req.auth?.profile;
  if (!(profile?.role === 'admin' || profile?.is_superadmin)) {
    return next(forbidden('Administrators only.'));
  }
  return next();
};
