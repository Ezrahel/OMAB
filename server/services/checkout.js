import { randomUUID } from 'node:crypto';
import { deliveryFeeFor, FULFILLMENT_METHODS, resolveUnitPrice, roundNaira, toKobo } from '../../shared/pricing.js';
import { isPhoneLike, normalizePhone } from '../../shared/validation.js';
import { describeShortfalls, findPrescriptionShortfalls, lagosToday } from '../../shared/prescriptions.js';
import { badRequest, conflict, fromDatabaseError, HttpError, notFound } from '../lib/http.js';
import { getServiceClient } from '../lib/supabase.js';
import { config } from '../config.js';
import { assessPayment, auditablePayment, fetchTransaction } from './paystack.js';
import { sendEmailSafely } from './email.js';
import { emailTemplates } from './emailTemplates.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_LINES = 50;
const MAX_QUANTITY_PER_LINE = 10_000;
const MAX_ADDRESS_LENGTH = 500;

const STALE_BAG_MESSAGE = 'Some items in your bag are no longer available. Please refresh your bag and try again.';

/**
 * Normalises raw cart input: validates ids and quantities and merges duplicate lines.
 * @returns {{ inventory_id: string, product_id: string, quantity: number }[]}
 */
export const parseCartItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) throw badRequest('Your bag is empty.');
  if (items.length > MAX_LINES) throw badRequest(`An order can contain at most ${MAX_LINES} different items.`);

  const merged = new Map();
  for (const raw of items) {
    const inventoryId = String(raw?.inventory_id ?? '');
    const productId = String(raw?.product_id ?? '');
    const quantity = raw?.quantity;

    if (!UUID_PATTERN.test(inventoryId) || !UUID_PATTERN.test(productId)) {
      throw badRequest('Your bag contains an invalid item.');
    }
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > MAX_QUANTITY_PER_LINE) {
      throw badRequest('Item quantities must be whole numbers greater than zero.');
    }

    const existing = merged.get(inventoryId);
    if (existing) {
      if (existing.product_id !== productId) throw badRequest('Your bag contains an invalid item.');
      existing.quantity += quantity;
    } else {
      merged.set(inventoryId, { inventory_id: inventoryId, product_id: productId, quantity });
    }
  }
  return [...merged.values()];
};

export const parseShippingAddress = (value) => {
  const address = typeof value === 'string' ? value.trim() : '';
  if (address.length < 10) throw badRequest('Please enter a complete delivery address.');
  if (address.length > MAX_ADDRESS_LENGTH) throw badRequest('Delivery address is too long.');
  return address;
};

/**
 * Validates how the order reaches the customer.
 * @returns {{ method: 'delivery'|'pickup', address: string|null, recipient: {name: string, phone: string}|null }}
 */
export const parseFulfilment = ({ fulfillmentMethod = 'delivery', shippingAddress, recipient } = {}) => {
  if (!FULFILLMENT_METHODS.includes(fulfillmentMethod)) throw badRequest('Choose delivery or pickup.');
  const address = fulfillmentMethod === 'delivery' ? parseShippingAddress(shippingAddress) : null;

  let parsedRecipient = null;
  if (recipient) {
    const name = typeof recipient.name === 'string' ? recipient.name.trim() : '';
    const phone = normalizePhone(recipient.phone);
    if (name.length < 2 || name.length > 120) throw badRequest('Please enter the name of the person receiving this order.');
    if (!isPhoneLike(phone)) throw badRequest('Please enter a valid Nigerian phone number for the recipient.');
    parsedRecipient = { name, phone };
  }

  return { method: fulfillmentMethod, address, recipient: parsedRecipient };
};

/**
 * Prices a parsed cart against inventory rows loaded from the database.
 * Pure: all I/O happens in the caller, which keeps this unit-testable.
 *
 * @param {ReturnType<typeof parseCartItems>} cartItems
 * @param {Array<object>} inventoryRows rows of pharmacy_inventory with `product` and `pharmacy` embedded
 */
