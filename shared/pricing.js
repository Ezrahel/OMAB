/**
 * Pricing rules shared by the browser (cart display) and the server (authoritative quote).
 *
 * The server always re-prices from the database. The client uses the same function so the
 * figures a customer sees in their bag match what Paystack will charge.
 */

export const DELIVERY_FEE_NGN = 1500;

export const FULFILLMENT_METHODS = Object.freeze(['delivery', 'pickup']);

/** Pickup from the pharmacy is free; delivery carries a flat fee. */
export const deliveryFeeFor = (method) => (method === 'pickup' ? 0 : DELIVERY_FEE_NGN);

const toNumber = (value) => {
  // Number(null) and Number('') are 0 — a missing price must never become a free item.
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/**
 * Whether an inventory offer has a usable wholesale tier.
 * @param {{ bulk_price?: number|string|null, bulk_min_quantity?: number|string|null }} offer
 */
export const hasBulkTier = (offer) => {
  const bulkPrice = toNumber(offer?.bulk_price);
  const minQuantity = toNumber(offer?.bulk_min_quantity);
  return bulkPrice !== null && bulkPrice > 0 && minQuantity !== null && minQuantity >= 2;
};

/**
 * Unit price for a pharmacy inventory offer at a given quantity.
 * The wholesale tier applies once the quantity reaches the offer's minimum.
 *
 * @param {{ price: number|string, bulk_price?: number|string|null, bulk_min_quantity?: number|string|null }} offer
 * @param {number} quantity
 * @returns {{ unitPrice: number, isBulk: boolean }}
 */
export const resolveUnitPrice = (offer, quantity) => {
  const retail = toNumber(offer?.price);
  if (retail === null || retail < 0) {
    throw new Error('Offer has no valid price.');
  }

  if (hasBulkTier(offer) && quantity >= Number(offer.bulk_min_quantity)) {
    return { unitPrice: Number(offer.bulk_price), isBulk: true };
  }

  return { unitPrice: retail, isBulk: false };
};

/** Rounds a naira amount to kobo precision. */
export const roundNaira = (amount) => Math.round(Number(amount) * 100) / 100;

/** Converts naira to integer kobo, the unit Paystack works in. */
export const toKobo = (amount) => Math.round(Number(amount) * 100);
