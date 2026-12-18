import { CONTACT_TOPICS, normalizeEmail, normalizePhone, validateContactRequest } from '../../shared/validation.js';
import { config } from '../config.js';
import { badRequest, HttpError } from '../lib/http.js';
import { getServiceClient } from '../lib/supabase.js';
import { sendEmailSafely } from './email.js';
import { emailTemplates } from './emailTemplates.js';

const MAX_REQUESTS_PER_HOUR = 3;

/**
 * Stores a Contact-page message for the admin inbox, notifies admins in-app, and
 * acknowledges the sender by email.
 *
 * Anti-spam: a hidden `website` honeypot field (bots fill it; we quietly drop the message)
 * and a per-email hourly cap.
 *
 * @returns {Promise<{ accepted: boolean }>}
 */
export const submitContactRequest = async ({ name, email, phone, topic, message, website, userId } = {}) => {
  if (typeof website === 'string' && website.trim() !== '') {
    return { accepted: false };
  }

  const problem = validateContactRequest({ name, email, phone, topic, message });
  if (problem) throw badRequest(problem);

  const db = getServiceClient();
  const normalizedEmail = normalizeEmail(email);

  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await db
    .from('contact_requests')
    .select('id', { count: 'exact', head: true })
    .eq('email', normalizedEmail)
    .gte('created_at', since);
  if (countError) throw countError;
  if ((count || 0) >= MAX_REQUESTS_PER_HOUR) {
    throw new HttpError(429, 'We’ve already received a few messages from you in the last hour. Our team will reply soon.');
  }

  const { data: request, error } = await db
    .from('contact_requests')
    .insert({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone ? normalizePhone(phone) : null,
      topic,
      message: message.trim(),
      user_id: userId || null,
    })
    .select('id')
    .single();
  if (error) throw error;

  const { data: admins } = await db.from('profiles').select('id').or('role.eq.admin,is_superadmin.eq.true');
  if (admins?.length) {
    const { error: notifyError } = await db.from('notifications').insert(admins.map((admin) => ({
      user_id: admin.id,
      title: 'New message',
      message: `${name.trim()} wrote about ${CONTACT_TOPICS[topic].toLowerCase()}.`,
      type: 'system',
      link: '/admin/inbox',
      read: false,
    })));
    if (notifyError) console.error('Admin notification for contact request failed:', notifyError.message);
  }

  const { subject, html } = emailTemplates.contactAcknowledgement({ name: name.trim(), reference: request.id.slice(0, 8).toUpperCase(), appUrl: config.appUrl });
  await sendEmailSafely({ to: normalizedEmail, subject, html }, `contact ack ${request.id}`);

  return { accepted: true };
};
