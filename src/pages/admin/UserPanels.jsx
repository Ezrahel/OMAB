import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import {
    Users,
    Building2,
    UserCheck,
    TrendingUp,
    ShoppingCart,
    Activity,
    Clock,
    MapPin,
    Loader2
} from 'lucide-react';

const UserPanels = () => {
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        totalCustomers: 0,
        activePharmacies: 0,
        pendingPharmacies: 0
    });
    const [view, setView] = useState('customers');

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            // Fetch pharmacy counts by status
            const { data: pharmacies, error: pharmacyError } = await supabase
                .from('pharmacies')
                .select('status');

            if (pharmacyError) throw pharmacyError;

            const activePharmacies = pharmacies?.filter(p => p.status === 'approved').length || 0;
            const pendingPharmacies = pharmacies?.filter(p => p.status === 'pending').length || 0;

            // Fetch customer (profile) count
            const { count: customerCount, error: customerError } = await supabase
                .from('profiles')
                .select('*', { count: 'exact', head: true });

            if (customerError) throw customerError;

            setStats({
                totalCustomers: customerCount || 0,
                activePharmacies,
                pendingPharmacies
            });
        } catch (error) {
            console.error('Error fetching user data:', error);
        } finally {
            setLoading(false);
        }
    };

    // Mock Data for Visualizations
    const customerData = [
        { id: 1, name: 'Florish Temitope', email: 'florish@example.com', orders: 15, joined: '2 days ago', status: 'active' },
        { id: 2, name: 'Adebola Olaoluwa', email: 'adebola@example.com', orders: 8, joined: '1 week ago', status: 'active' },
        { id: 3, name: 'Tianah Abimbola', email: 'tianah@example.com', orders: 3, joined: '3 weeks ago', status: 'inactive' },
    ];

    const pharmacyData = [
        { id: 1, name: 'HealthPlus Pharmacy', location: 'Lagos', products: 150, revenue: '₦2.1M', status: 'active' },
        { id: 2, name: 'MedCare Outlets', location: 'Abuja', products: 85, revenue: '₦900K', status: 'active' },
        { id: 3, name: 'DrugMart', location: 'Port Harcourt', products: 230, revenue: '₦3.5M', status: 'active' },
    ];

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
            </div>

            {/* Detailed Lists */}
            {view === 'customers' && (
                <div className="glass-card overflow-hidden">
                    <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                        <h3 className="text-lg font-bold text-gray-800">Customer Overview</h3>
                        <span className="text-xs text-gray-400">Showing recent activity</span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-gray-50/50">
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Customer</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Orders</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Joined</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {customerData.map(customer => (
                                    <tr key={customer.id} className="hover:bg-blue-50/30 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-primary font-bold">
                                                    {customer.name.split(' ').map(n => n[0]).join('')}
                                                </div>
                                                <div>
                                                    <p className="font-semibold text-gray-900">{customer.name}</p>
                                                    <p className="text-xs text-gray-500">{customer.email}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2 text-gray-700">
                                                <ShoppingCart size={16} className="text-gray-400" />
                                                <span className="font-medium">{customer.orders}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-500">{customer.joined}</td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-bold capitalize ${customer.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                                {customer.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {view === 'pharmacies' && (
                <div className="glass-card overflow-hidden">
                    <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                        <h3 className="text-lg font-bold text-gray-800">Pharmacy Performance</h3>
                        <span className="text-xs text-gray-400">Top performing partners</span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-gray-50/50">
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Pharmacy</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Products</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Revenue</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {pharmacyData.map(pharmacy => (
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
                                                        {pharmacy.location}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 font-medium text-gray-700">{pharmacy.products}</td>
                                        <td className="px-6 py-4">
                                            <span className="font-bold text-green-600">{pharmacy.revenue}</span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="px-2.5 py-1 rounded-full text-xs font-bold capitalize bg-green-100 text-green-700">
                                                {pharmacy.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};

export default UserPanels;
