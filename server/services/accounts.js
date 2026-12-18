import { isEmailLike, isPasswordValid, normalizeEmail } from '../../shared/validation.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/http.js';
import { getServiceClient } from '../lib/supabase.js';
import { DUPLICATE_EMAIL_MESSAGE } from './registration.js';

/** Roles a super admin may assign through the API. Pharmacy accounts are created by registration only. */
export const ASSIGNABLE_ROLES = Object.freeze(['admin', 'customer']);

/**
 * Creates a confirmed admin account. The role is carried in app_metadata, which end users
 * cannot write, and is what the handle_new_user trigger trusts.
 */
export const createAdminAccount = async ({ email, password, fullName }) => {
  const normalizedEmail = normalizeEmail(email);
  if (!isEmailLike(normalizedEmail)) throw badRequest('Please enter a valid email address.');
  if (!isPasswordValid(password)) throw badRequest('Password does not meet the security requirements.');
  const name = typeof fullName === 'string' ? fullName.trim() : '';
  if (name.length < 2) throw badRequest('Full name is required.');

  const db = getServiceClient();
  const { count, error: lookupError } = await db
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('email', normalizedEmail);
  if (lookupError) throw lookupError;
  if (count) throw conflict(DUPLICATE_EMAIL_MESSAGE);

  const { data, error } = await db.auth.admin.createUser({
    email: normalizedEmail,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
    app_metadata: { role: 'admin' },
  });
  if (error) {
    if (/already/i.test(error.message)) throw conflict(DUPLICATE_EMAIL_MESSAGE);
    throw badRequest(error.message);
  }

  // Belt and braces: guarantees the profile role even if app_metadata was applied after insert.
  const { error: profileError } = await db.from('profiles').update({ role: 'admin' }).eq('id', data.user.id);
  if (profileError) throw profileError;

  return { id: data.user.id, email: data.user.email, full_name: name, role: 'admin' };
};

/**
 * Changes a user's platform role (admin <-> customer).
 * Guards: cannot change yourself, a super admin, or a pharmacy account.
 */
export const setUserRole = async ({ actorId, targetId, role }) => {
  if (!ASSIGNABLE_ROLES.includes(role)) throw badRequest(`Role must be one of: ${ASSIGNABLE_ROLES.join(', ')}.`);
  if (actorId === targetId) throw forbidden('You cannot change your own role.');

  const db = getServiceClient();
  const { data: target, error } = await db
    .from('profiles')
    .select('id, role, is_superadmin')
    .eq('id', targetId)
    .maybeSingle();
  if (error) throw error;
  if (!target) throw notFound('User not found.');
  if (target.is_superadmin) throw forbidden('A super admin’s role cannot be changed here.');
  if (target.role === 'pharmacy') throw forbidden('Pharmacy accounts are managed through pharmacy approval.');
  if (target.role === role) return target;

  const { data: updated, error: updateError } = await db
    .from('profiles')
    .update({ role })
    .eq('id', targetId)
    .select('id, role, is_superadmin, full_name, email')
    .single();
  if (updateError) throw updateError;

  const { error: metaError } = await db.auth.admin.updateUserById(targetId, { app_metadata: { role } });
  if (metaError) console.error(`Role metadata sync failed for ${targetId}:`, metaError.message);

  return updated;
};
