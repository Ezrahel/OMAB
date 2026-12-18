import { Buffer } from 'node:buffer';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';
import { HttpError } from '../lib/http.js';

const PAYSTACK_API = 'https://api.paystack.co';

/**
 * Fetches the authoritative state of a transaction from Paystack.
 * @returns {Promise<object>} Paystack's `data` object for the transaction
 */
export const fetchTransaction = async (reference) => {
  let response;
  try {
    response = await fetch(`${PAYSTACK_API}/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${config.paystackSecretKey}` },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    throw new HttpError(502, 'Could not reach the payment gateway. Please try again shortly.', { cause: error });
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.status || !body.data) {
    throw new HttpError(402, body.message || 'Payment could not be verified.');
  }
  return body.data;
};

/**
 * Checks that a Paystack transaction is a completed NGN payment for exactly the expected amount.
 * @returns {string|null} a reason the payment is unacceptable, or null when it is good
 */
export const assessPayment = (transaction, { reference, amountKobo }) => {
  if (transaction.reference !== reference) return 'Payment reference does not match.';
  if (transaction.status !== 'success') return `Payment is ${transaction.status || 'not complete'}.`;
  if (String(transaction.currency).toUpperCase() !== 'NGN') return 'Payment was made in an unexpected currency.';
  if (Number(transaction.amount) !== amountKobo) return 'Paid amount does not match the order total.';
  return null;
};

/** Verifies the x-paystack-signature header (HMAC-SHA512 of the raw body with the secret key). */
export const isValidWebhookSignature = (rawBody, signature, secret = config.paystackSecretKey) => {
  if (!rawBody || typeof signature !== 'string' || signature.length === 0) return false;
  const expected = createHmac('sha512', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
};

/** Subset of the gateway payload worth keeping for audit (drops card BIN/authorization details). */
export const auditablePayment = (transaction) => ({
  id: transaction.id,
  reference: transaction.reference,
  status: transaction.status,
  amount: transaction.amount,
  currency: transaction.currency,
  channel: transaction.channel,
  paid_at: transaction.paid_at || transaction.paidAt,
  gateway_response: transaction.gateway_response,
  customer_email: transaction.customer?.email,
});
