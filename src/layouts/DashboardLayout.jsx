import { FileText, LayoutDashboard, Package, Pill, ShoppingBag, Store, Boxes, ClipboardCheck, Users } from 'lucide-react';
import { useCart } from '../context/CartContext';
import AppShell from '../components/AppShell';
import CartDrawer from '../components/CartDrawer';

const CUSTOMER_GROUPS = [
    {
        links: [
            { to: '/customer', label: 'Overview', icon: LayoutDashboard, end: true },
            { to: '/customer/browse', label: 'Shop medicines', icon: Pill },
            { to: '/customer/pharmacies', label: 'Pharmacies', icon: Store },
            { to: '/customer/wholesale', label: 'Wholesale', icon: Boxes },
        ],
    },
    {
        label: 'Your account',
        links: [
            { to: '/customer/orders', label: 'Orders', icon: Package },
            { to: '/customer/prescriptions', label: 'Prescriptions', icon: FileText },
        ],
    },
];

const PHARMACY_GROUPS = [
    {
        links: [
            { to: '/pharmacy', label: 'Overview', icon: LayoutDashboard, end: true },
            { to: '/pharmacy/orders', label: 'Orders', icon: ShoppingBag },
            { to: '/pharmacy/inventory', label: 'Inventory', icon: Package },
            { to: '/pharmacy/prescriptions', label: 'Prescriptions', icon: ClipboardCheck },
            { to: '/pharmacy/customers', label: 'Customers', icon: Users },
        ],
    },
];

const BagButton = () => {
    const { cartCount, setIsCartOpen } = useCart();
    return (
        <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="relative rounded-md p-2 text-ink-soft transition-colors hover:bg-subtle hover:text-ink"
            aria-label={`Open bag${cartCount ? `, ${cartCount} items` : ''}`}
        >
            <ShoppingBag className="size-5" />
            {cartCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex min-w-[18px] items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-medium leading-[18px] text-white tabular">
                    {cartCount > 99 ? '99+' : cartCount}
                </span>
            )}
        </button>
    );
};

const DashboardLayout = ({ userType = 'customer' }) => {
    const isCustomer = userType === 'customer';
    return (
        <>
            <AppShell
                groups={isCustomer ? CUSTOMER_GROUPS : PHARMACY_GROUPS}
                portalLabel={isCustomer ? 'Customer' : 'Pharmacy'}
                settingsPath={isCustomer ? '/customer/settings' : '/pharmacy/settings'}
                topBarExtra={isCustomer ? <BagButton /> : null}
            />
            {isCustomer && <CartDrawer />}
        </>
    );
};

export default DashboardLayout;
