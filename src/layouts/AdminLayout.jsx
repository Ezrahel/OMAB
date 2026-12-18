import { Inbox, LayoutDashboard, Package, ShieldCheck, ShoppingBag, Store, Users } from 'lucide-react';
import AppShell from '../components/AppShell';

const ADMIN_GROUPS = [
    {
        links: [
            { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
            { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
            { to: '/admin/inbox', label: 'Inbox', icon: Inbox },
        ],
    },
    {
        label: 'Marketplace',
        links: [
            { to: '/admin/pharmacies', label: 'Pharmacy approvals', icon: Store },
            { to: '/admin/products', label: 'Product catalog', icon: Package },
        ],
    },
    {
        label: 'People',
        links: [
            { to: '/admin/users', label: 'Users', icon: Users },
            { to: '/admin/roles', label: 'Roles & access', icon: ShieldCheck },
        ],
    },
];

const AdminLayout = () => <AppShell groups={ADMIN_GROUPS} portalLabel="Administration" settingsPath="/admin/settings" />;

export default AdminLayout;