export const buildQuote = (cartItems, inventoryRows, method = 'delivery') => {
  const rowsById = new Map((inventoryRows || []).map((row) => [row.id, row]));
  let pharmacyId = null;
  const prescriptionLines = [];

  const lines = cartItems.map((item) => {
    const row = rowsById.get(item.inventory_id);
    if (!row || row.product_id !== item.product_id || !row.product) throw badRequest(STALE_BAG_MESSAGE);

    const name = row.product.name || 'An item';
    if (row.pharmacy?.status !== 'approved') throw badRequest(`${name} is sold by a pharmacy that is not currently accepting orders.`);
    if (pharmacyId && pharmacyId !== row.pharmacy_id) throw badRequest('An order can only contain items from one pharmacy.');
    pharmacyId = row.pharmacy_id;

    if (row.is_available === false) throw badRequest(`${name} is not currently available.`);
    if (!Number.isInteger(row.stock_level) || row.stock_level < item.quantity) {
      throw badRequest(`${name} only has ${Math.max(0, row.stock_level || 0)} units left.`);
    }

    if (row.product.type === 'pom') {
      prescriptionLines.push({ product_id: row.product_id, product_name: name, quantity: item.quantity });
    }
    const { unitPrice, isBulk } = resolveUnitPrice(row, item.quantity);

    return {
      inventory_id: row.id,
      pharmacy_id: row.pharmacy_id,
      product_id: row.product_id,
      product_name: name,
      quantity: item.quantity,
      unit_price: roundNaira(unitPrice),
      is_bulk_price: isBulk,
    };
  });

  const subtotal = roundNaira(lines.reduce((sum, line) => sum + line.unit_price * line.quantity, 0));
  const deliveryFee = deliveryFeeFor(method);

  return {
    pharmacyId,
    lines,
    subtotal,
    deliveryFee,
    total: roundNaira(subtotal + deliveryFee),
    requiresPrescription: prescriptionLines.length > 0,
    prescriptionLines,
  };
};

/**
 * Prescription-only lines that the customer's verified, unexpired prescriptions don't cover.
 * finalize_paid_order repeats this check and consumes the quantity; this one fails early,
 * before the customer pays.
 */
const prescriptionShortfallsFor = async (userId, lines) => {
  const today = lagosToday();
  const { data, error } = await getServiceClient()
    .from('prescription_items')
    .select('product_id, quantity_approved, quantity_dispensed, prescription:prescriptions!inner(customer_id, status, valid_until)')
    .in('product_id', [...new Set(lines.map((line) => line.product_id))])
    .eq('prescription.customer_id', userId)
    .eq('prescription.status', 'verified')
    .gte('prescription.valid_until', today);
  if (error) throw error;
  return findPrescriptionShortfalls(lines, data, today);
};

/**
 * Prices the bag on the server and records an `initiated` payment transaction.
 * The returned reference and amount are what the browser hands to Paystack.
 */
export const createCheckoutSession = async ({ userId, items, shippingAddress, fulfillmentMethod, recipient }) => {
  const cartItems = parseCartItems(items);
  const fulfilment = parseFulfilment({ fulfillmentMethod, shippingAddress, recipient });
  const db = getServiceClient();

  const { data: inventoryRows, error } = await db
    .from('pharmacy_inventory')
    .select(`
      id, pharmacy_id, product_id, stock_level, is_available, price, bulk_price, bulk_min_quantity,
      product:products(id, name, type),
      pharmacy:pharmacies(id, status)
    `)
    .in('id', cartItems.map((item) => item.inventory_id));
  if (error) throw error;

  const quote = buildQuote(cartItems, inventoryRows, fulfilment.method);

  if (quote.requiresPrescription) {
    const shortfalls = await prescriptionShortfallsFor(userId, quote.prescriptionLines);
    if (shortfalls.length > 0) {
      throw new HttpError(422, describeShortfalls(shortfalls), { code: 'PRESCRIPTION_REQUIRED', details: { shortfalls } });
    }
  }

  const reference = `OMAB-${randomUUID()}`;
  const { error: insertError } = await db.from('payment_transactions').insert({
    user_id: userId,
    amount: quote.total,
    currency: 'NGN',
    status: 'initiated',
    reference,
    metadata: {
      pharmacy_id: quote.pharmacyId,
      subtotal: quote.subtotal,
      delivery_fee: quote.deliveryFee,
      total_amount: quote.total,
      fulfillment_method: fulfilment.method,
      shipping_address: fulfilment.address,
      recipient: fulfilment.recipient,
      items: quote.lines,
    },
  });
  if (insertError) throw insertError;

  return {
    reference,
    amount: quote.total,
    amountKobo: toKobo(quote.total),
    subtotal: quote.subtotal,
    deliveryFee: quote.deliveryFee,
    fulfillmentMethod: fulfilment.method,
    items: quote.lines,
  };
};

