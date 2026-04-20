import express from 'express';
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { emailTemplates } from './src/utils/emails.js';

// Load environment variables from .env.local
dotenv.config({ path: '.env.local' });

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5001;
const DELIVERY_FEE = 1500;

app.use(express.json());

const requireEnv = (name) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not configured`);
  }
  return value;
};

const getSupabaseConfig = () => ({
  url: requireEnv('VITE_SUPABASE_URL'),
  anonKey: requireEnv('VITE_SUPABASE_ANON_KEY'),
});

const normalizeEmail = (email) => email.trim().toLowerCase();

const createServiceRoleSupabaseClient = () => {
  const { url } = getSupabaseConfig();
  const serviceRoleKey = requireEnv('SUPABASE_SERVICE_ROLE_KEY');

  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
};

const createAuthedSupabaseClient = (accessToken) => {
  const { url, anonKey } = getSupabaseConfig();
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
};

const createAnonSupabaseClient = () => {
  const { url, anonKey } = getSupabaseConfig();
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
};

const getAccessToken = (req) => {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
};

const sendResendEmail = async ({ to, subject, html }) => {
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    throw new Error('Transactional email delivery is not configured. Set RESEND_API_KEY to send order and prescription emails.');
  }

  if (!to || !subject || !html) {
    throw new Error('Transactional email payload is incomplete.');
  }

  const recipients = Array.isArray(to) ? to : [to];
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${resendApiKey}`,
    },
    body: JSON.stringify({
      from: process.env.RESEND_FROM_EMAIL || 'OMAB Pharma <onboarding@resend.dev>',
      to: recipients,
      subject,
      html,
    }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || 'Failed to send transactional email');
  }
};

const getAppBaseUrl = (req) => {
  const configuredBaseUrl =
    process.env.APP_URL ||
    process.env.VITE_APP_URL ||
    process.env.SITE_URL ||
    process.env.VERCEL_URL;

  if (configuredBaseUrl) {
    if (configuredBaseUrl.startsWith('http://') || configuredBaseUrl.startsWith('https://')) {
      return configuredBaseUrl.replace(/\/$/, '');
    }

    return `https://${configuredBaseUrl.replace(/\/$/, '')}`;
  }

  return `${req.protocol}://${req.get('host')}`;
};

const getAuthRedirectUrl = (req, pathname) => `${getAppBaseUrl(req)}${pathname}`;

const encodeStoragePathSegment = (value) =>
  String(value || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');

const DUPLICATE_EMAIL_MESSAGE = 'This email is already registered. Please sign in or use a different email.';
const GENERIC_RESET_MESSAGE = 'If an account with that email exists, a password reset link will be sent shortly.';
const RESET_SERVICE_UNAVAILABLE_MESSAGE = 'We could not send a password reset email right now. Please try again shortly.';

const isDuplicateEmailError = (error) => {
  const message = String(error?.message || '').toLowerCase();
  return (
    error?.code === '23505' ||
    message.includes('already registered') ||
    message.includes('user already registered') ||
    message.includes('duplicate key value violates unique constraint') ||
    message.includes('duplicate') && message.includes('email')
  );
};

const toRegistrationErrorMessage = (error, fallbackMessage) => {
  if (isDuplicateEmailError(error)) {
    return DUPLICATE_EMAIL_MESSAGE;
  }

  return error?.message || fallbackMessage;
};

const isUserLookupError = (error) => {
  const message = String(error?.message || '').toLowerCase();
  return (
    message.includes('user not found') ||
    message.includes('email not found') ||
    message.includes('unable to find user') ||
    message.includes('no user found')
  );
};

const assertEmailAvailable = async (supabase, email) => {
  const [{ data: matchingProfiles, error: profileError }, { data: matchingPharmacies, error: pharmacyError }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id')
      .ilike('email', email)
      .limit(1),
    supabase
      .from('pharmacies')
      .select('id')
      .ilike('email', email)
      .limit(1),
  ]);

  if (profileError || pharmacyError) {
    throw new Error(profileError?.message || pharmacyError?.message || 'Unable to verify email uniqueness.');
  }

  if ((matchingProfiles?.length || 0) > 0 || (matchingPharmacies?.length || 0) > 0) {
    throw new Error(DUPLICATE_EMAIL_MESSAGE);
  }
};

