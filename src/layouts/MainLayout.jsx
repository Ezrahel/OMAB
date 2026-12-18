import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import Footer from '../components/Footer';
import CartDrawer from '../components/CartDrawer';
import Logo from '../components/Logo';
import Button from '../components/ui/Button';
import { dashboardPathFor } from '../lib/site';

const NAV_LINKS = [
    { label: 'How it works', to: '/how-it-works' },
    { label: 'Wholesale', to: '/customer/wholesale' },
    { label: 'For pharmacies', to: '/for-pharmacies' },
    { label: 'About', to: '/about' },
    { label: 'Contact', to: '/contact' },
];

const navLinkClass = ({ isActive }) =>
    `rounded-md px-3 py-2 text-sm transition-colors ${isActive ? 'text-ink font-medium' : 'text-muted hover:text-ink'}`;

const MainLayout = () => {
    const [menuOpen, setMenuOpen] = useState(false);
    const { user, profile, loading, signOut } = useAuth();
    const { cartCount, setIsCartOpen } = useCart();
    const navigate = useNavigate();
    const closeMenu = () => setMenuOpen(false);

    const handleSignOut = async () => {
        await signOut();
        navigate('/');
    };

    const dashboardPath = dashboardPathFor(profile);

    const authActions = loading ? (
        <span className="h-9 w-24" aria-hidden="true" />
    ) : user ? (
        <>
            <Button variant="ghost" onClick={handleSignOut}>Sign out</Button>
            <Button to={dashboardPath}>Dashboard</Button>
        </>
    ) : (
        <>
            <Button variant="ghost" to="/login">Log in</Button>
            <Button to="/register/customer">Get started</Button>
        </>
    );

    return (
        <div className="flex min-h-screen flex-col">
            <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2">
                Skip to content
            </a>

            <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80">
                <div className="page-container flex h-16 items-center justify-between gap-4">
                    <div className="flex items-center gap-8">
                        <Logo />
                        <nav className="hidden items-center lg:flex" aria-label="Main">
                            {NAV_LINKS.map((link) => (
                                <NavLink key={link.to} to={link.to} className={navLinkClass}>{link.label}</NavLink>
                            ))}
                        </nav>
                    </div>

                    <div className="flex items-center gap-1.5">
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
                        <div className="hidden items-center gap-1.5 sm:flex">{authActions}</div>
                        <button
                            type="button"
                            className="rounded-md p-2 text-ink-soft hover:bg-subtle lg:hidden"
                            onClick={() => setMenuOpen((open) => !open)}
                            aria-expanded={menuOpen}
                            aria-controls="mobile-menu"
                            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                        >
                            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
                        </button>
                    </div>
                </div>

                {menuOpen && (
                    <div id="mobile-menu" className="border-t border-line bg-white lg:hidden">
                        <nav className="page-container flex flex-col py-2" aria-label="Mobile">
                            {NAV_LINKS.map((link) => (
                                <NavLink
                                    key={link.to}
                                    to={link.to}
                                    onClick={closeMenu}
                                    className={({ isActive }) => `border-b border-line py-3 text-[15px] last:border-0 ${isActive ? 'font-medium text-ink' : 'text-ink-soft'}`}
                                >
                                    {link.label}
                                </NavLink>
                            ))}
                        </nav>
                        <div className="page-container flex gap-2 pb-4 sm:hidden [&>*]:flex-1" onClick={closeMenu}>{authActions}</div>
                    </div>
                )}
            </header>

            <main id="main" className="flex-1">
                <Outlet />
            </main>

            <Footer />
            <CartDrawer />
        </div>
    );
};

export default MainLayout;
