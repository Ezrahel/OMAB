import { Outlet, Link } from 'react-router-dom';
import { User, Menu, X } from 'lucide-react';
import { useState } from 'react';
import Footer from '../components/Footer';

const MainLayout = () => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    return (
        <div className="main-layout">
            {/* Glass Navbar */}
            <nav className="fixed top-0 left-0 right-0 z-50 px-4 md:px-6 py-4">
                <div className="container mx-auto">
                    <div className="glass-panel flex items-center justify-between px-6 py-3 relative">
                        {/* Logo Area */}
                        <Link to="/" className="flex items-center gap-2 text-primary no-underline z-50">
                            <img src="/omab_logo.jpg" alt="OMAB Pharma" className="w-8 h-8 sm:w-10 sm:h-10 object-contain rounded-lg" />
                            <span className="text-lg sm:text-xl font-bold tracking-tight text-[#1a1a1a]">OMAB Pharma</span>
                        </Link>

                        {/* Desktop Navigation Links */}
                        <div className="hidden md:flex items-center gap-8">
                            <Link to="/" className="text-sm font-medium text-gray-600 hover:text-primary transition-colors no-underline">Home</Link>
                            <Link to="/services" className="text-sm font-medium text-gray-600 hover:text-primary transition-colors no-underline">Services</Link>
                            <Link to="/about" className="text-sm font-medium text-gray-600 hover:text-primary transition-colors no-underline">About Us</Link>
                            <Link to="/retail-registration" className="text-sm font-medium text-gray-600 hover:text-primary transition-colors no-underline">Partner with Us</Link>
                            <Link to="/contact" className="text-sm font-medium text-gray-600 hover:text-primary transition-colors no-underline">Contact</Link>
                        </div>

                        {/* Desktop Auth Buttons */}
                        <div className="hidden md:flex items-center gap-3">
                            <Link to="/login" className="text-sm font-semibold text-primary hover:text-primary-dark no-underline px-2">Login</Link>
                            <div className="h-4 w-[1px] bg-gray-300"></div>
                            <Link to="/register/customer" className="btn btn-primary text-sm py-2 px-6 no-underline">
                                Get Started
                            </Link>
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
                                    <Link onClick={() => setIsMenuOpen(false)} to="/" className="text-base font-medium text-gray-700 hover:text-primary py-2 border-b border-gray-100">Home</Link>
                                    <Link onClick={() => setIsMenuOpen(false)} to="/services" className="text-base font-medium text-gray-700 hover:text-primary py-2 border-b border-gray-100">Services</Link>
                                    <Link onClick={() => setIsMenuOpen(false)} to="/about" className="text-base font-medium text-gray-700 hover:text-primary py-2 border-b border-gray-100">About Us</Link>
                                    <Link onClick={() => setIsMenuOpen(false)} to="/retail-registration" className="text-base font-medium text-gray-700 hover:text-primary py-2 border-b border-gray-100">Partner with Us</Link>
                                    <Link onClick={() => setIsMenuOpen(false)} to="/contact" className="text-base font-medium text-gray-700 hover:text-primary py-2 border-b border-gray-100">Contact</Link>

                                    <div className="flex flex-col gap-3 mt-2">
                                        <Link onClick={() => setIsMenuOpen(false)} to="/login" className="btn bg-white border border-gray-200 text-primary w-full text-center py-3">Login</Link>
                                        <Link onClick={() => setIsMenuOpen(false)} to="/register/customer" className="btn btn-primary w-full text-center py-3">Get Started</Link>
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
        </div>
    );
};

export default MainLayout;
