import { config } from '../config.js';

/**
 * Sends a transactional email through Resend.
 * Callers treat email as best-effort: use sendEmailSafely so a mail outage never fails a paid order.
 */
export const sendEmail = async ({ to, subject, html }) => {
  const apiKey = config.resendApiKey;
  if (!apiKey) throw new Error('RESEND_API_KEY is not configured');
  if (!to || !subject || !html) throw new Error('Email payload is incomplete');

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ from: config.resendFromEmail, to: Array.isArray(to) ? to : [to], subject, html }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || `Resend responded with ${response.status}`);
  }
};

/** Sends, logging instead of throwing. Resolves true when the provider accepted the message. */
export const sendEmailSafely = async (message, context) => {
  try {
    await sendEmail(message);
    return true;
  } catch (error) {
    console.error(`Email delivery failed (${context}):`, error.message);
    return false;
  }
};