const ORDER_SELECT = `
  id, status, payment_status, total_amount, shipping_address, created_at, fulfillment_method, recipient_name, recipient_phone,
  pharmacy:pharmacies(id, name),
  items:order_items(id, quantity, unit_price, product:products(id, name, image_url, type))
`;

const loadOrder = async (orderId) => {
  const { data, error } = await getServiceClient().from('orders').select(ORDER_SELECT).eq('id', orderId).single();
  if (error) throw error;
  return data;
};

const flagTransaction = async (transactionId, status, reason, payment) => {
  const { error } = await getServiceClient()
    .from('payment_transactions')
    .update({
      status,
      failure_reason: reason,
      updated_at: new Date().toISOString(),
      ...(payment ? { gateway_response: auditablePayment(payment) } : {}),
    })
    .eq('id', transactionId);
  if (error) console.error('Failed to flag payment transaction', transactionId, error);
};

const sendOrderConfirmation = async (order, customerEmail) => {
  if (!customerEmail) return;
  const { subject, html } = emailTemplates.orderConfirmation({
    orderNumber: order.id.slice(0, 8).toUpperCase(),
    total: order.total_amount,
    appUrl: config.appUrl,
  });
  await sendEmailSafely({ to: customerEmail, subject, html }, `order ${order.id}`);
};

/**
 * Verifies a checkout's payment with Paystack and turns it into an order.
 * Safe to call repeatedly and concurrently (browser callback + webhook): the database
 * function locks the transaction row and creates at most one order per reference.
 *
 * @param {string} reference
 * @param {{ userId?: string }} [options] when given, the transaction must belong to this user
 * @returns {Promise<{ order: object, created: boolean }>}
 */
export const finalizeCheckout = async (reference, { userId } = {}) => {
  if (typeof reference !== 'string' || !reference.startsWith('OMAB-')) throw badRequest('Invalid payment reference.');
  const db = getServiceClient();

  const { data: transaction, error } = await db
    .from('payment_transactions')
    .select('id, user_id, amount, status, order_id')
    .eq('reference', reference)
    .maybeSingle();
  if (error) throw error;
  if (!transaction || (userId && transaction.user_id !== userId)) throw notFound('Payment transaction not found.');

  if (transaction.order_id) {
    return { order: await loadOrder(transaction.order_id), created: false };
  }
  if (transaction.status === 'requires_attention') {
    throw conflict(`We received your payment but could not complete the order automatically. Our team will resolve it — quote reference ${reference}.`);
  }

  const payment = await fetchTransaction(reference);
  if (payment.status !== 'success') {
    if (['failed', 'abandoned'].includes(payment.status)) {
      await flagTransaction(transaction.id, payment.status, `Gateway reported ${payment.status}`, payment);
    }
    throw new HttpError(402, 'Payment has not been completed.');
  }

  const problem = assessPayment(payment, { reference, amountKobo: toKobo(transaction.amount) });
  if (problem) {
    await flagTransaction(transaction.id, 'requires_attention', problem, payment);
    throw conflict(`${problem} Our team has been notified — quote reference ${reference}.`);
  }

  const { data: rows, error: finalizeError } = await db.rpc('finalize_paid_order', {
    p_reference: reference,
    p_payment: auditablePayment(payment),
  });

  if (finalizeError) {
    const mapped = fromDatabaseError(finalizeError, 'Unable to complete your order.');
    if (mapped.status < 500) {
      // Paid, but the order can no longer be fulfilled (stock ran out, pharmacy suspended, …).
      await flagTransaction(transaction.id, 'requires_attention', finalizeError.message, payment);
      throw conflict(`${finalizeError.message} Your payment was received and will be refunded or fulfilled by our team — quote reference ${reference}.`);
    }
    throw mapped;
  }

  const result = Array.isArray(rows) ? rows[0] : rows;
  const order = await loadOrder(result.order_id);

  if (result.created) {
    const { data: customer } = await db.from('profiles').select('email').eq('id', transaction.user_id).maybeSingle();
    await sendOrderConfirmation(order, customer?.email);
  }

  return { order, created: Boolean(result.created) };
};
