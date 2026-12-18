import { prescriptionFilePaths } from '../../shared/prescriptions.js';
import { badRequest, fromDatabaseError, notFound } from '../lib/http.js';
import { getServiceClient } from '../lib/supabase.js';

/** Signed links are short-lived: long enough to review, too short to pass around. */
export const FILE_LINK_TTL_SECONDS = 10 * 60;

const IMAGE_PATTERN = /\.(jpe?g|png|webp|gif|heic)$/i;
const LEGACY_URL = /^https?:\/\//;

const actorRole = (profile) => (profile?.is_superadmin || profile?.role === 'admin' ? 'admin' : profile?.role || 'unknown');

/**
 * Short-lived links to a prescription's files.
 *
 * Access is decided by RLS: the prescription is read with the caller's own client, so a
 * pharmacy only gets files it may see (review queue, its own reviews, its own orders).
 * Every access by someone other than the customer is logged before any link is issued.
 */
export const getPrescriptionFiles = async ({ auth, prescriptionId }) => {
  const { data: prescription, error } = await auth.db
    .from('prescriptions')
    .select('id, customer_id, image_urls')
    .eq('id', prescriptionId)
    .maybeSingle();
  if (error) throw fromDatabaseError(error, 'Unable to load the prescription.');
  if (!prescription) throw notFound('Prescription not found.');

  const service = getServiceClient();

  if (prescription.customer_id !== auth.user.id) {
    const { error: logError } = await service.from('prescription_access_log').insert({
      prescription_id: prescription.id,
      actor_id: auth.user.id,
      actor_role: actorRole(auth.profile),
      action: 'view_files',
    });
    // No log, no access.
    if (logError) throw logError;
  }

  const files = await Promise.all(prescriptionFilePaths(prescription.image_urls).map(async (path, index) => {
    const name = path.split('?')[0].split('/').pop() || `Document ${index + 1}`;
    if (LEGACY_URL.test(path)) return { name, url: path, isImage: IMAGE_PATTERN.test(name) };

    const { data, error: signError } = await service.storage.from('prescriptions').createSignedUrl(path, FILE_LINK_TTL_SECONDS);
    if (signError || !data?.signedUrl) {
      console.error(`Could not sign prescription file ${path}:`, signError?.message);
      return null;
    }
    return { name, url: data.signedUrl, isImage: IMAGE_PATTERN.test(name) };
  }));

  return { files: files.filter(Boolean), expiresInSeconds: FILE_LINK_TTL_SECONDS };
};

/**
 * Normalises the pharmacist's review form. The database function validates the content
 * (dates, validity window, catalogue products); this only guarantees the shape.
 */
export const parseReviewDetails = (details) => {
  if (details === undefined || details === null) return {};
  if (typeof details !== 'object' || Array.isArray(details)) throw badRequest('Invalid prescription details.');

  const text = (value) => (typeof value === 'string' ? value.trim() : undefined);
  const items = Array.isArray(details.items) ? details.items : [];
  if (items.length > 20) throw badRequest('A prescription can list at most 20 medicines.');

  return {
    prescriber_name: text(details.prescriber_name),
    prescriber_license: text(details.prescriber_license),
    prescriber_facility: text(details.prescriber_facility),
    issued_on: text(details.issued_on),
    valid_until: text(details.valid_until),
    items: items.map((item) => ({ product_id: String(item?.product_id ?? ''), quantity: Number(item?.quantity) })),
  };
};
