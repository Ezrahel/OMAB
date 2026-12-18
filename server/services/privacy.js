import { prescriptionFilePaths } from '../../shared/prescriptions.js';
import { badRequest, forbidden, fromDatabaseError, HttpError, unauthorized } from '../lib/http.js';
import { createAnonClient, getServiceClient } from '../lib/supabase.js';

export const DELETE_CONFIRMATION = 'DELETE';

const unwrap = ({ data, error }) => {
  if (error) throw error;
  return data;
};

/**
 * Everything OMAB holds about one account, as JSON (NDPA right of access and portability).
 * Prescription files are listed by name; customers can open them from their account.
 */
export const exportAccountData = async ({ user }) => {
  const db = getServiceClient();
  const userId = user.id;

  const [profile, pharmacy, orders, prescriptions, notifications, payments, contactById] = await Promise.all([
    db.from('profiles')
      .select('id, full_name, username, email, role, referral_code, created_at, updated_at, terms_version, terms_accepted_at')
      .eq('id', userId).maybeSingle().then(unwrap),
    db.from('pharmacies')
      .select('id, name, license_number, address, phone, email, status, created_at')
      .eq('user_id', userId).maybeSingle().then(unwrap),
    db.from('orders')
      .select(`id, created_at, status, payment_status, payment_ref, total_amount, fulfillment_method,
               shipping_address, recipient_name, recipient_phone,
               pharmacy:pharmacies(name),
               items:order_items(quantity, unit_price, product:products(name, strength))`)
      .eq('customer_id', userId).order('created_at', { ascending: false }).then(unwrap),
    db.from('prescriptions')
      .select(`id, created_at, status, notes, pharmacist_notes, image_urls, prescriber_name, prescriber_license,
               prescriber_facility, issued_on, valid_until, reviewed_at,
               items:prescription_items(quantity_approved, quantity_dispensed, product:products(name, strength)),
               access_log:prescription_access_log(actor_role, action, created_at)`)
      .eq('customer_id', userId).order('created_at', { ascending: false }).then(unwrap),
    db.from('notifications')
      .select('title, message, type, read, created_at')
      .eq('user_id', userId).order('created_at', { ascending: false }).then(unwrap),
    db.from('payment_transactions')
      .select('reference, amount, currency, status, created_at, failure_reason, metadata')
      .eq('user_id', userId).order('created_at', { ascending: false }).then(unwrap),
    db.from('contact_requests')
      .select('id, created_at, name, email, phone, topic, message, status')
      .eq('user_id', userId).then(unwrap),
  ]);

  const email = (profile?.email || user.email || '').toLowerCase();
  const contactByEmail = email
    ? unwrap(await db.from('contact_requests').select('id, created_at, name, email, phone, topic, message, status').eq('email', email))
    : [];
  const contactRequests = [...new Map([...contactById, ...contactByEmail].map((row) => [row.id, row])).values()];

  return {
    format: 'omab-account-export',
    version: 1,
    exported_at: new Date().toISOString(),
    account: { id: userId, email: user.email, created_at: user.created_at, last_sign_in_at: user.last_sign_in_at },
    profile,
    pharmacy,
    orders,
    prescriptions: prescriptions.map(({ image_urls: imageUrls, ...rest }) => ({
      ...rest,
      files: prescriptionFilePaths(imageUrls).map((path) => path.split('/').pop()),
    })),
    payments,
    notifications,
    contact_requests: contactRequests,
  };
};

const removeFiles = async (bucket, paths) => {
  if (!paths?.length) return;
  const { error } = await getServiceClient().storage.from(bucket).remove(paths);
  if (error) console.error(`Account deletion: could not remove ${paths.length} file(s) from ${bucket}:`, error.message);
};

const removeFolder = async (bucket, folder) => {
  const { data, error } = await getServiceClient().storage.from(bucket).list(folder, { limit: 1000 });
  if (error) {
    console.error(`Account deletion: could not list ${bucket}/${folder}:`, error.message);
    return;
  }
  await removeFiles(bucket, (data || []).map((file) => `${folder}/${file.name}`));
};

/**
 * Self-service deletion of a customer account (NDPA right to erasure).
 *
 *   1. re-authenticates with the account password;
 *   2. erase_customer_account removes personal data in one transaction and keeps only the
 *      records pharmacy, tax and payment rules require (see migration 020);
 *   3. removes the customer's files from storage;
 *   4. deletes the sign-in: outright when nothing references the account, otherwise as a
 *      soft delete that blocks sign-in and frees the email address.
 *
 * Steps 2–4 are safe to retry if a later step fails.
 */
export const deleteCustomerAccount = async ({ user, profile, password, confirmation }) => {
  if (confirmation !== DELETE_CONFIRMATION) throw badRequest(`Type ${DELETE_CONFIRMATION} to confirm.`);
  if (typeof password !== 'string' || password.length === 0) throw badRequest('Enter your password to confirm.');
  if (profile && (profile.role !== 'customer' || profile.is_superadmin)) {
    throw forbidden('Pharmacy and admin accounts are closed by our team, because their records must be handed over. Please contact support.');
  }

  const anon = createAnonClient();
  const { error: authError } = await anon.auth.signInWithPassword({ email: user.email, password });
  if (authError) throw unauthorized('That password is incorrect.');
  await anon.auth.signOut().catch(() => {});

  const db = getServiceClient();
  let result = { hard_delete: true, storage_paths: {} };
  // No profile means a previous attempt already erased everything but the sign-in.
  if (profile) {
    const { data, error } = await db.rpc('erase_customer_account', { p_user_id: user.id });
    if (error) throw fromDatabaseError(error, 'Unable to delete your account.');
    result = data;
  }

  await removeFiles('prescriptions', result?.storage_paths?.prescriptions);
  await removeFolder('profiles', user.id);

  const { error: deleteError } = await db.auth.admin.deleteUser(user.id, !result?.hard_delete);
  if (deleteError) {
    console.error(`Account deletion: auth user ${user.id} could not be removed:`, deleteError.message);
    throw new HttpError(500, 'Your data was erased, but we could not close your sign-in. Please try again or contact support.');
  }

  return { hardDeleted: Boolean(result?.hard_delete) };
};
