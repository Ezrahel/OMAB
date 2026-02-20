import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { Package, Search, ExternalLink, Clock, CheckCircle, Truck, XCircle, Loader2 } from 'lucide-react';

const CustomerOrders = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        const fetchOrders = async () => {
            if (!user) return;
            try {
                const data = await api.orders.getByUser(user.id, 'customer');
                setOrders(data);
            } catch (error) {
                console.error('Error fetching orders:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchOrders();
    }, [user]);

    const getStatusStyles = (status) => {
        switch (status) {
            case 'pending': return 'bg-yellow-50 text-yellow-600 border-yellow-100';
            case 'processing': return 'bg-blue-50 text-blue-600 border-blue-100';
            case 'dispatched': return 'bg-purple-50 text-purple-600 border-purple-100';
            case 'delivered': return 'bg-green-50 text-green-600 border-green-100';
            case 'cancelled': return 'bg-red-50 text-red-600 border-red-100';
            default: return 'bg-gray-50 text-gray-600 border-gray-100';
        }
    };

    const getStatusIcon = (status) => {
        switch (status) {
            case 'pending': return <Clock size={16} />;
            case 'processing': return <Loader2 size={16} className="animate-spin" />;
            case 'dispatched': return <Truck size={16} />;
            case 'delivered': return <CheckCircle size={16} />;
            case 'cancelled': return <XCircle size={16} />;
            default: return null;
        }
    };

    const filteredOrders = orders.filter(order =>
        order.id.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
                <Loader2 className="animate-spin text-primary" size={48} />
                <p className="text-gray-500 font-bold uppercase tracking-widest text-xs">Loading your orders...</p>
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">My Orders</h2>
                    <p className="text-gray-500 mt-1 font-medium text-sm sm:text-base">Track and manage your medication history</p>
                </div>

                <div className="relative group max-w-md w-full sm:w-72">
                    <input
                        type="text"
                        placeholder="Search by Order ID..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-white border border-gray-100 rounded-2xl px-5 py-3 pl-12 focus:ring-4 focus:ring-primary/10 focus:border-primary outline-none transition-all font-medium text-gray-800 shadow-sm"
                    />
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                </div>
            </div>

            {filteredOrders.length === 0 ? (
                <div className="glass-card p-16 text-center space-y-6">
                    <div className="w-24 h-24 bg-gray-50 rounded-[2.5rem] flex items-center justify-center text-gray-300 mx-auto border border-gray-100 shadow-inner">
                        <Package size={48} />
                    </div>
                    <div>
                        <h3 className="text-xl font-bold text-gray-800">No orders found</h3>
                        <p className="text-gray-500 mt-2 max-w-xs mx-auto">When you order medication, it will appear here for you to track.</p>
                    </div>
                    <button
                        onClick={() => navigate('/customer/browse')}
                        className="btn btn-primary px-8"
                    >
                        Browse Pharmacy
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-6">
                    {filteredOrders.map((order) => (
                        <div key={order.id} className="glass-card p-6 hover:shadow-2xl hover:shadow-blue-500/5 transition-all group border-transparent hover:border-blue-100/50">
                            <div className="flex flex-wrap items-center justify-between gap-6">
                                <div className="flex items-center gap-6">
                                    <div className="w-16 h-16 rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-center group-hover:scale-110 transition-transform">
                                        <Package className="text-primary" size={28} />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                                            <span className="font-black text-gray-900 text-base sm:text-lg tracking-tight uppercase">#{order.id.slice(0, 8)}</span>
                                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border flex items-center gap-1.5 ${getStatusStyles(order.status)}`}>
                                                {getStatusIcon(order.status)}
                                                {order.status}
                                            </span>
                                        </div>
                                        <p className="text-sm text-gray-400 font-medium mt-1">
                                            Ordered on {new Date(order.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-4 sm:gap-6 lg:gap-12 w-full sm:w-auto flex-wrap">
                                    <div className="text-right">
                                        <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mb-1">Pharmacy</p>
                                        <p className="font-bold text-gray-800">{order.pharmacies?.name || 'Local Pharmacy'}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mb-1">Total Amount</p>
                                        <p className="text-xl font-black text-primary tracking-tighter">₦{Number(order.total_amount).toLocaleString()}</p>
                                    </div>
                                    <button className="p-4 bg-gray-50 text-gray-400 rounded-2xl hover:bg-primary hover:text-white transition-all shadow-sm">
                                        <ExternalLink size={20} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default CustomerOrders;
