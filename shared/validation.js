/**
 * Validation rules shared by the browser and the server.
 * The browser uses them for instant feedback; the server enforces them.
 */

export const PASSWORD_RULES = [
  { id: 'length', label: 'At least 8 characters', test: (pw) => pw.length >= 8 },
  { id: 'uppercase', label: 'One uppercase letter', test: (pw) => /[A-Z]/.test(pw) },
  { id: 'lowercase', label: 'One lowercase letter', test: (pw) => /[a-z]/.test(pw) },
  { id: 'number', label: 'One number', test: (pw) => /[0-9]/.test(pw) },
  { id: 'special', label: 'One special character (!@#$...)', test: (pw) => /[^A-Za-z0-9]/.test(pw) },
];

export const isPasswordValid = (password) =>
  typeof password === 'string' && PASSWORD_RULES.every((rule) => rule.test(password));

export const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

export const isEmailLike = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || ''));

/** Pharmacy compliance documents (licence, CAC certificate, etc.). */
export const PHARMACY_DOCUMENT_RULES = Object.freeze({
  maxFiles: 5,
  maxBytes: 10 * 1024 * 1024,
  mimeTypes: Object.freeze([
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png',
  ]),
});

/**
 * Validates document descriptors ({ name, type, size }) before any upload happens.
 * @returns {string|null} an error message, or null when valid
 */
export const validatePharmacyDocuments = (documents) => {
  const { maxFiles, maxBytes, mimeTypes } = PHARMACY_DOCUMENT_RULES;

  if (!Array.isArray(documents) || documents.length === 0) {
    return 'Please upload your credentials (e.g. License, CAC).';
  }
  if (documents.length > maxFiles) {
    return `You can upload at most ${maxFiles} documents.`;
  }
  for (const doc of documents) {
    if (!doc || typeof doc.name !== 'string' || !doc.name.trim()) {
      return 'Each document needs a file name.';
    }
    if (!mimeTypes.includes(doc.type)) {
      return `${doc.name}: unsupported format. Use PDF, DOC, DOCX, JPEG or PNG.`;
    }
    const size = Number(doc.size);
    if (!Number.isFinite(size) || size <= 0 || size > maxBytes) {
      return `${doc.name}: files must be between 1 byte and ${maxBytes / (1024 * 1024)} MB.`;
    }
  }
  return null;
};

export const ORDER_STATUSES = Object.freeze(['pending', 'processing', 'dispatched', 'ready_for_pickup', 'delivered', 'cancelled']);

/**
 * Allowed next statuses. Mirrors update_order_status_and_notify in SQL (migration 019).
 *   delivery: pending -> processing -> dispatched       -> delivered
 *   pickup:   pending -> processing -> ready_for_pickup -> delivered (collected)
 */
export const nextOrderStatuses = (status, method = 'delivery') => {
  switch (status) {
    case 'pending': return ['processing', 'cancelled'];
    case 'processing': return method === 'pickup' ? ['ready_for_pickup', 'cancelled'] : ['dispatched', 'cancelled'];
    case 'dispatched': return ['delivered'];
    case 'ready_for_pickup': return ['delivered', 'cancelled'];
    default: return [];
  }
};

export const canTransitionOrder = (from, to, method = 'delivery') => nextOrderStatuses(from, method).includes(to);

/** Nigerian phone numbers: local (080…, 11 digits) or international (+234…). */
export const normalizePhone = (value) => String(value || '').replace(/[\s()-]/g, '');
export const isPhoneLike = (value) => /^(\+?234|0)[789][01]\d{8}$/.test(normalizePhone(value));

/** Bump when the Terms or Privacy Policy change materially; stored on the profile at sign-up. */
export const TERMS_VERSION = '2026-12-09';

export const CONTACT_TOPICS = Object.freeze({
  order: 'An order',
  prescription: 'A prescription',
  pharmacy: 'Selling on OMAB',
  wholesale: 'Wholesale',
  other: 'Something else',
});

/**
 * Validates a contact-form submission.
 * @returns {string|null} an error message, or null when valid
 */
export const validateContactRequest = ({ name, email, phone, topic, message } = {}) => {
  const trimmedName = String(name || '').trim();
  if (trimmedName.length < 2 || trimmedName.length > 120) return 'Please tell us your name.';
  if (!isEmailLike(normalizeEmail(email))) return 'Please enter a valid email address.';
  if (phone && !isPhoneLike(phone)) return 'Please enter a valid Nigerian phone number, or leave it blank.';
  if (!Object.hasOwn(CONTACT_TOPICS, topic)) return 'Please choose what your message is about.';
  const body = String(message || '').trim();
  if (body.length < 10) return 'Please add a little more detail to your message.';
  if (body.length > 5000) return 'Messages must be 5,000 characters or fewer.';
  return null;
};

/** How long a rejected pharmacy waits before it can apply again. Mirrors resubmit_pharmacy_application (migration 021). */
export const PHARMACY_REAPPLY_COOLDOWN_HOURS = 48;

/** When a pharmacy rejected at `rejectedAt` may apply again (Date), or null if never rejected. */
export const pharmacyReapplyAvailableAt = (rejectedAt) =>
  (rejectedAt ? new Date(new Date(rejectedAt).getTime() + PHARMACY_REAPPLY_COOLDOWN_HOURS * 60 * 60 * 1000) : null);

export const canPharmacyReapply = (pharmacy, now = new Date()) => {
  if (pharmacy?.status !== 'rejected') return false;
  const availableAt = pharmacyReapplyAvailableAt(pharmacy.rejected_at);
  return !availableAt || availableAt <= now;
};

/** "16 Dec 2026, 2:30 pm" in Nigerian time. */
export const formatLagosDateTime = (value) => new Intl.DateTimeFormat('en-NG', {
  timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
}).format(new Date(value));
