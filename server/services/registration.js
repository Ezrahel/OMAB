import { randomUUID } from 'node:crypto';
import {
  isEmailLike,
  isPasswordValid,
  normalizeEmail,
  TERMS_VERSION,
  validatePharmacyDocuments,
} from '../../shared/validation.js';
import { badRequest, conflict, HttpError, notFound } from '../lib/http.js';
import { createAnonClient, getServiceClient } from '../lib/supabase.js';
import { config } from '../config.js';
import { sendEmailSafely } from './email.js';
import { emailTemplates } from './emailTemplates.js';
import { notifyAdminsOfPharmacySubmission } from './adminAlerts.js';

export const DUPLICATE_EMAIL_MESSAGE = 'This email is already registered. Please sign in or use a different email.';
const PHARMACY_DOCS_BUCKET = 'pharmacy-docs';

const requireText = (value, label, { min = 1, max = 200 } = {}) => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length < min) throw badRequest(`${label} is required.`);
  if (text.length > max) throw badRequest(`${label} must be ${max} characters or fewer.`);
  return text;
};

const requireConsent = (acceptTerms) => {
  if (acceptTerms !== true) throw badRequest('Please accept the Terms of Use and Privacy Policy to continue.');
};

const validateCredentials = (email, password) => {
  const normalized = normalizeEmail(email);
  if (!isEmailLike(normalized)) throw badRequest('Please enter a valid email address.');
  if (!isPasswordValid(password)) throw badRequest('Password does not meet the security requirements.');
  return normalized;
};

const isDuplicateEmailError = (error) => {
  const message = String(error?.message || '').toLowerCase();
  return error?.code === '23505' || message.includes('already registered') || (message.includes('duplicate') && message.includes('email'));
};

/** Emails are stored lower-cased (migration 017), so an exact match is correct and wildcard-safe. */
const assertEmailAvailable = async (email) => {
  const db = getServiceClient();
  const [profiles, pharmacies] = await Promise.all([
    db.from('profiles').select('id', { count: 'exact', head: true }).eq('email', email),
    db.from('pharmacies').select('id', { count: 'exact', head: true }).eq('email', email),
  ]);
  if (profiles.error) throw profiles.error;
  if (pharmacies.error) throw pharmacies.error;
  if ((profiles.count || 0) + (pharmacies.count || 0) > 0) throw conflict(DUPLICATE_EMAIL_MESSAGE);
};

/** Creates the auth user through Supabase's public sign-up so the confirmation email is sent. */
const signUp = async ({ email, password, metadata, redirectTo }) => {
  const { data, error } = await createAnonClient().auth.signUp({
    email,
    password,
    options: { data: metadata, emailRedirectTo: redirectTo },
  });
  if (error) {
    if (isDuplicateEmailError(error)) throw conflict(DUPLICATE_EMAIL_MESSAGE);
    throw badRequest(error.message || 'Unable to create your account.');
  }
  // With email confirmation enabled, Supabase returns an obfuscated user with no identities
  // when the address already exists. Treat that as a duplicate rather than a success.
  if (!data?.user?.id || (Array.isArray(data.user.identities) && data.user.identities.length === 0)) {
    throw conflict(DUPLICATE_EMAIL_MESSAGE);
  }
  return data.user;
};

export const registerCustomer = async ({ email, password, fullName, acceptTerms, redirectTo }) => {
  requireConsent(acceptTerms);
  const normalizedEmail = validateCredentials(email, password);
  const name = requireText(fullName, 'Full name', { min: 2, max: 120 });

  await assertEmailAvailable(normalizedEmail);
  await signUp({
    email: normalizedEmail,
    password,
    metadata: { full_name: name, role: 'customer', terms_version: TERMS_VERSION },
    redirectTo,
  });
};

const safeFileSegment = (value) => String(value || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);

const storagePathFor = (userId, document, index) => {
  const name = document.name.trim();
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot + 1) : 'bin';
  return `${userId}/${Date.now()}_${index}_${randomUUID().slice(0, 8)}_${safeFileSegment(base)}.${safeFileSegment(extension)}`;
};

const rollbackPharmacySignup = async (userId) => {
  const db = getServiceClient();
  const failures = [];
  const { error: pharmacyError } = await db.from('pharmacies').delete().eq('user_id', userId);
  if (pharmacyError) failures.push(`pharmacy row: ${pharmacyError.message}`);
  const { error: userError } = await db.auth.admin.deleteUser(userId);
  if (userError) failures.push(`auth user: ${userError.message}`);
  if (failures.length) console.error(`Pharmacy sign-up rollback incomplete for ${userId}:`, failures);
  return failures.length === 0;
};

/**
 * Registers a pharmacy and returns one signed upload URL per compliance document.
 * Files go straight from the browser to private storage, so large scans never pass
 * through (or hit the body-size limit of) this server.
 *
 * @returns {Promise<{ uploads: { name: string, path: string, token: string }[] }>}
 */
