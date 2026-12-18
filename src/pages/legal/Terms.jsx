import { Link } from 'react-router-dom';
import LegalPage from '../../components/LegalPage';
import { SITE } from '../../lib/site';

// NOTE(owner): this text describes how OMAB actually works today. Have a Nigerian lawyer review it
// before launch, and bump TERMS_VERSION in shared/validation.js whenever it changes materially.

const SECTIONS = [
    {
        id: 'about',
        title: 'Who we are and what OMAB does',
        body: (
            <>
                <p>
                    OMAB Pharma (“OMAB”, “we”, “us”) is operated by {SITE.legalName}. OMAB is an online marketplace that connects customers with
                    independent pharmacies in Nigeria. The pharmacy you order from is the seller and dispenser of your medicines; OMAB provides the
                    platform, takes payment on the pharmacy’s behalf and supports both of you if something goes wrong.
                </p>
                <p>Only pharmacies whose licence and registration documents we have reviewed and approved can sell on OMAB.</p>
            </>
        ),
    },
    {
        id: 'eligibility',
        title: 'Your account',
        body: (
            <ul>
                <li>You must be at least 18 years old to create an account. A parent or guardian may order on behalf of a child.</li>
                <li>Give accurate information and keep it up to date. You are responsible for activity on your account, so keep your password private.</li>
                <li>OMAB is intended for people in Nigeria and for delivery or pickup within Nigeria.</li>
                <li>We may suspend or close accounts that break these terms, misuse prescriptions or attempt fraud.</li>
            </ul>
        ),
    },
    {
        id: 'prescriptions',
        title: 'Prescription-only medicines',
        body: (
            <>
                <p>
                    Prescription-only medicines (POM) can only be bought once a pharmacist has reviewed and verified a prescription on your account.
                    You must only upload genuine prescriptions issued to you, or to the person you are ordering for, by a qualified prescriber.
                </p>
                <p>
                    A pharmacist may reject a prescription, ask for a clearer copy, or decline to dispense if they believe it is unsafe or invalid.
                    Uploading a forged or altered prescription is a criminal offence and we will close the account and may report it.
                </p>
                <p>Information on OMAB is not medical advice. Always follow your doctor’s and pharmacist’s instructions.</p>
            </>
        ),
    },
    {
        id: 'orders',
        title: 'Orders, prices and payment',
        body: (
            <ul>
                <li>Each pharmacy sets its own prices. The price you pay is the one shown at checkout, including any wholesale price you qualify for.</li>
                <li>Each order comes from a single pharmacy. Payments are processed by Paystack; we never see or store your full card details.</li>
                <li>Your order is confirmed only after your payment has been verified. You will receive a notification and an email.</li>
                <li>If an item becomes unavailable after you pay, the pharmacy or OMAB will contact you and arrange a refund for that item.</li>
            </ul>
        ),
    },
    {
        id: 'fulfilment',
        title: 'Delivery and pickup',
        body: (
            <ul>
                <li><strong>Delivery:</strong> a flat delivery fee is shown at checkout. Provide an address and phone number where someone can receive the order.</li>
                <li><strong>Pickup:</strong> there is no delivery fee. Collect your order from the pharmacy once we notify you it is ready. The pharmacy may ask for your order number and identification, particularly for prescription medicines.</li>
                <li>Orders that are not collected within a reasonable time may be cancelled and refunded.</li>
                <li>
                    <strong>Ordering for someone else:</strong> you may name another person to receive or collect the order. You confirm you have their
                    permission to share their name and phone number with us and the pharmacy.
                </li>
            </ul>
        ),
    },
    {
        id: 'cancellations',
        title: 'Cancellations, returns and refunds',
        body: (
            <>
                <p>
                    You can ask us to cancel an order until the pharmacy has dispatched it or made it ready for pickup. For safety reasons, medicines
                    cannot be returned once delivered or collected, unless they are damaged, expired, or not what you ordered.
                </p>
                <p>
                    Approved refunds are made to the original payment method. Contact us through the <Link to="/contact" className="link">Contact page</Link>{' '}
                    with your order number.
                </p>
            </>
        ),
    },
    {
        id: 'pharmacies',
        title: 'Additional terms for pharmacies',
        body: (
            <ul>
                <li>You must hold a valid licence from the Pharmacy Council of Nigeria and keep it current. Tell us immediately if it is suspended or lapses.</li>
                <li>Keep your stock levels and prices accurate. Only list genuine, NAFDAC-registered products that you are permitted to sell.</li>
                <li>Dispense prescription-only medicines only against a prescription you have verified, in line with Nigerian pharmacy law and professional standards.</li>
                <li>Use customer information only to fulfil OMAB orders and provide care to those customers. Do not use it for unrelated marketing.</li>
                <li>We may suspend a pharmacy pending investigation of complaints, safety concerns or inaccurate listings.</li>
            </ul>
        ),
    },
    {
        id: 'acceptable-use',
        title: 'Acceptable use',
        body: (
            <ul>
                <li>Don’t use OMAB to obtain medicines for resale without the appropriate licence, or for misuse.</li>
                <li>Don’t interfere with the platform, attempt to access other people’s data, or automate access without our written permission.</li>
                <li>Don’t submit false information, forged documents or payment details that are not yours.</li>
            </ul>
        ),
    },
    {
        id: 'liability',
        title: 'Our responsibility to you',
        body: (
            <>
                <p>
                    We work to keep OMAB available and accurate, but we cannot guarantee it will always be uninterrupted. Pharmacies are responsible
                    for the products they sell and dispense. Nothing in these terms limits any rights you have under Nigerian consumer protection law,
                    including the Federal Competition and Consumer Protection Act 2018.
                </p>
                <p>To the extent the law allows, our total liability for any claim relating to an order is limited to the amount you paid for that order.</p>
            </>
        ),
    },
    {
        id: 'changes',
        title: 'Changes and governing law',
        body: (
            <>
                <p>
                    We may update these terms. If a change is significant we will notify you before it takes effect, and we may ask you to accept the
                    new version. These terms are governed by the laws of the Federal Republic of Nigeria.
                </p>
                <p>
                    Questions? Email <a href={`mailto:${SITE.email}`} className="link">{SITE.email}</a> or call{' '}
                    <a href={SITE.phone.href} className="link">{SITE.phone.display}</a>.
                </p>
            </>
        ),
    },
];

const Terms = () => (
    <LegalPage
        title="Terms of Use"
        updated="9 December 2026"
        intro={<p>These terms apply when you browse, buy or sell on OMAB. Please read them together with our <Link to="/privacy" className="link">Privacy Policy</Link>.</p>}
        sections={SECTIONS}
        related={{ to: '/privacy', label: 'Privacy Policy' }}
    />
);

export default Terms;
