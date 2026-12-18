import { config } from '../config.js';
import { getServiceClient } from '../lib/supabase.js';
import { sendEmailSafely } from './email.js';
import { emailTemplates } from './emailTemplates.js';

const MAX_RECIPIENTS = 50;

/**
 * The compliance team's addresses: ADMIN_NOTIFICATION_EMAILS when set, otherwise every
 * admin and super admin account that has an email address and hasn't been erased.
 */
export const adminRecipients = async ({ configured = config.adminNotificationEmails, db } = {}) => {
  if (configured.length > 0) return [...new Set(configured)].slice(0, MAX_RECIPIENTS);
  const { data, error } = await (db || getServiceClient())
    .from('profiles')
    .select('email')
    .or('role.eq.admin,is_superadmin.eq.true')
    .is('deleted_at', null)
    .not('email', 'is', null)
    .limit(MAX_RECIPIENTS);
  if (error) throw error;
  return [...new Set((data || []).map((row) => row.email.trim().toLowerCase()).filter(Boolean))];
};

/**
 * Tells admins a pharmacy application is waiting. Best-effort: it never throws, so an email
 * problem can't undo a registration. Each admin gets their own copy, so addresses stay private.
 * Resolves to the number of admins the email reached.
 */
export const notifyAdminsOfPharmacySubmission = async ({ pharmacy, resubmission = false, submissionCount = 1, documentCount = 0 }) => {
  try {
    const recipients = await adminRecipients();
    if (recipients.length === 0) {
      console.warn(`No admin email to notify about pharmacy ${pharmacy.id}. Set ADMIN_NOTIFICATION_EMAILS.`);
      return 0;
    }
    const message = emailTemplates.pharmacySubmissionForAdmins({ pharmacy, resubmission, submissionCount, documentCount, appUrl: config.appUrl });
    const results = await Promise.all(recipients.map((to) =>
      sendEmailSafely({ to, ...message }, `admin alert for pharmacy ${pharmacy.id}`)));
    return results.filter(Boolean).length;
  } catch (error) {
    console.error(`Admin alert failed for pharmacy ${pharmacy?.id}:`, error.message);
    return 0;
  }
};
