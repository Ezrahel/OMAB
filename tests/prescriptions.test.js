import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, describeShortfalls, findPrescriptionShortfalls, lagosToday, prescriptionDisplayStatus, prescriptionFilePaths,
} from '../shared/prescriptions.js';
import { parseReviewDetails } from '../server/services/prescriptions.js';

const TODAY = '2026-12-15';
const item = (product_id, approved, dispensed, prescription = {}) => ({
  product_id,
  quantity_approved: approved,
  quantity_dispensed: dispensed,
  prescription: { status: 'verified', valid_until: '2027-01-31', ...prescription },
});

describe('prescription coverage', () => {
  it('passes when unexpired prescriptions cover every line', () => {
    const lines = [{ product_id: 'amox', product_name: 'Amoxicillin', quantity: 3 }];
    assert.deepEqual(findPrescriptionShortfalls(lines, [item('amox', 2, 0), item('amox', 5, 4)], TODAY), []);
  });

  it('reports medicines with no or too little cover', () => {
    const lines = [
      { product_id: 'amox', product_name: 'Amoxicillin', quantity: 3 },
      { product_id: 'cipro', product_name: 'Ciprofloxacin', quantity: 1 },
    ];
    const shortfalls = findPrescriptionShortfalls(lines, [item('amox', 2, 0)], TODAY);
    assert.deepEqual(shortfalls, [
      { product_id: 'amox', product_name: 'Amoxicillin', needed: 3, available: 2 },
      { product_id: 'cipro', product_name: 'Ciprofloxacin', needed: 1, available: 0 },
    ]);
    assert.match(describeShortfalls(shortfalls), /Amoxicillin \(2 of 3 covered\), Ciprofloxacin/);
  });

  it('ignores expired, unverified and used-up prescriptions', () => {
    const lines = [{ product_id: 'amox', quantity: 1 }];
    const items = [
      item('amox', 5, 0, { valid_until: '2026-12-14' }),
      item('amox', 5, 0, { status: 'pending' }),
      item('amox', 5, 5),
    ];
    assert.equal(findPrescriptionShortfalls(lines, items, TODAY).length, 1);
    // Valid through the last day.
    assert.equal(findPrescriptionShortfalls(lines, [item('amox', 1, 0, { valid_until: TODAY })], TODAY).length, 0);
  });
});

describe('prescriptionDisplayStatus', () => {
  it('distinguishes expired and used-up prescriptions from usable ones', () => {
    assert.equal(prescriptionDisplayStatus({ status: 'pending' }, TODAY), 'pending');
    assert.equal(prescriptionDisplayStatus({ status: 'verified', valid_until: '2026-12-01', items: [] }, TODAY), 'expired');
    assert.equal(prescriptionDisplayStatus({ status: 'verified', valid_until: '2027-01-01', items: [item('a', 2, 2)] }, TODAY), 'used');
    assert.equal(prescriptionDisplayStatus({ status: 'verified', valid_until: '2027-01-01', items: [item('a', 2, 1)] }, TODAY), 'verified');
  });
});

describe('dates and paths', () => {
  it('uses Nigerian calendar dates', () => {
    // 23:30 UTC on 15 Dec is already 16 Dec in Lagos (UTC+1).
    assert.equal(lagosToday(new Date('2026-12-15T23:30:00Z')), '2026-12-16');
    assert.equal(addDays('2026-12-15', 90), '2027-03-15');
  });

  it('splits stored file lists', () => {
    assert.deepEqual(prescriptionFilePaths(' u/a.png, u/b.pdf ,,'), ['u/a.png', 'u/b.pdf']);
    assert.deepEqual(prescriptionFilePaths(null), []);
  });
});

describe('parseReviewDetails', () => {
  it('normalises the review form and rejects bad shapes', () => {
    const parsed = parseReviewDetails({
      prescriber_name: ' Dr Ada ', issued_on: '2026-12-10', valid_until: '2027-03-10',
      items: [{ product_id: 'p1', quantity: '2' }],
    });
    assert.equal(parsed.prescriber_name, 'Dr Ada');
    assert.deepEqual(parsed.items, [{ product_id: 'p1', quantity: 2 }]);
    assert.deepEqual(parseReviewDetails(undefined), {});
    assert.throws(() => parseReviewDetails('nope'), { status: 400 });
    assert.throws(() => parseReviewDetails({ items: Array.from({ length: 21 }, () => ({})) }), { status: 400 });
  });
});
