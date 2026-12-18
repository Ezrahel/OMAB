import { Link } from 'react-router-dom';
import LegalPage from '../../components/LegalPage';
import { SITE } from '../../lib/site';

// NOTE(owner): written against the Nigeria Data Protection Act 2023 and the NDPR. Have it reviewed,
// confirm your Data Protection Officer and registration status with the NDPC, and keep the list of
// service providers below in step with the ones you actually use.

const SECTIONS = [
    {
        id: 'controller',
        title: 'Who is responsible for your data',
        body: (
            <p>
                {SITE.legalName} is the data controller for personal data processed through OMAB. Pharmacies that fulfil your orders are
                independent controllers of the information they need to dispense safely and keep professional records.
            </p>
        ),
    },
    {
        id: 'what-we-collect',
        title: 'What we collect',
        body: (
            <ul>
                <li><strong>Account details:</strong> name, email address, password (stored securely by our authentication provider), profile photo if you add one.</li>
                <li><strong>Health information:</strong> prescriptions you upload, notes you add to them, and the medicines you order. This is sensitive personal data and we treat it with extra care.</li>
                <li><strong>Order details:</strong> items, prices, delivery address or chosen pickup pharmacy, and, if you order for someone else, their name and phone number.</li>
                <li><strong>Payment details:</strong> a payment reference and status from Paystack. We never receive your full card number.</li>
                <li><strong>Pharmacy details</strong> (for pharmacy accounts): business name, address, phone, licence number and registration documents.</li>
                <li><strong>Messages</strong> you send through our Contact page.</li>
                <li><strong>Technical data:</strong> basic logs needed to keep the service secure and working.</li>
            </ul>
        ),
    },
    {
        id: 'why',
        title: 'Why we use it, and our legal basis',
        body: (
            <ul>
                <li><strong>To provide the service</strong> (contract): creating your account, taking payment, sending your order to the pharmacy and keeping you updated.</li>
                <li><strong>To process prescriptions</strong> (your explicit consent, which you give at sign-up and when you upload): so a pharmacist can verify them before dispensing.</li>
                <li><strong>To meet legal obligations:</strong> pharmacy record-keeping, tax and fraud prevention.</li>
                <li><strong>To keep OMAB safe</strong> (legitimate interests): detecting fraud, forged prescriptions and misuse.</li>
                <li><strong>To answer your messages</strong> (legitimate interests).</li>
            </ul>
        ),
    },
    {
        id: 'sharing',
        title: 'Who we share it with',
        body: (
            <>
                <ul>
                    <li><strong>The pharmacy fulfilling your order:</strong> your name, contact details, delivery address or pickup details, the items ordered and, for prescription medicines, your prescription. Pharmacies may keep private notes to support your ongoing care, for example to remind you about refills.</li>
                    <li><strong>Service providers</strong> who process data on our instructions: Supabase (database, file storage and sign-in), Paystack (payments), Resend (emails) and our hosting provider.</li>
                    <li><strong>Authorities</strong> where the law requires it, such as regulators investigating a pharmacy or a forged prescription.</li>
                </ul>
                <p>We do not sell your personal data, and we do not use your health information for advertising.</p>
            </>
        ),
    },
    {
        id: 'transfers',
        title: 'International transfers',
        body: (
            <p>
                Some of our service providers store data on servers outside Nigeria. Where that happens we rely on the safeguards permitted
                under the Nigeria Data Protection Act 2023, such as contractual commitments that protect your data to an equivalent standard.
            </p>
        ),
    },
    {
        id: 'retention',
        title: 'How long we keep it',
        body: (
            <ul>
                <li>Account details: while your account is open. When you delete your account we erase them straight away.</li>
                <li>
                    Orders, payments and prescriptions that were dispensed against an order: as long as pharmacy, tax and financial
                    record-keeping rules require. After you delete your account we keep them without your name, contact details or addresses.
                </li>
                <li>Prescriptions that were never dispensed: until you delete them or your account.</li>
                <li>Contact messages: up to 24 months after the issue is resolved.</li>
            </ul>
        ),
    },
    {
        id: 'rights',
        title: 'Your rights',
        body: (
            <>
                <p>Under the Nigeria Data Protection Act 2023 you can:</p>
                <ul>
                    <li>ask for a copy of the personal data we hold about you;</li>
                    <li>ask us to correct or complete it;</li>
                    <li>ask us to delete it, where we are not required to keep it;</li>
                    <li>withdraw consent (for example to prescription processing), which may mean we can no longer sell you prescription-only medicines;</li>
                    <li>object to or restrict certain processing, and ask to receive your data in a portable format.</li>
                </ul>
                <p>
                    You can download a copy of your data, and delete a customer account, yourself under <strong>Settings → Your data</strong>.
                    For anything else, email <a href={`mailto:${SITE.email}`} className="link">{SITE.email}</a>. We will respond within 30 days.
                    If you are unhappy with our response you can complain to the Nigeria Data Protection Commission (NDPC).
                </p>
            </>
        ),
    },
    {
        id: 'security',
        title: 'How we protect it',
        body: (
            <p>
                Access to data is restricted by role: customers see only their own records, pharmacies see only the orders and prescriptions
                they handle, and prescription files are stored privately and shared through short-lived links. Every time someone other than
                you opens or reviews one of your prescriptions it is logged, and that log is included when you download your data. Payments are handled entirely by Paystack.
                No system is perfectly secure; if a breach affects you, we will tell you and the NDPC as the law requires.
            </p>
        ),
    },
    {
        id: 'children',
        title: 'Children',
        body: <p>OMAB accounts are for adults. A parent or guardian may manage orders and prescriptions for a child, and is responsible for doing so.</p>,
    },
    {
        id: 'changes',
        title: 'Changes to this policy',
        body: (
            <p>
                We will post any changes here and update the date above. If a change significantly affects how we use your data, we will tell you
                before it takes effect. See also our <Link to="/terms" className="link">Terms of Use</Link>.
            </p>
        ),
    },
];

const Privacy = () => (
    <LegalPage
        title="Privacy Policy"
        updated="9 December 2026"
        intro={<p>This policy explains what personal data OMAB collects, why, who sees it, and the choices you have. We have written it in plain language; if anything is unclear, <Link to="/contact" className="link">ask us</Link>.</p>}
        sections={SECTIONS}
        related={{ to: '/terms', label: 'Terms of Use' }}
    />
);

export default Privacy;
