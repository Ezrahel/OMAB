/**
 * Human-readable description of the platform's access model.
 * The authoritative rules live in supabase/migrations/018_security_hardening.sql —
 * keep this list in step with those policies when either changes.
 */
export const ROLE_DEFINITIONS = [
    {
        id: 'superadmin',
        name: 'Super Admin',
        countKey: 'superadmins',
        description: 'An admin who can also create admin accounts and grant or revoke admin access.',
        capabilities: ['Everything an Admin can do', 'Create admin accounts', 'Grant or revoke admin access'],
    },
    {
        id: 'admin',
        name: 'Admin',
        countKey: 'admins',
        description: 'Operates the marketplace.',
        capabilities: [
            'Approve or reject pharmacies',
            'Manage the global product catalog',
            'View all orders, customers and payments',
            'Review prescriptions',
        ],
    },
    {
        id: 'pharmacy',
        name: 'Pharmacy',
        countKey: 'pharmacy_accounts',
        description: 'A registered pharmacy. Everything except viewing its application is locked until an admin approves it.',
        capabilities: [
            'Manage own inventory, prices and wholesale tiers',
            'Process orders placed with it',
            'Verify or reject customer prescriptions',
        ],
    },
    {
        id: 'customer',
        name: 'Customer',
        countKey: 'customers',
        description: 'Default role for everyone who signs up.',
        capabilities: [
            'Browse and buy from approved pharmacies',
            'Upload prescriptions',
            'Track own orders',
        ],
    },
];
