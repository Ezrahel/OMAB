import { Link } from 'react-router-dom';
import Logo from './Logo';
import { SITE } from '../lib/site';

const COLUMNS = [
    {
        title: 'Patients',
        links: [
            { label: 'Shop medicines', to: '/customer/browse' },
            { label: 'Wholesale', to: '/customer/wholesale' },
            { label: 'Upload a prescription', to: '/customer/prescriptions' },
            { label: 'Track an order', to: '/customer/orders' },
        ],
    },
    {
        title: 'Pharmacies',
        links: [
            { label: 'Why sell on OMAB', to: '/for-pharmacies' },
            { label: 'Register your pharmacy', to: '/register/pharmacy' },
            { label: 'Pharmacy log in', to: '/login' },
        ],
    },
    {
        title: 'Company',
        links: [
            { label: 'About us', to: '/about' },
            { label: 'How it works', to: '/how-it-works' },
            { label: 'Contact', to: '/contact' },
        ],
    },
];

const Footer = () => (
    <footer className="border-t border-line bg-surface">
        <div className="page-container grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)_1.2fr]">
            <div className="max-w-xs">
                <Logo variant="full" className="h-24" />
                <p className="mt-4 text-sm text-muted">
                    Medicines from licence-checked pharmacies, with prescriptions reviewed by a pharmacist before anything ships.
                </p>
            </div>

            {COLUMNS.map((column) => (
                <div key={column.title}>
                    <h2 className="text-sm font-medium text-ink">{column.title}</h2>
                    <ul className="mt-3 space-y-2.5">
                        {column.links.map((link) => (
                            <li key={link.label}>
                                <Link to={link.to} className="text-sm text-muted transition-colors hover:text-ink">{link.label}</Link>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}

            <div>
                <h2 className="text-sm font-medium text-ink">Get in touch</h2>
                <ul className="mt-3 space-y-2.5 text-sm text-muted">
                    <li><a href={SITE.phone.href} className="hover:text-ink">{SITE.phone.display}</a></li>
                    <li><a href={`mailto:${SITE.email}`} className="hover:text-ink">{SITE.email}</a></li>
                    <li>{SITE.hours}</li>
                </ul>
            </div>
        </div>

        <div className="border-t border-line">
            <div className="page-container flex flex-col gap-2 py-5 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between">
                <p>© {new Date().getFullYear()} {SITE.legalName}. All rights reserved.</p>
                <div className="flex flex-wrap gap-x-5 gap-y-1">
                    <Link to="/terms" className="hover:text-ink">Terms of Use</Link>
                    <Link to="/privacy" className="hover:text-ink">Privacy Policy</Link>
                    <span>Payments processed by Paystack</span>
                </div>
            </div>
        </div>
    </footer>
);

export default Footer;
