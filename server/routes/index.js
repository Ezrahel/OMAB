import { Router } from 'express';
import { canTransitionOrder, ORDER_STATUSES } from '../../shared/validation.js';
import { config } from '../config.js';
import { asyncHandler, badRequest, fromDatabaseError } from '../lib/http.js';
import { optionalUser, requireAdmin, requireSuperadmin, requireUser } from '../middleware/auth.js';
import { createRateLimits } from '../middleware/rateLimit.js';
import { createAdminAccount, setUserRole } from '../services/accounts.js';
import { createCheckoutSession, finalizeCheckout } from '../services/checkout.js';
import { sendEmailSafely } from '../services/email.js';
import { emailTemplates } from '../services/emailTemplates.js';
import { isValidWebhookSignature } from '../services/paystack.js';
import { completePharmacyRegistration, registerCustomer, registerPharmacy, requestPasswordReset } from '../services/registration.js';
import { submitContactRequest } from '../services/contact.js';
import { getPrescriptionFiles, parseReviewDetails } from '../services/prescriptions.js';
import { resubmitPharmacyApplication, setPharmacyStatus } from '../services/pharmacies.js';
import { deleteCustomerAccount, exportAccountData } from '../services/privacy.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const uuidParam = (req, name) => {
  const value = req.params[name];
  if (!UUID_PATTERN.test(value || '')) throw badRequest(`Invalid ${name}.`);
  return value;
};

/** Base URL for links in auth emails. Prefers configuration over the (spoofable) Host header. */
const appBaseUrl = (req) => config.appUrl || `${req.protocol}://${req.get('host')}`;