/** Validates the pharmacy details from the application form (first application or a resubmission). */
export const parsePharmacyDetails = (pharmacy = {}) => ({
  name: requireText(pharmacy.pharmacyName, 'Pharmacy name', { min: 2, max: 160 }),
  license_number: requireText(pharmacy.licenseNumber, 'Licence number', { max: 80 }),
  address: requireText(pharmacy.address, 'Address', { min: 5, max: 500 }),
  phone: requireText(pharmacy.phone, 'Phone number', { min: 7, max: 30 }),
});

export const registerPharmacy = async ({ email, password, pharmacy = {}, documents, acceptTerms, redirectTo }) => {
  requireConsent(acceptTerms);
  const normalizedEmail = validateCredentials(email, password);
  const details = parsePharmacyDetails(pharmacy);
  const documentError = validatePharmacyDocuments(documents);
  if (documentError) throw badRequest(documentError);

  await assertEmailAvailable(normalizedEmail);
  const user = await signUp({
    email: normalizedEmail,
    password,
    metadata: { full_name: details.name, role: 'pharmacy', terms_version: TERMS_VERSION },
    redirectTo,
  });

  const db = getServiceClient();
  try {
    const paths = documents.map((document, index) => storagePathFor(user.id, document, index));

    const { data: created, error: insertError } = await db.from('pharmacies').insert({
      user_id: user.id,
      email: normalizedEmail,
      status: 'pending',
      documents_url: paths.join(','),
      ...details,
    }).select('id').single();
    if (insertError) throw insertError;

    const uploads = await Promise.all(paths.map(async (path, index) => {
      const { data, error } = await db.storage.from(PHARMACY_DOCS_BUCKET).createSignedUploadUrl(path);
      if (error) throw error;
      return { name: documents[index].name, path, token: data.token };
    }));

    // Sent straight away, alongside Supabase's own confirmation email.
    const { subject, html } = emailTemplates.pharmacyApplicationReceived({ pharmacyName: details.name, appUrl: config.appUrl });
    // Admins hear about it from completePharmacyRegistration, once the documents are uploaded.
    await sendEmailSafely({ to: normalizedEmail, subject, html }, `pharmacy application ${user.id}`);

    return { uploads, applicationId: created.id };
  } catch (error) {
    const cleanedUp = await rollbackPharmacySignup(user.id);
    if (!cleanedUp) {
      throw new HttpError(500, 'We could not complete pharmacy registration cleanly. Please contact support before trying again.', { cause: error });
    }
    if (isDuplicateEmailError(error)) throw conflict(DUPLICATE_EMAIL_MESSAGE);
    throw new HttpError(500, 'Unable to register your pharmacy. Please try again.', { cause: error });
  }
};

const USER_LOOKUP_MESSAGES = ['user not found', 'email not found', 'unable to find user', 'no user found'];

/**
 * Step 2 of pharmacy registration, called by the browser when every document has uploaded
 * (the moment the applicant's "Submit application" finishes). Checks the documents are really
 * in storage, then alerts admins exactly once. The application id is a random UUID only the
 * applicant was given; repeating the call is harmless.
 *
 * @returns {Promise<{ notified: boolean }>}
 */
export const completePharmacyRegistration = async ({ applicationId }) => {
  const db = getServiceClient();
  const { data: pharmacy, error } = await db.from('pharmacies')
    .select('id, user_id, name, license_number, address, phone, email, status, documents_url, admins_notified_at')
    .eq('id', applicationId).maybeSingle();
  if (error) throw error;
  if (!pharmacy || pharmacy.status !== 'pending') throw notFound('Application not found.');
  if (pharmacy.admins_notified_at) return { notified: false };

  const paths = String(pharmacy.documents_url || '').split(',').map((p) => p.trim()).filter(Boolean);
  const { data: stored, error: listError } = await db.storage.from(PHARMACY_DOCS_BUCKET).list(pharmacy.user_id, { limit: 1000 });
  if (listError) throw listError;
  const existing = new Set((stored || []).map((file) => `${pharmacy.user_id}/${file.name}`));
  if (paths.length === 0 || paths.some((path) => !existing.has(path))) {
    throw badRequest('Some documents haven’t finished uploading yet.');
  }

  // Claim the alert first so two concurrent calls can't both send it.
  const { data: claimed, error: claimError } = await db.from('pharmacies')
    .update({ admins_notified_at: new Date().toISOString() })
    .eq('id', pharmacy.id).is('admins_notified_at', null)
    .select('id');
  if (claimError) throw claimError;
  if (!claimed?.length) return { notified: false };

  await notifyAdminsOfPharmacySubmission({ pharmacy, documentCount: paths.length });
  return { notified: true };
};

export const requestPasswordReset = async ({ email, redirectTo }) => {
  const normalizedEmail = normalizeEmail(email);
  if (!isEmailLike(normalizedEmail)) throw badRequest('Please enter a valid email address.');

  const { error } = await createAnonClient().auth.resetPasswordForEmail(normalizedEmail, { redirectTo });
  const message = String(error?.message || '').toLowerCase();

  // Never reveal whether an account exists.
  if (error && !USER_LOOKUP_MESSAGES.some((m) => message.includes(m))) {
    throw new HttpError(503, 'We could not send a password reset email right now. Please try again shortly.', { cause: error });
  }
};