const uploadPharmacyDocument = async (supabase, userId, document, index) => {
  if (!document?.base64) {
    throw new Error(`Document ${index + 1} is missing file data.`);
  }

  const originalName = document.name || 'document';
  const extension = originalName.includes('.') ? originalName.split('.').pop() : 'bin';
  const baseName = originalName.includes('.') ? originalName.slice(0, originalName.lastIndexOf('.')) : originalName;
  const fileName = `${Date.now()}_${index}_${encodeStoragePathSegment(baseName)}`;
  const storagePath = `${userId}/${fileName}.${encodeStoragePathSegment(extension)}`;
  const fileBuffer = Buffer.from(document.base64, 'base64');

  const { error } = await supabase.storage
    .from('pharmacy-docs')
    .upload(storagePath, fileBuffer, {
      contentType: document.type || 'application/octet-stream',
      upsert: false,
    });

  if (error) {
    throw new Error(error.message || 'Unable to upload pharmacy document.');
  }

  return storagePath;
};

const cleanupPharmacySignupArtifacts = async (supabase, { userId, documentPaths = [] }) => {
  const cleanupErrors = [];

  if (documentPaths.length > 0) {
    const { error } = await supabase.storage.from('pharmacy-docs').remove(documentPaths);
    if (error) {
      cleanupErrors.push(`document cleanup failed: ${error.message}`);
    }
  }

  if (userId) {
    const { error: pharmacyDeleteError } = await supabase
      .from('pharmacies')
      .delete()
      .eq('user_id', userId);

    if (pharmacyDeleteError) {
      cleanupErrors.push(`pharmacy cleanup failed: ${pharmacyDeleteError.message}`);
    }

    const { error: userDeleteError } = await supabase.auth.admin.deleteUser(userId);
    if (userDeleteError) {
      cleanupErrors.push(`auth cleanup failed: ${userDeleteError.message}`);
    }
  }

  return cleanupErrors;
};

const getAuthenticatedContext = async (req) => {
  const accessToken = getAccessToken(req);

  if (!accessToken) {
    return { status: 401, body: { message: 'Authentication required' } };
  }

  const supabase = createAuthedSupabaseClient(accessToken);
  const { data: { user }, error: userError } = await supabase.auth.getUser(accessToken);

  if (userError || !user) {
    return { status: 401, body: { message: 'Invalid session' } };
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    return { status: 400, body: { message: profileError.message } };
  }

  return { supabase, user, profile };
};

const parseCartItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Your cart is empty.');
  }

  const merged = new Map();

  for (const rawItem of items) {
    const inventoryId = rawItem.inventory_id;
    const productId = rawItem.product_id;
    const quantity = Number.parseInt(rawItem.quantity, 10);

    if (!inventoryId || !productId || !Number.isInteger(quantity) || quantity <= 0) {
      throw new Error('Cart contains invalid items.');
    }

    const current = merged.get(inventoryId);
    if (current) {
      current.quantity += quantity;
      continue;
    }

    merged.set(inventoryId, {
      inventory_id: inventoryId,
      product_id: productId,
      quantity,
    });
  }

  return [...merged.values()];
};

const buildCheckoutSnapshot = async (supabase, userId, items) => {
  const inventoryIds = items.map((item) => item.inventory_id);
  const { data: inventoryRows, error: inventoryError } = await supabase
    .from('pharmacy_inventory')
    .select(`
      id,
      pharmacy_id,
      product_id,
      stock_level,
      is_available,
      price,
      product:products(id, name, type)
    `)
    .in('id', inventoryIds);

  if (inventoryError) {
    throw new Error(inventoryError.message);
  }

  if (!inventoryRows || inventoryRows.length !== inventoryIds.length) {
    throw new Error('One or more cart items are no longer available.');
  }

  const inventoryById = new Map(inventoryRows.map((row) => [row.id, row]));
  const quotedItems = [];
  let subtotal = 0;
  let pharmacyId = null;
  let hasPomItems = false;

  for (const item of items) {
    const inventory = inventoryById.get(item.inventory_id);

    if (!inventory || inventory.product_id !== item.product_id) {
      throw new Error('Cart contains stale inventory data.');
    }

    if (pharmacyId && pharmacyId !== inventory.pharmacy_id) {
      throw new Error('Checkout only supports one pharmacy per order.');
    }

    pharmacyId = inventory.pharmacy_id;

    if (!inventory.is_available) {
      throw new Error(`${inventory.product?.name || 'A product'} is not currently available.`);
    }

    if (inventory.stock_level < item.quantity) {
      throw new Error(`${inventory.product?.name || 'A product'} only has ${inventory.stock_level} units left.`);
    }

    const unitPrice = Number(inventory.price);
    subtotal += unitPrice * item.quantity;
    hasPomItems = hasPomItems || inventory.product?.type === 'pom';

    quotedItems.push({
      inventory_id: inventory.id,
      pharmacy_id: inventory.pharmacy_id,
      product_id: inventory.product_id,
      product_name: inventory.product?.name || 'Unnamed product',
      quantity: item.quantity,
      unit_price: unitPrice,
    });
  }

  if (hasPomItems) {
    const { data: prescriptions, error: prescriptionError } = await supabase
      .from('prescriptions')
      .select('id')
      .eq('customer_id', userId)
      .eq('status', 'verified')
      .limit(1);

    if (prescriptionError) {
      throw new Error(prescriptionError.message);
    }

    if (!prescriptions || prescriptions.length === 0) {
      throw new Error('A verified prescription is required for this order.');
    }
  }

  return {
    pharmacyId,
    items: quotedItems,
    subtotal,
    deliveryFee: DELIVERY_FEE,
    total: subtotal + DELIVERY_FEE,
  };
};

