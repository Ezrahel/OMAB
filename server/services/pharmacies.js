import { formatLagosDateTime, pharmacyReapplyAvailableAt, validatePharmacyDocuments } from '../../shared/validation.js';
import { config } from '../config.js';
import { badRequest, conflict, forbidden, fromDatabaseError, notFound } from '../lib/http.js';
import { getServiceClient } from '../lib/supabase.js';
import { sendEmailSafely } from './email.js';
import { emailTemplates } from './emailTemplates.js';
import { notifyAdminsOfPharmacySubmission } from './adminAlerts.js';
import { parsePharmacyDetails } from './registration.js';

const PHARMACY_DOCS_BUCKET = 'pharmacy-docs';
export const PHARMACY_STATUSES = Object.freeze(['pending', 'approved', 'rejected']);

/** The email for a decision, or null when there is nothing to tell the pharmacy. */
export const decisionEmail = ({ pharmacy, previousStatus }) => {
  const common = { pharmacyName: pharmacy.name, appUrl: config.appUrl };
  switch (pharmacy.status) {
    case 'approved': return emailTemplates.pharmacyApproved(common);
    case 'rejected': return emailTemplates.pharmacyRejected({
      ...common,
      reason: pharmacy.rejection_reason,
      reapplyAt: formatLagosDateTime(pharmacyReapplyAvailableAt(pharmacy.rejected_at)),
      revoked: previousStatus === 'approved',
    });
    case 'pending': return emailTemplates.pharmacyUnderReview(common);
    default: return null;
  }
};

/**
 * Admin decision on a pharmacy, then the outcome emailed to the pharmacy's address.
 * The database function (run as the admin, so is_admin() applies) records the decision,
 * its reason and an in-app notification.
 */
export const setPharmacyStatus = async ({ auth, pharmacyId, status, reason }) => {
  if (!PHARMACY_STATUSES.includes(status)) throw badRequest('Invalid pharmacy status.');
  const trimmedReason = typeof reason === 'string' ? reason.trim() : '';
  if (status === 'rejected' && trimmedReason.length < 10) {
    throw badRequest('Give the pharmacy a reason (at least 10 characters) so they know what to fix.');
  }

  const { data: before, error: readError } = await getServiceClient()
    .from('pharmacies').select('status').eq('id', pharmacyId).maybeSingle();
  if (readError) throw readError;
  if (!before) throw notFound('Pharmacy not found.');

  const { data: pharmacy, error } = await auth.db
    .rpc('set_pharmacy_status', { p_pharmacy_id: pharmacyId, p_status: status, p_reason: trimmedReason || null })
    .single();
  if (error) throw fromDatabaseError(error, 'Unable to update the pharmacy.');

  const message = decisionEmail({ pharmacy, previousStatus: before.status });
  let emailed = false;
  if (message && pharmacy.email) {
    emailed = await sendEmailSafely({ to: pharmacy.email, ...message }, `pharmacy ${pharmacy.id} ${status}`);
  }
  return { pharmacy, emailed };
};

const ownDocumentPath = (userId) => new RegExp(`^${userId}/[A-Za-z0-9._-]{1,200}$`);

/**
 * A rejected pharmacy applies again with corrected details and new documents.
 * The browser uploads the documents to the owner's private folder first; this checks they
 * are really there before resubmitting. The 48-hour wait is enforced by the database.
 */
export const resubmitPharmacyApplication = async ({ auth, pharmacy: form, documents }) => {
  const details = parsePharmacyDetails(form);
  const userId = auth.user.id;

  if (!Array.isArray(documents)) throw badRequest('Upload your documents.');
  const documentError = validatePharmacyDocuments(documents.map((doc) => ({ name: doc?.name, type: doc?.type, size: doc?.size })));
  if (documentError) throw badRequest(documentError);
  const pattern = ownDocumentPath(userId);
  const paths = documents.map((doc) => String(doc?.path || ''));
  if (paths.some((path) => !pattern.test(path))) throw badRequest('Invalid document upload.');

  const db = getServiceClient();
  const { data: pharmacy, error } = await db.from('pharmacies').select('id, status, rejected_at').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!pharmacy) throw forbidden('Only pharmacy accounts can apply.');
  if (pharmacy.status !== 'rejected') throw conflict('Only a rejected application can be submitted again.');

  const { data: stored, error: listError } = await db.storage.from(PHARMACY_DOCS_BUCKET).list(userId, { limit: 1000 });
  if (listError) throw listError;
  const existing = new Set((stored || []).map((file) => `${userId}/${file.name}`));
  const missing = documents.filter((doc) => !existing.has(doc.path));
  if (missing.length > 0) {
    throw badRequest(`These documents didn’t finish uploading: ${missing.map((doc) => doc.name).join(', ')}. Please try again.`);
  }

  const { data: updated, error: rpcError } = await db
    .rpc('resubmit_pharmacy_application', { p_pharmacy_id: pharmacy.id, p_details: details, p_documents: paths.join(',') })
    .single();
  if (rpcError) throw fromDatabaseError(rpcError, 'Unable to submit your application.');

  const { subject, html } = emailTemplates.pharmacyApplicationReceived({ pharmacyName: updated.name, resubmission: true, appUrl: config.appUrl });
  await Promise.all([
    sendEmailSafely({ to: updated.email, subject, html }, `pharmacy resubmission ${updated.id}`),
    notifyAdminsOfPharmacySubmission({
      pharmacy: updated,
      resubmission: true,
      submissionCount: updated.submission_count,
      documentCount: documents.length,
    }),
  ]);

  return { pharmacy: updated };
};
