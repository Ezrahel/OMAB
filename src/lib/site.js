/**
 * Public business details shown across the site (header, footer, contact page).
 * TODO(owner): replace the placeholder phone number, email and address with real ones.
 */
export const SITE = {
    name: 'OMAB Pharma',
    legalName: 'OMAB Pharmaceuticals',
    phone: { display: '+234 800 000 0000', href: 'tel:+2348000000000' },
    email: 'support@omab.com',
    address: ['Victoria Island', 'Lagos, Nigeria'],
    hours: 'Monday to Saturday, 8am – 6pm',
};

export const dashboardPathFor = (profile) => {
    if (profile?.role === 'admin' || profile?.is_superadmin) return '/admin';
    if (profile?.role === 'pharmacy') return '/pharmacy';
    return '/customer';
};
