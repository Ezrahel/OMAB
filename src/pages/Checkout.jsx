import { useState, useEffect } from 'react';
import { useCart } from '../context/CartContext';
import { useNavigate } from 'react-router-dom';
import { CreditCard, Truck, CheckCircle, Lock, Loader2, AlertCircle, FileText } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

const Checkout = () => {
    const { cart, cartTotal, clearCart } = useCart();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [orderRef, setOrderRef] = useState('');
    const [scriptLoaded, setScriptLoaded] = useState(false);

    useEffect(() => {
        const script = document.createElement('script');
        script.src = 'https://js.paystack.co/v1/inline.js';
        script.async = true;
        script.onload = () => setScriptLoaded(true);
        document.body.appendChild(script);

        return () => {
            if (document.body.contains(script)) {
                document.body.removeChild(script);
            }
        };
    }, []);

    const handleCheckout = async () => {
        if (!user) {
            navigate('/login');
            return;
        }

        if (!scriptLoaded) {
            alert('Payment system initializing...');
            return;
        }

        const hasPomItems = cart.some(item => item.type === 'pom');
        if (hasPomItems) {
            // Check if user has uploaded any prescriptions
            try {
                const prescriptions = await api.prescriptions.getByUser(user.id);
                if (prescriptions.length === 0) {
                    alert('Your cart contains Prescription Only Medicines (POM). Please upload a valid prescription in the Prescriptions section before proceeding to checkout.');
                    navigate('/customer/prescriptions');
                    return;
                }
            } catch (error) {
                console.error('Prescription verification failed:', error);
            }
        }

        setLoading(true);

        const handler = window.PaystackPop.setup({
            key: import.meta.env.VITE_PAYSTACK_PUBLIC_KEY,
            email: user.email,
            amount: (cartTotal + 1500) * 100,
            currency: 'NGN',
            ref: 'OMAB-' + Math.floor((Math.random() * 1000000000) + 1),
            callback: async () => {
                try {
                    // Create order in Supabase
                    const orderData = {
                        customer_id: user.id,
                        pharmacy_id: cart[0].pharmacy_id, // Simplified: using first item's pharmacy
                        total_amount: cartTotal + 1500,
                        shipping_address: '123 Customer Ave, Lagos', // Dynamic later
                        status: 'pending',
                        payment_status: 'paid'
                    };

                    const orderItems = cart.map(item => ({
                        product_id: item.product_id || item.id,
                        quantity: item.quantity,
                        unit_price: item.price
                    }));

                    const order = await api.orders.create(orderData, orderItems);
                    setOrderRef(order.id.slice(0, 8).toUpperCase());
                    setSuccess(true);
                    clearCart();
                } catch (error) {
                    console.error('Order creation failed:', error);
                    alert('Payment successful but order creation failed. Please contact support.');
                } finally {
                    setLoading(false);
                }
            },
            onClose: () => {
                setLoading(false);
            }
        });

        handler.openIframe();
    };

    if (success) {
        return (
            <div className="container mx-auto px-6 py-24 flex justify-center">
                <div className="glass-card p-12 text-center max-w-lg border-green-100 bg-green-50/20">
                    <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center text-green-600 mx-auto mb-8 shadow-inner shadow-green-200">
                        <CheckCircle size={48} />
                    </div>
                    <h2 className="text-4xl font-black text-gray-900 mb-4">Great Success!</h2>
                    <p className="text-gray-600 mb-8 font-medium">Your order <span className="text-primary font-bold">#{orderRef}</span> has been confirmed. You can track your medication status in your dashboard.</p>
                    <button onClick={() => navigate('/customer')} className="btn btn-primary w-full py-4 text-lg shadow-xl shadow-blue-500/30">Return to Dashboard</button>
                </div>
            </div>
        );
    }

    if (cart.length === 0) {
        return (
            <div className="container mx-auto px-6 py-24 text-center">
                <div className="inline-block p-6 bg-gray-50 rounded-3xl mb-6">
                    <Truck className="text-gray-300" size={60} />
                </div>
                <h2 className="text-3xl font-bold mb-4 text-gray-800">Your cart is empty</h2>
                <p className="text-gray-500 mb-8">Looks like you haven't added any medicines yet.</p>
                <button onClick={() => navigate('/customer/browse')} className="btn btn-primary px-8">Browse Pharmacy</button>
            </div>
        );
    }

    return (
        <div className="container mx-auto px-6 py-12 max-w-6xl">
            <h1 className="text-4xl font-black text-gray-900 mb-10">Checkout</h1>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                <div className="lg:col-span-2 space-y-8">
                    <div className="glass-card p-8">
                        <h3 className="text-xl font-bold mb-6 flex items-center gap-3">
                            <span className="w-8 h-8 rounded-2xl bg-primary text-white text-sm font-black flex items-center justify-center shadow-lg shadow-blue-500/20">1</span>
                            Review Selections
                        </h3>
                        <div className="space-y-6">
                            {cart.map(item => (
                                <div key={item.id} className="flex justify-between items-center group">
                                    <div className="flex items-center gap-5">
                                        <div className="w-20 h-20 rounded-2xl bg-gray-50 flex items-center justify-center p-2 border border-gray-100 group-hover:scale-105 transition-transform">
                                            <img src={item.image || '/placeholder-med.jpg'} alt={item.name} className="w-full h-full object-contain" />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-gray-800">{item.name}</h4>
                                            <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mt-1">Qty: {item.quantity}</p>
                                        </div>
                                    </div>
                                    <span className="font-black text-gray-900 tracking-tight">₦{(item.price * item.quantity).toLocaleString()}</span>
                                </div>
                            ))}
                        </div>
                        {cart.some(item => item.type === 'pom') && (
                            <div className="mt-8 p-4 bg-red-50 border border-red-100 rounded-2xl flex gap-3 text-red-600">
                                <AlertCircle className="flex-shrink-0" size={20} />
                                <div className="text-xs font-bold leading-relaxed">
                                    Notice: This order contains Prescription Only Medicines (POM). Our pharmacists will verify your uploaded prescription before dispensing. Orders without valid prescriptions will be cancelled and refunded.
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="glass-card p-8 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-4">
                            <Truck className="text-blue-50/50 group-hover:text-blue-50 transition-colors" size={100} />
                        </div>
                        <h3 className="text-xl font-bold mb-6 flex items-center gap-3">
                            <span className="w-8 h-8 rounded-2xl bg-primary text-white text-sm font-black flex items-center justify-center shadow-lg shadow-blue-500/20">2</span>
                            Delivery Address
                        </h3>
                        <div className="p-4 bg-blue-50/50 border border-blue-100/50 rounded-2xl">
                            <p className="text-gray-700 font-bold">Default Address</p>
                            <p className="text-sm text-gray-500 mt-1">123 User Street, Victoria Island, Lagos, Nigeria</p>
                        </div>
                        <button className="text-primary text-xs font-bold uppercase tracking-wider mt-4 ml-1 hover:underline">Change Address</button>
                    </div>
                </div>

                <div className="lg:col-span-1">
                    <div className="glass-card p-8 sticky top-24 bg-white/40 border-white/60">
                        <h3 className="text-xl font-bold mb-8">Summary</h3>
                        <div className="space-y-4 mb-8">
                            <div className="flex justify-between text-gray-500 font-medium">
                                <span>Subtotal</span>
                                <span className="text-gray-900">₦{cartTotal.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between text-gray-600 font-medium">
                                <span>Delivery Fee</span>
                                <span className="text-gray-900 font-bold">₦1,500</span>
                            </div>
                            <div className="h-px bg-gradient-to-r from-transparent via-gray-200 to-transparent my-6"></div>
                            <div className="flex justify-between items-end">
                                <span className="text-gray-400 text-sm font-bold uppercase">Total Payable</span>
                                <span className="text-3xl font-black text-primary tracking-tighter">₦{(cartTotal + 1500).toLocaleString()}</span>
                            </div>
                        </div>

                        <button
                            onClick={handleCheckout}
                            disabled={loading}
                            className="w-full bg-primary text-white rounded-2xl py-5 font-black text-lg flex items-center justify-center gap-3 hover:shadow-2xl hover:shadow-blue-500/40 transition-all hover:-translate-y-1 disabled:opacity-50"
                        >
                            {loading ? <Loader2 className="animate-spin" /> : (
                                <>
                                    <CreditCard size={22} /> Secure Payment
                                </>
                            )}
                        </button>

                        <div className="mt-6 flex flex-col items-center gap-2">
                            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest flex items-center gap-1.5">
                                <Lock size={12} className="text-green-500" /> AES-256 Encrypted
                            </p>
                            <div className="flex gap-2">
                                <div className="h-4 w-8 bg-gray-100 rounded"></div>
                                <div className="h-4 w-8 bg-gray-100 rounded"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Checkout;
