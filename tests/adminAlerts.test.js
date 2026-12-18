import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminRecipients } from '../server/services/adminAlerts.js';
import { emailTemplates } from '../server/services/emailTemplates.js';

const pharmacy = { id: 'p1', name: 'Ada <Pharmacy>', license_number: 'PCN/123', address: '1 Allen Ave, Ikeja', phone: '08012345678', email: 'rx@x.io' };

/** A stand-in for the Supabase query builder that records the filters it was given. */
const fakeDb = (rows) => {
  const calls = [];
  const builder = new Proxy({}, {
    get: (_, method) => {
      if (method === 'then') return (resolve) => resolve({ data: rows, error: null });
      return (...args) => { calls.push([method, ...args]); return builder; };
    },
  });
  return { db: { from: (table) => { calls.push(['from', table]); return builder; } }, calls };
};

describe('admin recipients', () => {
  it('uses ADMIN_NOTIFICATION_EMAILS when set, without duplicates', async () => {
    assert.deepEqual(await adminRecipients({ configured: ['a@x.io', 'b@x.io', 'a@x.io'] }), ['a@x.io', 'b@x.io']);
  });

  it('falls back to admin and super admin accounts that still exist', async () => {
    const { db, calls } = fakeDb([{ email: 'Boss@X.io ' }, { email: 'boss@x.io' }, { email: 'ops@x.io' }]);
    assert.deepEqual(await adminRecipients({ configured: [], db }), ['boss@x.io', 'ops@x.io']);
    assert.deepEqual(calls.find(([m]) => m === 'or'), ['or', 'role.eq.admin,is_superadmin.eq.true']);
    assert.deepEqual(calls.find(([m]) => m === 'is'), ['is', 'deleted_at', null]);
  });
});

describe('admin submission email', () => {
  it('lists the pharmacy details, escaped, with a review link', () => {
    const email = emailTemplates.pharmacySubmissionForAdmins({ pharmacy, documentCount: 2, appUrl: 'https://omab.test' });
    assert.equal(email.subject, 'New pharmacy application: Ada <Pharmacy>');
    assert.match(email.html, /Ada &lt;Pharmacy&gt;/);
    assert.match(email.html, /PCN\/123/);
    assert.match(email.html, /https:\/\/omab\.test\/admin\/pharmacies/);
  });

  it('marks a resubmission and its application number', () => {
    const email = emailTemplates.pharmacySubmissionForAdmins({ pharmacy, resubmission: true, submissionCount: 3, documentCount: 1, appUrl: null });
    assert.match(email.subject, /Resubmitted .*application 3/);
    assert.match(email.html, /#3/);
    assert.doesNotMatch(email.html, /Review application/);
  });
});
