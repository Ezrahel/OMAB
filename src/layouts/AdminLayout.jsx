import { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import {
    LayoutDashboard,
    ShoppingBag,
    Users,
    Package,
    ShieldCheck,
    Settings,
    LogOut,
    Bell,
    Search,
    Menu,
    X,
    ArrowRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';

const AdminLayout = () => {
    const { profile } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const links = [
        { name: 'Overview', path: '/admin', icon: LayoutDashboard },
        { name: 'Pharmacy Approvals', path: '/admin/pharmacies', icon: ShieldCheck },
        { name: 'User Panels', path: '/admin/users', icon: Users },
        { name: 'Orders', path: '/admin/orders', icon: ShoppingBag },
        { name: 'Role Management', path: '/admin/roles', icon: Users },
        { name: 'Product Catalog', path: '/admin/products', icon: Package },
        { name: 'System Settings', path: '/admin/settings', icon: Settings },
    ];

    const handleLogout = async () => {
        await supabase.auth.signOut();
        navigate('/login');
    };

    const closeSidebar = () => setSidebarOpen(false);

    return (
        <div className="flex min-h-screen pt-4 px-2 sm:px-4 pb-4 gap-2 sm:gap-4 max-w-[1600px] mx-auto bg-gray-50/50">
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
                w-72 glass-panel flex flex-col p-6 z-40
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

                <div className="flex items-center gap-3 text-primary mb-10 px-2">
                    <img src="/omab_logo.jpg" alt="OMAB" className="w-10 h-10 object-contain rounded-xl shadow-lg" />
                    <div>
                        <h2 className="font-bold text-xl text-gray-900 leading-tight">OMAB</h2>
                        <span className="text-xs font-medium text-gray-500 uppercase tracking-widest">Admin Suite</span>
                    </div>
                </div>

                <nav className="flex-1 space-y-2 overflow-y-auto">
                    <p className="px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">Main Menu</p>
                    {links.map((link) => {
                        const Icon = link.icon;
                        const isActive = location.pathname === link.path || (link.path !== '/admin' && location.pathname.startsWith(link.path));

                        return (
                            <Link
                                key={link.path}
                                to={link.path}
                                onClick={closeSidebar}
                                className={`flex items-center gap-3 px-4 py-3.5 rounded-2xl transition-all duration-300 group relative overflow-hidden ${isActive
                                    ? 'bg-primary text-white shadow-xl shadow-blue-500/20'
                                    : 'text-gray-600 hover:bg-white/60 hover:text-primary hover:shadow-lg hover:shadow-gray-200/50'
                                    }`}
                            >
                                <Icon size={22} className={`transition-transform duration-300 ${isActive ? 'scale-110' : 'group-hover:scale-110'}`} />
                                <span className="font-medium relative z-10">{link.name}</span>
                                {isActive && (
                                    <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent pointer-events-none" />
                                )}
                            </Link>
                        )
                    })}
                </nav>

                <div className="mt-auto pt-6 border-t border-gray-200/50">
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-3 px-4 py-3.5 text-gray-500 hover:text-red-500 hover:bg-red-50 rounded-2xl transition-all w-full group"
                    >
                        <LogOut size={22} className="group-hover:-translate-x-1 transition-transform" />
                        <span className="font-medium">Logout</span>
                    </button>
                </div>
            </aside>

            {/* Main Content Area */}
            <main className="flex-1 flex flex-col min-w-0 lg:h-[calc(100vh-32px)]">
                {/* Header */}
                <header className="glass-panel mb-2 sm:mb-4 px-4 sm:px-8 py-4 sm:py-5 flex justify-between items-center sticky top-0 z-10">
                    {/* Mobile Menu Button */}
                    <button
                        onClick={() => setSidebarOpen(true)}
                        className="p-2 text-gray-600 hover:text-primary hover:bg-blue-50 rounded-xl transition-all lg:hidden mr-3"
                    >
                        <Menu size={24} />
                    </button>

                    <div className="flex-1 min-w-0">
                        <h1 className="text-lg sm:text-2xl font-bold text-gray-900 tracking-tight truncate">
                            {links.find(l => l.path === location.pathname)?.name || 'Dashboard'}
                        </h1>
                        <p className="text-xs sm:text-sm text-gray-500 hidden sm:block">Welcome back, Administrator</p>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-6">
                        {/* Search - hidden on mobile */}
                        <div className="relative group hidden md:block">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Search size={18} className="text-gray-400 group-focus-within:text-primary transition-colors" />
                            </div>
                            <input
                                type="text"
                                placeholder="Global Search..."
                                className="pl-10 pr-4 py-2.5 bg-gray-100/50 border border-transparent focus:border-primary/30 focus:bg-white focus:ring-4 focus:ring-blue-500/10 rounded-xl text-sm w-48 lg:w-64 transition-all outline-none"
                            />
                        </div>

                        <button className="relative p-2 sm:p-2.5 text-gray-500 hover:text-primary hover:bg-blue-50 rounded-xl transition-all">
                            <Bell size={20} className="sm:w-[22px] sm:h-[22px]" />
                            <span className="absolute top-1.5 sm:top-2 right-1.5 sm:right-2.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
                        </button>

                        <div className="flex items-center gap-2 sm:gap-3 pl-2 sm:pl-6 border-l border-gray-200/50">
                            <div className="text-right hidden lg:block">
                                <p className="text-sm font-semibold text-gray-900">{profile?.full_name || 'Admin User'}</p>
                                <p className="text-xs text-blue-500 font-medium">{profile?.is_superadmin ? 'Super Admin' : 'Administrator'}</p>
                            </div>
                            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-gray-100 to-gray-200 p-0.5 shadow-inner">
                                <div className="w-full h-full rounded-[14px] bg-white flex items-center justify-center text-primary font-bold text-sm sm:text-lg overflow-hidden">
                                    {profile?.avatar_url ? (
                                        <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                                    ) : (
                                        (profile?.full_name || 'A').split(' ').map(n => n[0]).join('').toUpperCase()
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </header>

                {/* Page Content */}
                <div className="flex-1 glass-panel p-3 sm:p-8 overflow-y-auto relative">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default AdminLayout;
