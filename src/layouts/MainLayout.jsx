import { Outlet, Link, useNavigate } from 'react-router-dom';
import { User, Menu, X, LogOut, ArrowRight, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { supabase } from '../lib/supabase';
import Footer from '../components/Footer';
import CartDrawer from '../components/CartDrawer';

const MainLayout = () => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const { user, profile, loading, signOut } = useAuth();
    const { cartCount, setIsCartOpen } = useCart();
    const navigate = useNavigate();

    const getDashboardLink = () => {
        if (profile?.role === 'admin') return '/admin';
        if (profile?.role === 'pharmacy') return '/pharmacy';
        return '/customer';
    };

    const handleLogout = async () => {
        try {
            await signOut();
            navigate('/login');
        } catch (error) {
            console.error('Error signing out:', error);
        }
    };

    const dashboardLink = getDashboardLink();

    return (
        <div className="main-layout">
            {/* Glass Navbar */}
            <nav className="fixed top-0 left-0 right-0 z-50 px-4 md:px-6 py-4">
                <div className="container mx-auto">
                    <div className="glass-panel flex items-center justify-between px-6 py-3 relative">
                        {/* Logo Area */}
                        <Link to="/" className="flex items-center gap-3 text-primary no-underline z-50">
                            <img src="/omab_logo.jpg" alt="OMAB Pharma" className="h-10 w-auto object-contain" />
                            <span className="text-lg sm:text-xl font-bold tracking-tight text-[#1a1a1a]">OMAB Pharma</span>
                        </Link>

                        {/* Desktop Navigation Links */}
                        <div className="hidden md:flex items-center gap-8">
                            <Link to="/" className="text-sm font-medium text-gray-600 hover:text-primary transition-colors no-underline">Home</Link>
                            <Link to="/services" className="text-sm font-medium text-gray-600 hover:text-primary transition-colors no-underline">Services</Link>
                            <Link to="/about" className="text-sm font-medium text-gray-600 hover:text-primary transition-colors no-underline">About Us</Link>
                            <Link to="/register/pharmacy" className="text-sm font-medium text-gray-600 hover:text-primary transition-colors no-underline">Partner with Us</Link>
                            <Link to="/contact" className="text-sm font-medium text-gray-600 hover:text-primary transition-colors no-underline">Contact</Link>
                        </div>

                        {/* Navigation & Auth Controls */}
                        <div className="flex items-center gap-2 sm:gap-4">
                            {/* Shopping Cart Icon (Always Visible) */}
                            <button 
                                onClick={() => setIsCartOpen(true)}
                                className="relative p-2.5 bg-gray-50 text-gray-600 hover:text-primary hover:bg-white rounded-xl transition-all group shadow-inner"
                            >
                                <ShoppingBag size={18} className="group-hover:scale-110 transition-transform md:w-5 md:h-5" />
                                {cartCount > 0 && (
                                    <span className="absolute -top-1 -right-1 bg-primary text-white text-[9px] font-black w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded-full ring-2 sm:ring-4 ring-white shadow-lg animate-in zoom-in duration-300">
                                        {cartCount}
                                    </span>
                                )}
                            </button>

                            {/* Desktop Auth Buttons (Hidden on Mobile) */}
                            <div className="hidden md:flex items-center gap-3">

                            {loading ? (
                                <div className="h-10 flex items-center px-6">
                                    <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                                </div>
                            ) : user ? (
                                <>
                                    {profile?.role === 'customer' && (
                                        <Link to="/customer/pharmacies" className="text-sm font-semibold text-primary hover:text-primary-dark no-underline px-2">Browse Pharmacy</Link>
                                    )}
                                    <Link to={dashboardLink} className="text-sm font-semibold text-primary hover:text-primary-dark no-underline px-2">
                                        Dashboard
                                    </Link>
                                    <div className="h-4 w-[1px] bg-gray-300"></div>
                                    <button onClick={handleLogout} className="btn btn-primary text-sm py-2 px-6 no-underline flex items-center gap-2">
                                        <LogOut size={16} />
                                        Logout
                                    </button>
                                </>
                            ) : (
                                <>
                                    <Link to="/login" className="text-sm font-semibold text-primary hover:text-primary-dark no-underline px-2">Login</Link>
                                    <div className="h-4 w-[1px] bg-gray-300"></div>
                                    <Link to="/register/customer" className="btn btn-primary text-sm py-2 px-6 no-underline">
                                        Get Started
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Mobile Menu Toggle */}
                        <button
                            className="md:hidden text-gray-600 hover:text-primary z-50"
                            onClick={() => setIsMenuOpen(!isMenuOpen)}
                        >
                            {isMenuOpen ? <X size={28} /> : <Menu size={28} />}
                        </button>

                        {/* Mobile Menu Dropdown */}
                        {isMenuOpen && (
                            <div className="absolute top-full left-0 right-0 mt-4 p-4 md:hidden">
                                <div className="glass-card p-6 flex flex-col gap-4 animate-in slide-in-from-top-4 fade-in duration-200">
                                    <div className="flex flex-col gap-2 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                                        <Link onClick={() => setIsMenuOpen(false)} to="/" className="text-base font-medium text-gray-700 hover:text-primary py-2.5 border-b border-gray-100 flex items-center justify-between">
                                            Home
                                            <ArrowRight size={16} className="text-gray-300" />
                                        </Link>
                                        <Link onClick={() => setIsMenuOpen(false)} to="/services" className="text-base font-medium text-gray-700 hover:text-primary py-2.5 border-b border-gray-100 flex items-center justify-between">
                                            Services
                                            <ArrowRight size={16} className="text-gray-300" />
                                        </Link>
                                        <Link onClick={() => setIsMenuOpen(false)} to="/about" className="text-base font-medium text-gray-700 hover:text-primary py-2.5 border-b border-gray-100 flex items-center justify-between">
                                            About Us
                                            <ArrowRight size={16} className="text-gray-300" />
                                        </Link>
                                        <Link onClick={() => setIsMenuOpen(false)} to="/register/pharmacy" className="text-base font-medium text-gray-700 hover:text-primary py-2.5 border-b border-gray-100 flex items-center justify-between">
                                            Partner with Us
                                            <ArrowRight size={16} className="text-gray-300" />
                                        </Link>
                                        <Link onClick={() => setIsMenuOpen(false)} to="/contact" className="text-base font-medium text-gray-700 hover:text-primary py-2.5 border-b border-gray-100 flex items-center justify-between">
                                            Contact
                                            <ArrowRight size={16} className="text-gray-300" />
                                        </Link>
                                    </div>

                                    <div className="flex flex-col gap-3 mt-2">
                                        {loading ? (
                                            <div className="flex justify-center py-4">
                                                <div className="h-6 w-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                                            </div>
                                        ) : user ? (
                                            <>
                                                {profile?.role === 'customer' && (
                                                    <Link onClick={() => setIsMenuOpen(false)} to="/customer/pharmacies" className="btn bg-white border border-gray-200 text-primary w-full text-center py-3">Browse Pharmacy</Link>
                                                )}
                                                <Link onClick={() => setIsMenuOpen(false)} to={dashboardLink} className="btn btn-primary w-full text-center py-3">Dashboard</Link>
                                                <button onClick={() => { setIsMenuOpen(false); handleLogout(); }} className="btn bg-red-50 text-red-600 border border-red-100 w-full text-center py-3 flex items-center justify-center gap-2">
                                                    <LogOut size={16} />
                                                    Logout
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <Link onClick={() => setIsMenuOpen(false)} to="/login" className="btn bg-white border border-gray-200 text-primary w-full text-center py-3">Login</Link>
                                                <Link onClick={() => setIsMenuOpen(false)} to="/register/customer" className="btn btn-primary w-full text-center py-3">Get Started</Link>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </nav>

            {/* Main Content Area */}
            <main className="pt-28 min-h-screen pb-12">
                <Outlet />
            </main>

            <Footer />
            
            {/* Global Cart Drawer */}
            <CartDrawer />
        </div>
    );
};

export default MainLayout;
