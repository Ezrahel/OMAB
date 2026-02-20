import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import {
    Users,
    Building2,
    TrendingUp,
    ShoppingCart,
    Activity,
    Clock,
    MapPin,
    Loader2,
    Shield,
    Plus,
    Mail,
    Lock,
    X,
    Check
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const UserPanels = () => {
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        totalCustomers: 0,
        activePharmacies: 0,
        pendingPharmacies: 0
    });
    const [customers, setCustomers] = useState([]);
    const [pharmaciesData, setPharmaciesData] = useState([]);
    const [adminsData, setAdminsData] = useState([]);
    const [view, setView] = useState('customers');
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [createLoading, setCreateLoading] = useState(false);
    const [newAdmin, setNewAdmin] = useState({ fullName: '', email: '', password: '', role: 'admin' });
    const { createAdminAccount, profile } = useAuth();

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            // Fetch pharmacies
            const { data: pharmacies, error: pharmacyError } = await supabase
                .from('pharmacies')
                .select('*')
                .order('created_at', { ascending: false });

            if (pharmacyError) throw pharmacyError;

            // Fetch all profiles
            const { data: profiles, error: profileError } = await supabase
                .from('profiles')
                .select('*')
                .order('updated_at', { ascending: false });

            if (profileError) throw profileError;

            const customersData = profiles?.filter(p => p.role === 'customer') || [];
            const adminsData = profiles?.filter(p => p.role === 'admin') || [];

            const activePharmacies = pharmacies?.filter(p => p.status === 'approved').length || 0;
            const pendingPharmacies = pharmacies?.filter(p => p.status === 'pending').length || 0;

            setStats({
                totalCustomers: customersData?.length || 0,
                activePharmacies,
                pendingPharmacies
            });

            setCustomers(customersData);
            setPharmaciesData(pharmacies || []);
            setAdminsData(adminsData);

        } catch (error) {
            console.error('Error fetching user data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateAdmin = async (e) => {
        e.preventDefault();
        setCreateLoading(true);
        try {
            await createAdminAccount(newAdmin.email, newAdmin.password, newAdmin.fullName, newAdmin.role);
            setIsCreateModalOpen(false);
            setNewAdmin({ fullName: '', email: '', password: '', role: 'admin' });
            fetchData();
        } catch (error) {
            alert(error.message);
        } finally {
            setCreateLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 className="animate-spin text-primary" size={40} />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Stats Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div
                    onClick={() => setView('customers')}
                    className={`glass-card p-6 cursor-pointer transition-all duration-300 ${view === 'customers' ? 'ring-2 ring-primary shadow-lg shadow-blue-500/20' : 'hover:shadow-md'}`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-gray-500 text-sm font-medium">Total Customers</p>
                            <h3 className="text-3xl font-bold text-gray-900 mt-1">{stats.totalCustomers}</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-400 text-white flex items-center justify-center shadow-lg shadow-blue-500/30">
                            <Users size={28} />
                        </div>
                    </div>
                </div>

                <div
                    onClick={() => setView('pharmacies')}
                    className={`glass-card p-6 cursor-pointer transition-all duration-300 ${view === 'pharmacies' ? 'ring-2 ring-primary shadow-lg shadow-blue-500/20' : 'hover:shadow-md'}`}
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-gray-500 text-sm font-medium">Active Pharmacies</p>
                            <h3 className="text-3xl font-bold text-gray-900 mt-1">{stats.activePharmacies}</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-400 text-white flex items-center justify-center shadow-lg shadow-green-500/30">
                            <Building2 size={28} />
                        </div>
                    </div>
                </div>

                <div className="glass-card p-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-gray-500 text-sm font-medium">Pending Approval</p>
                            <h3 className="text-3xl font-bold text-gray-900 mt-1">{stats.pendingPharmacies}</h3>
                        </div>
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-yellow-500 to-orange-400 text-white flex items-center justify-center shadow-lg shadow-yellow-500/30">
                            <Clock size={28} />
                        </div>
                    </div>
                </div>
            </div>

            {/* View Toggle */}
            <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-xl w-fit">
                <button
                    onClick={() => setView('customers')}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${view === 'customers' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    Customers
                </button>
                <button
                    onClick={() => setView('pharmacies')}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${view === 'pharmacies' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    Pharmacies
                </button>
                <button
                    onClick={() => setView('admins')}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${view === 'admins' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
                >
                    Admins
                </button>
            </div>

            {/* Actions Bar (Only for Admins view) */}
            {view === 'admins' && profile?.is_superadmin && (
                <div className="flex justify-end">
                    <button
                        onClick={() => setIsCreateModalOpen(true)}
                        className="btn btn-primary flex items-center gap-2 rounded-xl py-2.5 shadow-lg shadow-blue-500/20"
                    >
                        <Plus size={18} />
                        <span>Create Admin Account</span>
                    </button>
                </div>
            )}

            {/* Detailed Lists */}
            {view === 'customers' && (
                <div className="glass-card overflow-hidden">
                    <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                        <h3 className="text-lg font-bold text-gray-800">Customer Overview</h3>
                        <span className="text-xs text-gray-400">Showing all customers</span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-gray-50/50">
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Customer</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Username</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Joined</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {customers.length === 0 ? (
                                    <tr>
                                        <td colSpan="3" className="px-6 py-8 text-center text-gray-400 text-sm">No customers found</td>
                                    </tr>
                                ) : (
                                    customers.map(customer => (
                                        <tr key={customer.id} className="hover:bg-blue-50/30 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-primary font-bold overflow-hidden">
                                                        {customer.avatar_url ? (
                                                            <img src={customer.avatar_url} alt={customer.full_name} className="w-full h-full object-cover" />
                                                        ) : (
                                                            (customer.full_name || 'U').charAt(0).toUpperCase()
                                                        )}
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-gray-900">{customer.full_name || 'Unnamed'}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-sm text-gray-500">@{customer.username}</td>
                                            <td className="px-6 py-4 text-sm text-gray-500">{new Date(customer.updated_at).toLocaleDateString()}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {view === 'pharmacies' && (
                <div className="glass-card overflow-hidden">
                    <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                        <h3 className="text-lg font-bold text-gray-800">Pharmacy Partners</h3>
                        <span className="text-xs text-gray-400">All registered pharmacies</span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-gray-50/50">
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Pharmacy</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Contact</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {pharmaciesData.length === 0 ? (
                                    <tr>
                                        <td colSpan="3" className="px-6 py-8 text-center text-gray-400 text-sm">No pharmacies found</td>
                                    </tr>
                                ) : (
                                    pharmaciesData.map(pharmacy => (
                                        <tr key={pharmacy.id} className="hover:bg-blue-50/30 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center text-green-600">
                                                        <Building2 size={20} />
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-gray-900">{pharmacy.name}</p>
                                                        <div className="flex items-center gap-1 text-xs text-gray-500">
                                                            <MapPin size={12} />
                                                            {pharmacy.address}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="text-sm">
                                                    <div className="text-gray-900">{pharmacy.email}</div>
                                                    <div className="text-gray-500 text-xs">{pharmacy.phone}</div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`px-2.5 py-1 rounded-full text-xs font-bold capitalize ${pharmacy.status === 'approved' ? 'bg-green-100 text-green-700' :
                                                    pharmacy.status === 'rejected' ? 'bg-red-100 text-red-700' :
                                                        'bg-yellow-100 text-yellow-700'
                                                    }`}>
                                                    {pharmacy.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {view === 'admins' && (
                <div className="glass-card overflow-hidden">
                    <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                        <h3 className="text-lg font-bold text-gray-800">Admin Team</h3>
                        <span className="text-xs text-gray-400">Total {adminsData.length} administrators</span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-gray-50/50">
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Administrator</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Role</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">System Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {adminsData.length === 0 ? (
                                    <tr>
                                        <td colSpan="3" className="px-6 py-8 text-center text-gray-400 text-sm">No admins found</td>
                                    </tr>
                                ) : (
                                    adminsData.map(admin => (
                                        <tr key={admin.id} className="hover:bg-blue-50/30 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-primary font-bold overflow-hidden">
                                                        {admin.avatar_url ? (
                                                            <img src={admin.avatar_url} alt={admin.full_name} className="w-full h-full object-cover" />
                                                        ) : (
                                                            (admin.full_name || 'A').charAt(0).toUpperCase()
                                                        )}
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-gray-900">{admin.full_name || 'Admin User'}</p>
                                                        <p className="text-xs text-gray-400">@{admin.username || 'admin'}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2">
                                                    <Shield size={14} className={admin.is_superadmin ? 'text-amber-500' : 'text-blue-500'} />
                                                    <span className={`text-sm font-medium ${admin.is_superadmin ? 'text-amber-600' : 'text-blue-600'}`}>
                                                        {admin.is_superadmin ? 'Super Admin' : 'Admin'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold">
                                                    Active
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Create Admin Modal */}
            {isCreateModalOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setIsCreateModalOpen(false)}></div>
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 relative z-10 animate-fade-in border border-gray-100">
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <h3 className="text-2xl font-bold text-gray-900">Create Admin Account</h3>
                                <p className="text-gray-500 text-sm">Setup a new administrator profile</p>
                            </div>
                            <button onClick={() => setIsCreateModalOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-all">
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateAdmin} className="space-y-5">
                            <div className="space-y-1.5">
                                <label className="block text-sm font-semibold text-gray-700 ml-1">Full Name</label>
                                <input
                                    type="text"
                                    required
                                    value={newAdmin.fullName}
                                    onChange={(e) => setNewAdmin({ ...newAdmin, fullName: e.target.value })}
                                    className="w-full px-4 py-3 rounded-2xl bg-gray-50 border border-transparent focus:border-primary/30 focus:bg-white focus:ring-4 focus:ring-blue-100 outline-none transition-all shadow-sm"
                                    placeholder="e.g. John Doe"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="block text-sm font-semibold text-gray-700 ml-1">Email Address</label>
                                <div className="relative">
                                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                    <input
                                        type="email"
                                        required
                                        value={newAdmin.email}
                                        onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
                                        className="w-full pl-11 pr-4 py-3 rounded-2xl bg-gray-50 border border-transparent focus:border-primary/30 focus:bg-white focus:ring-4 focus:ring-blue-100 outline-none transition-all shadow-sm"
                                        placeholder="admin@omab.com"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="block text-sm font-semibold text-gray-700 ml-1">Temporary Password</label>
                                <div className="relative">
                                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                                    <input
                                        type="password"
                                        required
                                        value={newAdmin.password}
                                        onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                                        className="w-full pl-11 pr-4 py-3 rounded-2xl bg-gray-50 border border-transparent focus:border-primary/30 focus:bg-white focus:ring-4 focus:ring-blue-100 outline-none transition-all shadow-sm"
                                        placeholder="••••••••"
                                    />
                                </div>
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsCreateModalOpen(false)}
                                    className="flex-1 py-3 text-gray-600 font-bold hover:bg-gray-100 rounded-2xl transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={createLoading}
                                    className="flex-1 py-3 bg-primary text-white font-bold rounded-2xl hover:bg-blue-600 shadow-lg shadow-blue-500/20 transition-all flex items-center justify-center gap-2"
                                >
                                    {createLoading ? (
                                        <>
                                            <Loader2 className="animate-spin" size={20} />
                                            <span>Creating...</span>
                                        </>
                                    ) : (
                                        <>
                                            <span>Create Account</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default UserPanels;
