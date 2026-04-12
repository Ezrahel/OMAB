import { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, ShoppingBag, FileText, Settings, LogOut, Package, Menu, X, Briefcase } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import NotificationBell from '../components/NotificationBell';

const DashboardLayout = ({ userType = 'customer' }) => {
    const location = useLocation();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const { user, profile, signOut } = useAuth();

    const customerLinks = [
        { name: 'Overview', path: '/customer', icon: LayoutDashboard },
        { name: 'Drug Catalog', path: '/customer/browse', icon: Briefcase },
        { name: 'Pharmacies', path: '/customer/pharmacies', icon: ShoppingBag },
        { name: 'Wholesale', path: '/customer/wholesale', icon: Briefcase },
        { name: 'My Orders', path: '/customer/orders', icon: Package },
        { name: 'Prescriptions', path: '/customer/prescriptions', icon: FileText },
        { name: 'Settings', path: '/customer/settings', icon: Settings },
    ];

    const pharmacyLinks = [
        { name: 'Dashboard', path: '/pharmacy', icon: LayoutDashboard },
        { name: 'Inventory', path: '/pharmacy/inventory', icon: Package },
        { name: 'Orders', path: '/pharmacy/orders', icon: ShoppingBag },
        { name: 'Prescriptions', path: '/pharmacy/prescriptions', icon: FileText },
        { name: 'Settings', path: '/pharmacy/settings', icon: Settings },
    ];

    const links = userType === 'customer' ? customerLinks : pharmacyLinks;
    const closeSidebar = () => setSidebarOpen(false);

    const handleSignOut = async () => {
        try {
            await signOut();
        } catch (error) {
            console.error('Logout error:', error);
        }
    };

    const userInitials = profile?.full_name
        ? profile.full_name.split(' ').map(n => n[0]).join('').toUpperCase()
        : profile?.username ? profile.username.substring(0, 2).toUpperCase() : (user?.email ? user.email[0].toUpperCase() : 'U');

    return (
        <div className="flex min-h-screen pt-4 px-2 sm:px-4 pb-4 gap-2 sm:gap-4 max-w-[1600px] mx-auto">
            {/* Mobile Overlay */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/30 backdrop-blur-sm z-30 lg:hidden"
                    onClick={closeSidebar}
                />
            )}

            {/* Sidebar */}
            <aside className={`
                fixed lg:sticky top-0 lg:top-4 left-0 h-full lg:h-[calc(100vh-32px)]
                w-64 glass-panel flex flex-col p-6 z-40
                transform transition-transform duration-300 ease-in-out
                ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
            `}>
                {/* Mobile Close Button */}
                <button
                    onClick={closeSidebar}
                    className="absolute top-4 right-4 p-2 text-gray-500 hover:text-gray-700 lg:hidden"
                >
                    <X size={24} />
                </button>

                <div className="flex items-center gap-2 text-primary mb-10">
                    <img src="/omab_logo.jpg" alt="OMAB" className="w-9 h-9 object-contain rounded-lg shadow-sm" />
                    <div className="flex flex-col">
                        <span className="font-bold text-lg text-gray-800 leading-tight">OMAB Pharma</span>
                        <span className="text-[10px] uppercase tracking-widest text-primary font-bold">{userType} Portal</span>
                    </div>
                </div>

                <nav className="flex-1 space-y-2 overflow-y-auto pr-2 custom-scrollbar">
                    {links.map((link) => {
                        const Icon = link.icon;
                        const isActive = location.pathname === link.path;

                        return (
                            <Link
                                key={link.path}
                                to={link.path}
                                onClick={closeSidebar}
                                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all no-underline ${isActive
                                    ? 'bg-primary text-white shadow-lg shadow-blue-500/30'
                                    : 'text-gray-600 hover:bg-white/50 hover:text-primary hover:translate-x-1'
                                    }`}
                            >
                                <Icon size={20} />
                                <span className="font-medium">{link.name}</span>
                            </Link>
                        )
                    })}
                </nav>

                <button
                    onClick={handleSignOut}
                    className="flex items-center gap-3 px-4 py-3 text-red-500 font-bold hover:bg-red-50 rounded-xl transition-all mt-auto group"
                >
                    <LogOut size={20} className="group-hover:translate-x-1 transition-transform" />
                    <span>Logout</span>
                </button>
            </aside>

            {/* Main Content */}
            <main className="flex-1 glass-panel p-3 sm:p-8 overflow-y-auto lg:h-[calc(100vh-32px)]">
                <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                    <div className="flex items-center gap-3">
                        {/* Mobile Menu Button */}
                        <button
                            onClick={() => setSidebarOpen(true)}
                            className="p-2 text-gray-600 hover:text-primary hover:bg-blue-50 rounded-xl transition-all lg:hidden"
                        >
                            <Menu size={24} />
                        </button>
                        <div>
                            <p className="text-xs text-gray-400 font-medium mb-1 uppercase tracking-wider">Dashboard</p>
                            <h1 className="text-xl sm:text-2xl font-bold text-gray-800">
                                {links.find(l => l.path === location.pathname)?.name || 'Welcome Back'}
                            </h1>
                        </div>
                    </div>
                    <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                        <NotificationBell />
                        <div className="text-right hidden sm:block">
                            <p className="text-sm font-bold text-gray-800">
                                {profile?.username || profile?.full_name || profile?.name || user?.email || 'User'}
                            </p>
                            <p className="text-[10px] text-gray-400 font-medium uppercase">{profile?.role || 'Customer'}</p>
                        </div>
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-primary flex items-center justify-center text-white font-bold shadow-lg shadow-blue-200 ring-4 ring-white overflow-hidden">
                            {profile?.avatar_url ? (
                                <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                            ) : userInitials}
                        </div>
                    </div>
                </header>
                <Outlet />
            </main>
        </div>
    );
};

export default DashboardLayout;