export const apiRouter = ({ limits = createRateLimits() } = {}) => {
  const router = Router();

  // Paystack retries webhooks from a handful of IPs; never throttle them.
  router.use((req, res, next) => (req.path === '/webhooks/paystack' ? next() : limits.global(req, res, next)));

  router.get('/health', (_req, res) => res.json({ status: 'ok' }));

  // ---- Auth ----------------------------------------------------------------
  router.post('/auth/register-customer', limits.register, asyncHandler(async (req, res) => {
    const { email, password, fullName, acceptTerms } = req.body || {};
    await registerCustomer({ email, password, fullName, acceptTerms, redirectTo: `${appBaseUrl(req)}/customer` });
    res.status(201).json({ success: true });
  }));

  router.post('/auth/register-pharmacy', limits.register, asyncHandler(async (req, res) => {
    const { email, password, pharmacyData, documents, acceptTerms } = req.body || {};
    const result = await registerPharmacy({
      email,
      password,
      acceptTerms,
      pharmacy: pharmacyData,
      documents,
      redirectTo: `${appBaseUrl(req)}/pharmacy`,
    });
    res.status(201).json(result);
  }));

  // Called once every document has uploaded: the application is complete, so admins are alerted.
  router.post('/auth/register-pharmacy/:applicationId/complete', limits.registrationComplete, asyncHandler(async (req, res) => {
    res.json(await completePharmacyRegistration({ applicationId: uuidParam(req, 'applicationId') }));
  }));

  router.post('/auth/reset-password', limits.passwordResetByIp, limits.passwordResetByEmail, asyncHandler(async (req, res) => {
    await requestPasswordReset({ email: req.body?.email, redirectTo: `${appBaseUrl(req)}/reset-password` });
    res.json({ success: true, message: 'If an account with that email exists, a password reset link will be sent shortly.' });
  }));

  // ---- Contact -----------------------------------------------------------------
  router.post('/contact', limits.contact, optionalUser, asyncHandler(async (req, res) => {
    const result = await submitContactRequest({ ...(req.body || {}), userId: req.auth?.user?.id });
    res.status(result.accepted ? 201 : 200).json({ success: true });
  }));

  // ---- Checkout --------------------------------------------------------------
  router.post('/checkout-session', requireUser, limits.checkout, asyncHandler(async (req, res) => {
    const session = await createCheckoutSession({
      userId: req.auth.user.id,
      items: req.body?.items,
      shippingAddress: req.body?.shippingAddress,
      fulfillmentMethod: req.body?.fulfillmentMethod,
      recipient: req.body?.recipient,
    });
    res.status(201).json(session);
  }));

  router.post('/finalize-order', requireUser, limits.finalize, asyncHandler(async (req, res) => {
    const { order } = await finalizeCheckout(req.body?.reference, { userId: req.auth.user.id });
    res.json({ order });
  }));

  // Paystack calls this for every charge, so orders are created even if the customer
  // closes the tab before the browser callback runs.
  router.post('/webhooks/paystack', asyncHandler(async (req, res) => {
    if (!isValidWebhookSignature(req.rawBody, req.get('x-paystack-signature'))) {
      return res.status(401).json({ message: 'Invalid signature' });
    }

    const { event, data } = req.body || {};
    if (event !== 'charge.success' || !data?.reference?.startsWith?.('OMAB-')) {
      return res.sendStatus(200);
    }

    try {
      await finalizeCheckout(data.reference);
    } catch (error) {
      // Business failures are recorded on the transaction; acknowledging stops pointless retries.
      // Infrastructure failures (5xx) propagate so Paystack retries later.
      if (!(error?.status && error.status < 500)) throw error;
      console.warn(`Paystack webhook for ${data.reference}: ${error.message}`);
    }
    return res.sendStatus(200);
  }));

  // ---- Pharmacy operations ---------------------------------------------------
  router.post('/orders/:orderId/status', requireUser, limits.pharmacyActions, asyncHandler(async (req, res) => {
    const orderId = uuidParam(req, 'orderId');
    const status = req.body?.status;
    if (!ORDER_STATUSES.includes(status)) throw badRequest('Invalid order status.');

    const { data: current, error: readError } = await req.auth.db.from('orders').select('status, fulfillment_method').eq('id', orderId).maybeSingle();
    if (readError) throw fromDatabaseError(readError);
    if (current && current.status !== status && !canTransitionOrder(current.status, status, current.fulfillment_method)) {
      throw badRequest(`An order cannot move from ${current.status} to ${status}.`);
    }

    const { data, error } = await req.auth.db
      .rpc('update_order_status_and_notify', { p_order_id: orderId, p_new_status: status })
      .single();
    if (error) throw fromDatabaseError(error, 'Unable to update order status.');
    res.json({ order: data });
  }));

  router.get('/prescriptions/:prescriptionId/files', requireUser, limits.prescriptionFiles, asyncHandler(async (req, res) => {
    const result = await getPrescriptionFiles({ auth: req.auth, prescriptionId: uuidParam(req, 'prescriptionId') });
    res.set('Cache-Control', 'no-store');
    res.json(result);
  }));

  router.post('/prescriptions/:prescriptionId/review', requireUser, limits.pharmacyActions, asyncHandler(async (req, res) => {
    const prescriptionId = uuidParam(req, 'prescriptionId');
    const { status, notes = '', details } = req.body || {};
    if (!['verified', 'rejected'].includes(status)) throw badRequest('Invalid prescription status.');

    const { data, error } = await req.auth.db
      .rpc('review_prescription_and_notify', {
        p_prescription_id: prescriptionId,
        p_status: status,
        p_pharmacist_notes: typeof notes === 'string' ? notes : '',
        p_details: status === 'verified' ? parseReviewDetails(details) : {},
      })
      .single();
    if (error) throw fromDatabaseError(error, 'Unable to review prescription.');

    if (data?.customer_email) {
      const { subject, html } = emailTemplates.prescriptionUpdate({
        status,
        notes: data.pharmacist_notes,
        appUrl: config.appUrl,
      });
      await sendEmailSafely({ to: data.customer_email, subject, html }, `prescription ${prescriptionId}`);
    }

    res.json({ review: data });
  }));

  // ---- Pharmacy applications -------------------------------------------------------
  router.post('/pharmacy/reapply', requireUser, limits.register, asyncHandler(async (req, res) => {
    const result = await resubmitPharmacyApplication({
      auth: req.auth,
      pharmacy: req.body?.pharmacyData,
      documents: req.body?.documents,
    });
    res.json(result);
  }));

  router.post('/admin/pharmacies/:pharmacyId/status', requireUser, requireAdmin, limits.admin, asyncHandler(async (req, res) => {
    const result = await setPharmacyStatus({
      auth: req.auth,
      pharmacyId: uuidParam(req, 'pharmacyId'),
      status: req.body?.status,
      reason: req.body?.reason,
    });
    res.json(result);
  }));

  // ---- Your data (NDPA access, portability and erasure) -------------------------
  router.get('/account/export', requireUser, limits.dataExport, asyncHandler(async (req, res) => {
    const data = await exportAccountData({ user: req.auth.user });
    const date = new Date().toISOString().slice(0, 10);
    res.set({
      'Cache-Control': 'no-store',
      'Content-Disposition': `attachment; filename="omab-data-${date}.json"`,
    });
    res.json(data);
  }));

  router.post('/account/delete', requireUser, limits.accountDeletion, asyncHandler(async (req, res) => {
    const result = await deleteCustomerAccount({
      user: req.auth.user,
      profile: req.auth.profile,
      password: req.body?.password,
      confirmation: req.body?.confirmation,
    });
    res.json({ success: true, ...result });
  }));

  // ---- Administration ------------------------------------------------------------
  router.post('/admin/create-account', requireUser, requireSuperadmin, limits.admin, asyncHandler(async (req, res) => {
    const { email, password, fullName } = req.body || {};
    const user = await createAdminAccount({ email, password, fullName });
    res.status(201).json({ user });
  }));

  router.post('/admin/users/:userId/role', requireUser, requireSuperadmin, limits.admin, asyncHandler(async (req, res) => {
    const user = await setUserRole({
      actorId: req.auth.user.id,
      targetId: uuidParam(req, 'userId'),
      role: req.body?.role,
    });
    res.json({ user });
  }));

  return router;
};
