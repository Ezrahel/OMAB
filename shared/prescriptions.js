/**
 * Prescription coverage rules shared by the browser (early, friendly checks) and the server.
 * The database (finalize_paid_order) is the final authority.
 */

/** Default and maximum validity a pharmacist can give a prescription. */
export const DEFAULT_VALIDITY_DAYS = 90;
export const MAX_VALIDITY_DAYS = 365;

/** Today's date in Nigeria as YYYY-MM-DD (prescription dates are calendar dates, not instants). */
export const lagosToday = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

/** Adds days to a YYYY-MM-DD date. */
export const addDays = (isoDate, days) => {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const remainingOf = (item) => Math.max(0, (Number(item.quantity_approved) || 0) - (Number(item.quantity_dispensed) || 0));

/** True when a prescription can still be dispensed against. */
export const isPrescriptionUsable = (prescription, today = lagosToday()) =>
  prescription?.status === 'verified' && Boolean(prescription.valid_until) && prescription.valid_until >= today;

/**
 * Remaining quantity per product across a customer's usable prescriptions.
 * @param {Array<{ product_id: string, quantity_approved: number, quantity_dispensed: number,
 *                 prescription: { status: string, valid_until: string } }>} items
 * @returns {Map<string, number>}
 */
export const remainingCoverage = (items, today = lagosToday()) => {
  const coverage = new Map();
  for (const item of items || []) {
    if (!isPrescriptionUsable(item.prescription, today)) continue;
    coverage.set(item.product_id, (coverage.get(item.product_id) || 0) + remainingOf(item));
  }
  return coverage;
};

/**
 * Prescription-only lines the customer's prescriptions don't fully cover.
 * @param {Array<{ product_id: string, product_name?: string, quantity: number }>} lines POM lines only
 * @returns {Array<{ product_id: string, product_name: string, needed: number, available: number }>}
 */
export const findPrescriptionShortfalls = (lines, items, today = lagosToday()) => {
  const coverage = remainingCoverage(items, today);
  const needed = new Map();
  for (const line of lines || []) {
    const current = needed.get(line.product_id) || { product_id: line.product_id, product_name: line.product_name || 'A medicine', needed: 0 };
    current.needed += line.quantity;
    needed.set(line.product_id, current);
  }
  return [...needed.values()]
    .map((entry) => ({ ...entry, available: coverage.get(entry.product_id) || 0 }))
    .filter((entry) => entry.available < entry.needed);
};

export const describeShortfalls = (shortfalls) => {
  const parts = shortfalls.map((s) => (s.available > 0
    ? `${s.product_name} (${s.available} of ${s.needed} covered)`
    : `${s.product_name}`));
  return `Your verified prescriptions don’t cover: ${parts.join(', ')}. Upload a prescription for ${shortfalls.length === 1 ? 'it' : 'these'} or reduce the quantity.`;
};

/**
 * What a customer should see for a prescription: pending, verified, rejected, expired or used.
 * @param {{ status: string, valid_until?: string, items?: Array }} prescription
 */
export const prescriptionDisplayStatus = (prescription, today = lagosToday()) => {
  if (prescription?.status !== 'verified') return prescription?.status || 'pending';
  if (prescription.valid_until && prescription.valid_until < today) return 'expired';
  const items = prescription.items || [];
  if (items.length > 0 && items.every((item) => remainingOf(item) === 0)) return 'used';
  return 'verified';
};

/** Splits the comma-separated `image_urls` column into storage paths or legacy URLs. */
export const prescriptionFilePaths = (imageUrls) =>
  String(imageUrls || '').split(',').map((entry) => entry.trim()).filter(Boolean);
