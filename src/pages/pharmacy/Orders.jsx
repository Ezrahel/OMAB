import { useState, useEffect, useCallback } from 'react';
import { ShoppingBag, Clock, CheckCircle, XCircle, Loader2, Search, Filter, Eye, FileText, AlertCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { sendNotification } from '../../utils/notifications';

const PharmacyOrders = () => {
    const { profile } = useAuth();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');
    const [selectedOrder, setSelectedOrder] = useState(null);

    const fetchOrders = useCallback(async () => {
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('order_items')
                .select(`
                    *,
                    order:orders(*, customer:profiles(*)),
                    product:products(*)
                `)
                .eq('pharmacy_id', profile.id)
                .order('created_at', { ascending: false });

            if (error) throw error;

            // Group by order ID since order_items are per product
            const grouped = data.reduce((acc, item) => {
                if (!acc[item.order_id]) {
                    acc[item.order_id] = {
                        ...item.order,
                        items: [],
                        total_pharmacy_amount: 0
                    };
                }
                acc[item.order_id].items.push(item);
                acc[item.order_id].total_pharmacy_amount += (item.price * item.quantity);
                return acc;
            }, {});

            setOrders(Object.values(grouped));
        } catch (error) {
            console.error('Error fetching orders:', error);
        } finally {
            setLoading(false);
        }
    }, [profile]);

    useEffect(() => {
        if (profile?.id) {
            fetchOrders();
        }
    }, [profile, fetchOrders]);

    const updateOrderStatus = async (orderId, newStatus) => {
        try {
            const { error } = await supabase
                .from('orders')
                .update({ status: newStatus })
                .eq('id', orderId);

            if (error) throw error;

            // Notify customer
            await sendNotification({
                userId: selectedOrder.customer_id,
                title: 'Order Status Updated',
                message: `Your order #${orderId.slice(0, 8)} is now ${newStatus}.`,
                type: 'order',
                link: '/customer/orders'
            });

            await fetchOrders();
            setSelectedOrder(null);
        } catch (error) {
            console.error('Error updating order:', error);
            alert('Failed to update status');
        }
    };

    const filteredOrders = orders.filter(order =>
        filter === 'all' ? true : order.status === filter
    );

    if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={40} /></div>;

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Order Management</h2>
                    <p className="text-gray-500 text-sm">Track and process your incoming medicine orders</p>
                </div>
                <div className="flex gap-2 bg-white/50 p-1 rounded-2xl border border-gray-100 shadow-sm overflow-x-auto">
                    {['all', 'pending', 'processing', 'completed', 'cancelled'].map(s => (
                        <button
                            key={s}
                            onClick={() => setFilter(s)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${filter === s ? 'bg-primary text-white shadow-md' : 'text-gray-400 hover:bg-white hover:text-gray-600'}`}
                        >
                            {s.toUpperCase()}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                    {filteredOrders.length === 0 ? (
                        <div className="glass-card p-12 text-center text-gray-400 italic">
                            No {filter !== 'all' ? filter : ''} orders found.
                        </div>
                    ) : (
                        filteredOrders.map(order => (
                            <div
                                key={order.id}
                                onClick={() => setSelectedOrder(order)}
                                className={`glass-card p-6 cursor-pointer transition-all hover:translate-x-1 group border-l-4 ${order.status === 'completed' ? 'border-l-green-500' :
                                        order.status === 'pending' ? 'border-l-amber-500' :
                                            order.status === 'cancelled' ? 'border-l-red-500' : 'border-l-primary'
                                    } ${selectedOrder?.id === order.id ? 'ring-2 ring-primary shadow-xl' : ''}`}
                            >
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-xs font-black text-gray-400 tracking-widest">ORDER #{order.id.slice(0, 8)}</span>
                                            {order.items.some(i => i.product.type === 'pom') && (
                                                <span className="bg-red-50 text-red-600 text-[10px] font-black px-2 py-0.5 rounded flex items-center gap-1 border border-red-100">
                                                    <AlertCircle size={10} strokeWidth={3} /> POM ITEMS
                                                </span>
                                            )}
                                        </div>
                                        <h3 className="font-bold text-gray-900">{order.customer?.full_name || 'Anonymous Customer'}</h3>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs text-gray-400 font-medium mb-1">{new Date(order.created_at).toLocaleDateString()}</p>
                                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${order.status === 'completed' ? 'bg-green-50 text-green-600' :
                                                order.status === 'pending' ? 'bg-amber-50 text-amber-600' :
                                                    'bg-blue-50 text-primary'
                                            }`}>
                                            {order.status}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                                    <div className="flex -space-x-2">
                                        {order.items.map((item, idx) => (
                                            <div key={idx} className="w-8 h-8 rounded-full border-2 border-white bg-gray-100 flex items-center justify-center text-[10px] font-bold text-primary">
                                                {item.product.name[0]}
                                            </div>
                                        ))}
                                    </div>
                                    <span className="font-black text-gray-900">₦{order.total_pharmacy_amount.toLocaleString()}</span>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                <div className="lg:col-span-1">
                    {selectedOrder ? (
                        <div className="glass-card p-8 sticky top-6 animate-in fade-in slide-in-from-right-4 duration-300">
                            <h3 className="text-xl font-bold text-gray-900 mb-6">Order Details</h3>

                            <div className="space-y-6">
                                <section>
                                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Customer Info</h4>
                                    <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                                        <p className="font-bold text-gray-900">{selectedOrder.customer.full_name}</p>
                                        <p className="text-sm text-gray-500">{selectedOrder.customer.username ? `@${selectedOrder.customer.username}` : ''}</p>
                                        <p className="text-xs text-gray-400 mt-2">{selectedOrder.shipping_address || 'Standard Delivery'}</p>
                                    </div>
                                </section>

                                <section>
                                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Items</h4>
                                    <div className="space-y-3">
                                        {selectedOrder.items.map((item, idx) => (
                                            <div key={idx} className="flex justify-between text-sm">
                                                <div>
                                                    <p className="font-bold text-gray-800">{item.product.name}</p>
                                                    <p className="text-[10px] text-gray-400">Qty: {item.quantity} × ₦{item.price.toLocaleString()}</p>
                                                    {item.product.type === 'pom' && (
                                                        <span className="text-[10px] text-red-500 font-bold flex items-center gap-1 mt-1">
                                                            <FileText size={10} /> POM Verification Needed
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="font-black text-gray-700">₦{(item.price * item.quantity).toLocaleString()}</span>
                                            </div>
                                        ))}
                                    </div>
                                </section>

                                {selectedOrder.items.some(i => i.product.type === 'pom') && (
                                    <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl flex gap-3 text-amber-800">
                                        <AlertCircle className="flex-shrink-0" size={18} />
                                        <div className="text-[10px] font-bold leading-relaxed">
                                            Warning: This order contains POM items. Ensure the customer has uploaded a valid prescription before completing the order.
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-3 pt-6 border-t border-gray-100">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest text-center mb-2">Change Status</p>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            onClick={() => updateOrderStatus(selectedOrder.id, 'processing')}
                                            className="py-3 bg-blue-50 text-primary text-xs font-black rounded-xl hover:bg-primary hover:text-white transition-all"
                                        >START PROCESSING</button>
                                        <button
                                            onClick={() => updateOrderStatus(selectedOrder.id, 'completed')}
                                            className="py-3 bg-green-500 text-white text-xs font-black rounded-xl shadow-lg shadow-green-200 hover:-translate-y-1 transition-all"
                                        >MARK COMPLETED</button>
                                        <button
                                            onClick={() => updateOrderStatus(selectedOrder.id, 'cancelled')}
                                            className="py-3 bg-gray-50 text-gray-400 text-xs font-black rounded-xl hover:bg-red-50 hover:text-red-500 transition-all col-span-2"
                                        >CANCEL ORDER</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="glass-card p-12 text-center text-gray-400 flex flex-col items-center justify-center gap-4 h-[400px]">
                            <ShoppingBag size={48} className="opacity-20" />
                            <p className="text-sm font-medium">Select an order from the list to view details and process it.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PharmacyOrders;