app.post('/api/checkout-session', async (req, res) => {
  try {
    const authContext = await getAuthenticatedContext(req);
    if (authContext.status) {
      return res.status(authContext.status).json(authContext.body);
    }
    const { supabase, user } = authContext;

    const items = parseCartItems(req.body.items);
    const checkout = await buildCheckoutSnapshot(supabase, user.id, items);
    const reference = `OMAB-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;

    const { error: txError } = await supabase
      .from('payment_transactions')
      .insert([{
        user_id: user.id,
        amount: checkout.total,
        status: 'initiated',
        reference,
        metadata: {
          pharmacy_id: checkout.pharmacyId,
          subtotal: checkout.subtotal,
          delivery_fee: checkout.deliveryFee,
          total_amount: checkout.total,
          items: checkout.items,
        },
      }]);

    if (txError) {
      throw new Error(txError.message);
    }

    return res.json({
      reference,
      amount: checkout.total,
      amount_kobo: Math.round(checkout.total * 100),
      subtotal: checkout.subtotal,
      deliveryFee: checkout.deliveryFee,
      pharmacyId: checkout.pharmacyId,
      items: checkout.items,
    });
  } catch (error) {
    return res.status(400).json({ message: error.message || 'Unable to prepare checkout session' });
  }
});

// Paystack Verification Endpoint
app.post('/api/verify-payment', async (req, res) => {
  const { reference } = req.body;
  const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY;

  if (!reference) {
    return res.status(400).json({ status: 'error', message: 'Missing transaction reference' });
  }

  if (!PAYSTACK_SECRET_KEY || PAYSTACK_SECRET_KEY === 'sk_test_placeholder_key_please_replace') {
    console.error('PAYSTACK_SECRET_KEY not configured or is a placeholder');
    return res.status(500).json({ status: 'error', message: 'Payment gateway configuration error' });
  }

  try {
    const response = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
      },
    });

    const data = await response.json();

    if (data.status && data.data.status === 'success') {
      return res.json({
        verified: true,
        data: data.data,
      });
    }

    return res.status(400).json({
      verified: false,
      message: data.message || 'Verification failed',
    });
  } catch (error) {
    console.error('Paystack Verification Error:', error);
    return res.status(500).json({ status: 'error', message: 'Internal server error during verification' });
  }
});

app.post('/api/finalize-order', async (req, res) => {
  const { reference, shippingAddress } = req.body;

  if (!reference || !shippingAddress?.trim()) {
    return res.status(400).json({ message: 'Payment reference and shipping address are required.' });
  }

  try {
    const authContext = await getAuthenticatedContext(req);
    if (authContext.status) {
      return res.status(authContext.status).json(authContext.body);
    }
    const { supabase, user } = authContext;

    const { data: transaction, error: txError } = await supabase
      .from('payment_transactions')
      .select('*')
      .eq('reference', reference)
      .eq('user_id', user.id)
      .maybeSingle();

    if (txError) {
      throw new Error(txError.message);
    }

    if (!transaction) {
      throw new Error('Payment transaction not found.');
    }

    const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY;
    if (!PAYSTACK_SECRET_KEY || PAYSTACK_SECRET_KEY === 'sk_test_placeholder_key_please_replace') {
      throw new Error('Payment gateway configuration error');
    }

    const verifyResponse = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
      },
    });

    const verifyData = await verifyResponse.json();
    if (!verifyResponse.ok || !verifyData.status || verifyData.data?.status !== 'success') {
      throw new Error(verifyData.message || 'Payment verification failed');
    }

    const paidAmount = Number(verifyData.data.amount) / 100;
    if (Math.abs(paidAmount - Number(transaction.amount)) > 0.001) {
      await supabase
        .from('payment_transactions')
        .update({
          status: 'failed',
          gateway_response: verifyData.data,
        })
        .eq('id', transaction.id);

      return res.status(409).json({
        message: 'Verified payment amount does not match the approved checkout amount.',
      });
    }

    const { data: finalized, error: finalizeError } = await supabase
      .rpc('finalize_paid_order', {
        p_reference: reference,
        p_shipping_address: shippingAddress.trim(),
      })
      .single();

    if (finalizeError) {
      throw new Error(finalizeError.message);
    }

    await supabase
      .from('payment_transactions')
      .update({
        status: 'success',
        gateway_response: verifyData.data,
      })
      .eq('id', transaction.id);

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select(`
        *,
        pharmacy:pharmacies(id, name, user_id),
        items:order_items(
          *,
          product:products(id, name, image_url, type)
        )
      `)
      .eq('id', finalized.order_id)
      .single();

    if (orderError) {
      throw new Error(orderError.message);
    }

    const { error: notificationError } = await supabase.rpc('notify_new_order', {
      p_order_id: finalized.order_id,
    });
    if (notificationError) {
      console.error('Order notification error:', notificationError);
    }

    try {
      const { subject, html } = emailTemplates.orderConfirmation(
        order.id.slice(0, 8).toUpperCase(),
        Number(order.total_amount)
      );
      await sendResendEmail({
        to: user.email,
        subject,
        html,
      });
    } catch (emailError) {
      console.error('Order confirmation email error:', emailError);
    }

    return res.json({ order });
  } catch (error) {
    return res.status(400).json({ message: error.message || 'Unable to finalize order' });
  }
});

app.post('/api/orders/:orderId/status', async (req, res) => {
  const { orderId } = req.params;
  const { status } = req.body;

  if (!status) {
    return res.status(400).json({ message: 'Order status is required.' });
  }

  try {
    const authContext = await getAuthenticatedContext(req);
    if (authContext.status) {
      return res.status(authContext.status).json(authContext.body);
    }
    const { supabase } = authContext;

    const { data: order, error } = await supabase
      .rpc('update_order_status_and_notify', {
        p_order_id: orderId,
        p_new_status: status,
      })
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return res.json({ order });
  } catch (error) {
    return res.status(400).json({ message: error.message || 'Unable to update order status' });
  }
});

app.post('/api/prescriptions/:prescriptionId/review', async (req, res) => {
  const { prescriptionId } = req.params;
  const { status, notes = '' } = req.body;

  if (!status) {
    return res.status(400).json({ message: 'Prescription status is required.' });
  }

  try {
    const authContext = await getAuthenticatedContext(req);
    if (authContext.status) {
      return res.status(authContext.status).json(authContext.body);
    }
    const { supabase } = authContext;

    const { data: reviewResult, error } = await supabase
      .rpc('review_prescription_and_notify', {
        p_prescription_id: prescriptionId,
        p_status: status,
        p_pharmacist_notes: notes,
      })
      .single();

    if (error) {
      throw new Error(error.message);
    }

    if (reviewResult?.customer_email) {
      try {
        const { subject, html } = emailTemplates.prescriptionUpdate(status, notes);
        await sendResendEmail({
          to: reviewResult.customer_email,
          subject,
          html,
        });
      } catch (emailError) {
        console.error('Prescription update email error:', emailError);
      }
    }

    return res.json({ review: reviewResult });
  } catch (error) {
    return res.status(400).json({ message: error.message || 'Unable to review prescription' });
  }
});

app.post('/api/auth/register-customer', async (req, res) => {
  const { email, password, fullName } = req.body;

  if (!email || !password || !fullName) {
    return res.status(400).json({ message: 'Email, password, and full name are required.' });
  }

  try {
    const normalizedEmail = normalizeEmail(email);
    const adminSupabase = createServiceRoleSupabaseClient();
    const anonSupabase = createAnonSupabaseClient();

    await assertEmailAvailable(adminSupabase, normalizedEmail);

    const { data, error } = await anonSupabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: { full_name: fullName, role: 'customer' },
        emailRedirectTo: getAuthRedirectUrl(req, '/customer'),
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data?.user) {
      throw new Error('Account creation did not complete successfully.');
    }

    return res.status(201).json({ success: true });
  } catch (error) {
    return res.status(400).json({ message: toRegistrationErrorMessage(error, 'Unable to register account') });
  }
});

app.post('/api/auth/register-pharmacy', async (req, res) => {
  const { email, password, pharmacyData = {}, documents = [] } = req.body;
  const { pharmacyName, licenseNumber, address, phone } = pharmacyData;

  if (!email || !password || !pharmacyName || !licenseNumber || !address || !phone) {
    return res.status(400).json({ message: 'Pharmacy registration details are incomplete.' });
  }

  if (!Array.isArray(documents) || documents.length === 0) {
    return res.status(400).json({ message: 'Please upload your credentials (e.g. License, CAC).' });
  }

  const normalizedEmail = normalizeEmail(email);
  const adminSupabase = createServiceRoleSupabaseClient();
  const anonSupabase = createAnonSupabaseClient();
  let createdUserId = null;
  let documentPaths = [];

  try {
    await assertEmailAvailable(adminSupabase, normalizedEmail);

    const { data, error } = await anonSupabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: { role: 'pharmacy', full_name: pharmacyName },
        emailRedirectTo: getAuthRedirectUrl(req, '/pharmacy'),
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    createdUserId = data?.user?.id || null;

    if (!createdUserId) {
      throw new Error('Pharmacy account creation did not return the expected user details.');
    }

    for (const [index, document] of documents.entries()) {
      const storagePath = await uploadPharmacyDocument(adminSupabase, createdUserId, document, index);
      documentPaths.push(storagePath);
    }

    const { error: pharmacyInsertError } = await adminSupabase
      .from('pharmacies')
      .insert([{
        user_id: createdUserId,
        name: pharmacyName,
        license_number: licenseNumber,
        address,
        phone,
        email: normalizedEmail,
        status: 'pending',
        documents_url: documentPaths.join(','),
      }]);

    if (pharmacyInsertError) {
      throw new Error(pharmacyInsertError.message || 'Unable to store pharmacy profile.');
    }

    return res.status(201).json({ success: true, userId: createdUserId });
  } catch (error) {
    if (createdUserId) {
      const cleanupErrors = await cleanupPharmacySignupArtifacts(adminSupabase, {
        userId: createdUserId,
        documentPaths,
      });

      if (cleanupErrors.length > 0) {
        console.error('Pharmacy signup rollback failed:', cleanupErrors);
        return res.status(500).json({
          message: 'We could not complete pharmacy registration cleanly. Please contact support before trying again.',
        });
      }
    }

    return res.status(400).json({ message: toRegistrationErrorMessage(error, 'Unable to register pharmacy account') });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ message: 'Email is required.' });
  }

  try {
    const normalizedEmail = normalizeEmail(email);
    const anonSupabase = createAnonSupabaseClient();

    const { error } = await anonSupabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo: getAuthRedirectUrl(req, '/reset-password'),
    });

    if (error && isUserLookupError(error)) {
      return res.json({ success: true, message: GENERIC_RESET_MESSAGE });
    }

    if (error) {
      console.error('Password reset request error:', error);
      return res.status(503).json({ message: RESET_SERVICE_UNAVAILABLE_MESSAGE });
    }

    return res.json({ success: true, message: GENERIC_RESET_MESSAGE });
  } catch (error) {
    console.error('Password reset handler error:', error);
    return res.status(503).json({ message: RESET_SERVICE_UNAVAILABLE_MESSAGE });
  }
});

app.post('/api/admin/create-account', async (req, res) => {
  const { email, password, fullName, role = 'admin' } = req.body;

  if (!email || !password || !fullName) {
    return res.status(400).json({ message: 'Email, password, and full name are required.' });
  }

  try {
    const authContext = await getAuthenticatedContext(req);
    if (authContext.status) {
      return res.status(authContext.status).json(authContext.body);
    }
    const { profile } = authContext;
    const adminSupabase = createServiceRoleSupabaseClient();
    const normalizedEmail = normalizeEmail(email);

    if (!profile?.is_superadmin) {
      return res.status(403).json({ message: 'Only a super admin can create admin accounts.' });
    }

    await assertEmailAvailable(adminSupabase, normalizedEmail);

    const { data: authData, error: authError } = await adminSupabase.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: { role, full_name: fullName },
    });

    if (authError) {
      throw new Error(authError.message);
    }

    return res.json({
      user: authData.user,
      session: authData.session,
    });
  } catch (error) {
    return res.status(400).json({ message: error.message || 'Unable to create admin account' });
  }
});

// Serve static files from dist folder
app.use(express.static(join(__dirname, 'dist')));

// Handle SPA routing - serve index.html for all routes
app.get('*', (req, res) => {
  res.sendFile(join(__dirname, 'dist', 'index.html'));
});

// Export for Vercel serverless function
export default app;

if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on port ${PORT}`);
  });
}
