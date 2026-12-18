/**
 * Transactional email templates. Every interpolated value is HTML-escaped:
 * pharmacist notes and names are user-supplied and must never become markup.
 */

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);

const formatNaira = (amount) =>
  `₦${Number(amount || 0).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Email clients need an absolute URL, so the logo appears only when APP_URL is configured.
const logoHeader = (appUrl) => (appUrl
  ? `<p style="margin: 0 0 20px;"><img src="${escapeHtml(appUrl)}/brand/omab-logo.png" alt="OMAB Pharmaceuticals" width="72" height="91" style="display: block; border: 0;"></p>`
  : '');

const layout = (body, appUrl) => `
  <div style="font-family: Arial, Helvetica, sans-serif; max-width: 600px; margin: auto; color: #1f2937;">
    ${logoHeader(appUrl)}
    ${body}
    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
    <p style="font-size: 12px; color: #888;">OMAB Pharma — your trusted digital pharmacy.</p>
  </div>`;

const button = (href, label) =>
  `<a href="${escapeHtml(href)}" style="background: #4da6ff; color: #fff; padding: 10px 20px; border-radius: 8px; text-decoration: none; display: inline-block;">${escapeHtml(label)}</a>`;

const paragraphs = (text) => escapeHtml(text).split(/\n+/).map((line) => line.trim()).filter(Boolean)
  .map((line) => `<p style="margin: 0 0 8px;">${line}</p>`).join('');

export const emailTemplates = {
  pharmacyApplicationReceived: ({ pharmacyName, resubmission = false, appUrl }) => ({
    subject: resubmission ? 'We’ve received your updated pharmacy application' : 'We’ve received your pharmacy application',
    html: layout(`
      <h2 style="color: #0a77b4;">Thanks, ${escapeHtml(pharmacyName)}.</h2>
      <p>${resubmission
        ? 'Your updated application and documents are back with our compliance team.'
        : 'Your application to sell on OMAB is with our compliance team.'}</p>
      <p>We check your PCN licence and documents, usually within 24 to 48 hours, and will email you the outcome.</p>
      ${resubmission ? '' : '<p><strong>Next step:</strong> confirm your email address using the separate link we sent, so you can log in and follow your application.</p>'}
      ${appUrl ? button(`${appUrl}/pharmacy`, 'View your application') : ''}
    `, appUrl),
  }),

  /** To the compliance team: a pharmacy application (or resubmission) is waiting for review. */
  pharmacySubmissionForAdmins: ({ pharmacy, resubmission = false, submissionCount = 1, documentCount = 0, appUrl }) => ({
    subject: resubmission
      ? `Resubmitted pharmacy application: ${pharmacy.name} (application ${submissionCount})`
      : `New pharmacy application: ${pharmacy.name}`,
    html: layout(`
      <h2 style="color: #0a77b4;">${resubmission ? 'A pharmacy has applied again' : 'New pharmacy application'}</h2>
      <p>${resubmission
        ? 'This pharmacy was rejected before and has sent corrected details and new documents.'
        : 'A pharmacy has registered and is waiting for compliance review.'}</p>
      <table style="border-collapse: collapse; margin: 16px 0;">
        ${[
          ['Pharmacy', pharmacy.name],
          ['PCN licence', pharmacy.license_number],
          ['Address', pharmacy.address],
          ['Phone', pharmacy.phone || '—'],
          ['Email', pharmacy.email],
          ['Documents', String(documentCount)],
          ...(resubmission ? [['Application', `#${submissionCount}`]] : []),
        ].map(([label, value]) => `<tr><td style="padding: 4px 16px 4px 0; color: #64748b; vertical-align: top;">${escapeHtml(label)}</td><td style="padding: 4px 0;">${escapeHtml(value)}</td></tr>`).join('')}
      </table>
      <p>Check the licence number against the PCN register before approving.</p>
      ${appUrl ? button(`${appUrl}/admin/pharmacies`, 'Review application') : ''}
    `, appUrl),
  }),

  pharmacyApproved: ({ pharmacyName, appUrl }) => ({
    subject: 'Your pharmacy is approved on OMAB',
    html: layout(`
      <h2 style="color: #10b981;">You’re approved, ${escapeHtml(pharmacyName)}!</h2>
      <p>Our compliance team has verified your licence and documents. You can now:</p>
      <ul>
        <li>add your products, prices and stock;</li>
        <li>receive and fulfil paid orders;</li>
        <li>review customers’ prescriptions.</li>
      </ul>
      ${appUrl ? button(`${appUrl}/pharmacy/inventory`, 'Add your first products') : ''}
    `, appUrl),
  }),

  pharmacyRejected: ({ pharmacyName, reason, reapplyAt, revoked = false, appUrl }) => ({
    subject: revoked ? 'Your OMAB pharmacy approval has been withdrawn' : 'Your OMAB pharmacy application was not approved',
    html: layout(`
      <h2 style="color: #ef4444;">${revoked ? 'Approval withdrawn' : 'Application not approved'}</h2>
      <p>Hello ${escapeHtml(pharmacyName)},</p>
      <p>${revoked
        ? 'Our compliance team has withdrawn your pharmacy’s approval, so it is no longer visible to customers.'
        : 'Our compliance team could not approve your application yet.'}</p>
      <div style="border-left: 3px solid #ef4444; padding: 8px 12px; margin: 16px 0; background: #fef2f2;">
        <p style="margin: 0 0 6px;"><strong>Reason</strong></p>
        ${paragraphs(reason)}
      </div>
      <p>You can correct your details, upload new documents and apply again from <strong>${escapeHtml(reapplyAt)}</strong>.</p>
      ${appUrl ? button(`${appUrl}/pharmacy`, 'Open your pharmacy account') : ''}
    `, appUrl),
  }),

  pharmacyUnderReview: ({ pharmacyName, appUrl }) => ({
    subject: 'Your pharmacy application is being reviewed again',
    html: layout(`
      <h2 style="color: #0a77b4;">Back under review</h2>
      <p>Hello ${escapeHtml(pharmacyName)}, our compliance team is looking at your application again. We’ll email you the outcome.</p>
      ${appUrl ? button(`${appUrl}/pharmacy`, 'View your application') : ''}
    `, appUrl),
  }),

  orderConfirmation: ({ orderNumber, total, appUrl }) => ({
    subject: `Order confirmed — #${orderNumber}`,
    html: layout(`
      <h1 style="color: #4da6ff;">Thanks for your order!</h1>
      <p>Your order <strong>#${escapeHtml(orderNumber)}</strong> has been received and is being processed.</p>
      <p>Total paid: <strong>${escapeHtml(formatNaira(total))}</strong></p>
      ${appUrl ? button(`${appUrl}/customer/orders`, 'Track your order') : ''}
    `, appUrl),
  }),

  contactAcknowledgement: ({ name, reference, appUrl }) => ({
    subject: `We’ve received your message (ref ${reference})`,
    html: layout(`
      <h2 style="color: #0a77b4;">Thanks, ${escapeHtml(name)}.</h2>
      <p>We’ve received your message and a member of our team will reply within one working day.</p>
      <p>Your reference is <strong>${escapeHtml(reference)}</strong>. Quote it if you get in touch again about the same issue.</p>
      ${appUrl ? `<p>${button(`${appUrl}/how-it-works`, 'How OMAB works')}</p>` : ''}
    `, appUrl),
  }),

  prescriptionUpdate: ({ status, notes, appUrl }) => {
    const verified = status === 'verified';
    const label = verified ? 'Verified' : 'Rejected';
    return {
      subject: `Prescription ${label.toLowerCase()}`,
      html: layout(`
        <h2 style="color: ${verified ? '#10b981' : '#ef4444'};">Prescription ${label}</h2>
        <p>${verified
          ? 'Your prescription has been approved by a pharmacist. You can now order the prescribed medicines.'
          : 'Your prescription could not be approved.'}</p>
        ${notes ? `<p><strong>Pharmacist notes:</strong> ${escapeHtml(notes)}</p>` : ''}
        ${appUrl ? button(`${appUrl}/customer/prescriptions`, 'View details') : ''}
      `, appUrl),
    };
  },
};
