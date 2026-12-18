import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { canPharmacyReapply, formatLagosDateTime, pharmacyReapplyAvailableAt } from '../shared/validation.js';
import { decisionEmail } from '../server/services/pharmacies.js';
import { emailTemplates } from '../server/services/emailTemplates.js';

const pharmacy = (overrides) => ({ id: 'p1', name: 'Ada <Pharmacy>', email: 'rx@x.io', status: 'approved', ...overrides });

describe('pharmacy decision emails', () => {
  it('sends an approval email', () => {
    const email = decisionEmail({ pharmacy: pharmacy(), previousStatus: 'pending' });
    assert.match(email.subject, /approved/);
    assert.match(email.html, /Ada &lt;Pharmacy&gt;/, 'names are escaped');
  });

  it('carries the reason and the date the pharmacy can apply again', () => {
    const email = decisionEmail({
      pharmacy: pharmacy({ status: 'rejected', rejection_reason: 'Licence <expired>.\nUpload the 2026 licence.', rejected_at: '2026-12-16T09:00:00Z' }),
      previousStatus: 'pending',
    });
    assert.match(email.subject, /not approved/);
    assert.match(email.html, /Licence &lt;expired&gt;\./);
    assert.match(email.html, /Upload the 2026 licence\./);
    assert.match(email.html, /18 Dec 2026/);
  });

  it('says “withdrawn” when an approved pharmacy is rejected', () => {
    const email = decisionEmail({
      pharmacy: pharmacy({ status: 'rejected', rejection_reason: 'Licence suspended by PCN.', rejected_at: '2026-12-16T09:00:00Z' }),
      previousStatus: 'approved',
    });
    assert.match(email.subject, /withdrawn/);
  });

  it('tells a pharmacy when it is back under review', () => {
    assert.match(decisionEmail({ pharmacy: pharmacy({ status: 'pending' }), previousStatus: 'rejected' }).subject, /reviewed again/);
  });

  it('acknowledges new and updated applications', () => {
    assert.match(emailTemplates.pharmacyApplicationReceived({ pharmacyName: 'Ada' }).html, /confirm your email/);
    const again = emailTemplates.pharmacyApplicationReceived({ pharmacyName: 'Ada', resubmission: true });
    assert.match(again.subject, /updated/);
    assert.doesNotMatch(again.html, /confirm your email/);
  });
});

describe('applying again', () => {
  const rejectedAt = '2026-12-16T09:00:00Z';

  it('opens 48 hours after the rejection', () => {
    assert.equal(pharmacyReapplyAvailableAt(rejectedAt).toISOString(), '2026-12-18T09:00:00.000Z');
    const rejected = { status: 'rejected', rejected_at: rejectedAt };
    assert.equal(canPharmacyReapply(rejected, new Date('2026-12-18T08:59:00Z')), false);
    assert.equal(canPharmacyReapply(rejected, new Date('2026-12-18T09:00:00Z')), true);
  });

  it('is only for rejected pharmacies', () => {
    assert.equal(canPharmacyReapply({ status: 'pending' }), false);
    assert.equal(canPharmacyReapply({ status: 'approved' }), false);
  });

  it('formats dates in Nigerian time', () => {
    assert.match(formatLagosDateTime('2026-12-18T09:00:00Z'), /18 Dec 2026.*10:00/);
  });
});
