import { useState, useMemo } from 'react';
import { useCart } from '../context/CartContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { CreditCard, Truck, CheckCircle, Lock, Loader2, AlertCircle, ArrowRight, ArrowLeft, MapPin, ShoppingBag } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { usePaystack } from '../hooks/usePaystack';
import { sendNotification } from '../utils/notifications';
import { sendEmail, emailTemplates } from '../utils/emails';
import { supabase } from '../lib/supabase';

/**
 * Senior-Level Checkout Wizard
 * Supports both standard Cart and "Buy Now" Instant flow
 */
const Checkout = () => {
    const { cart: contextCart, cartTotal: contextTotal, clearCart } = useCart();
    const { user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    
    // Determine flow mode: Standard Cart vs Instant Buy
    const isInstantBuy = location.state?.instantBuy || false;
    const instantProduct = location.state?.product || null;

    // Computed items and totals based on flow
    const activeItems = isInstantBuy && instantProduct ? [instantProduct] : contextCart;
    const activeSubtotal = isInstantBuy && instantProduct 
        ? instantProduct.price * instantProduct.quantity 
        : contextTotal;

    const deliveryFee = 1500;
    const finalTotal = activeSubtotal + deliveryFee;
    
    const hasPomItems = useMemo(() => activeItems.some(item => item.type === 'pom'), [activeItems]);

    // Custom hook encapsulating Paystack logic & transaction logging
    const { initializePayment, isProcessing: paymentLoading } = usePaystack(import.meta.env.VITE_PAYSTACK_PUBLIC_KEY);

    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [orderRef, setOrderRef] = useState('');
    const [currentStep, setCurrentStep] = useState(1); 
    const [address, setAddress] = useState('123 Victoria Island, Lagos');

    const handleNextStep = async () => {
        if (!user) {
            navigate('/login');
            return;
        }

        if (currentStep === 1) {
            // Business Logic: Strict POM check before allowing shipping data collection
            if (hasPomItems) {
                setLoading(true);
                try {
                    const prescriptions = await api.prescriptions.getByUser(user.id);
                    const verifiedRx = prescriptions.filter(rx => rx.status === 'verified');
                    if (verifiedRx.length === 0) {
                        alert('This order contains Prescription Only Medicines (POM). A verified doctor prescription is required to proceed.');
                        navigate('/customer/prescriptions');
                        return;
                    }
                } catch (err) {
                    console.error('POM Verification Error:', err);
                } finally {
                    setLoading(false);
                }
            }
            setCurrentStep(2);
        } else if (currentStep === 2) {
            setCurrentStep(3);
        }
    };

    const handlePayment = async () => {
        try {
            await initializePayment({
                email: user.email,
                amount: Math.round(finalTotal * 100), // Amount in kobo
                metadata: {
                    cart_items: activeItems.length,
                    user_id: user.id,
                    custom_fields: [
                        { display_name: "Cart Total", variable_name: "subtotal", value: activeSubtotal },
                        { display_name: "Shipping", variable_name: "shipping", value: deliveryFee },
                        { display_name: "Purchase Type", variable_name: "type", value: isInstantBuy ? "Instant Buy" : "Regular Cart" }
                    ]
                },
                onSuccess: async (response) => {
                    // Critical: Transaction was successful, now link it to a new Order
                    await finalizeOrder(response.reference);
                },
                onClose: () => {
                    setLoading(false);
                }
            });
        } catch (error) {
            alert(`Payment Gateway Error: ${error.message}`);
        }
    };

    const finalizeOrder = async (ref) => {
        setLoading(true);
        try {
            // Idempotency check: Does this transaction already have an order?
            const { data: existingOrder } = await supabase
                .from('orders')
                .select('id')
                .eq('payment_ref', ref)
                .maybeSingle();

            if (existingOrder) {
                console.log('Order already exists for this reference, skipping creation.');
                setOrderRef(existingOrder.id.slice(0, 8).toUpperCase());
                setSuccess(true);
                if (!isInstantBuy) clearCart();
                return;
            }

            // Atomically create order and items
            const orderData = {
                customer_id: user.id,
                pharmacy_id: activeItems[0].pharmacy_id,
                total_amount: finalTotal,
                shipping_address: address,
                status: 'pending',
                payment_status: 'paid',
                payment_ref: ref
            };

            const orderItems = activeItems.map(item => ({
                product_id: item.product_id || item.id,
                quantity: item.quantity,
                unit_price: item.price
            }));

            console.log('Finalizing Order:', orderData);
            const order = await api.orders.create(orderData, orderItems);
            console.log('Order Created Successfully:', order.id);
            
            // Link transaction to order for complete audit trail
            await supabase
                .from('payment_transactions')
                .update({ order_id: order.id })
                .eq('reference', ref);

            // Post-success asynchronous actions
            await sendNotification({
                userId: orderData.pharmacy_id,
                title: 'New Order Received',
                message: `Order #${order.id.slice(0, 8)} has been placed and paid for.`,
                type: 'order',
                link: '/pharmacy/orders'
            });

            // Send confirmation email to customer
            const orderShortId = order.id.slice(0, 8).toUpperCase();
            const { subject, html } = emailTemplates.orderConfirmation(orderShortId, finalTotal);
            await sendEmail({ to: user.email, subject, html });

            setOrderRef(order.id.slice(0, 8).toUpperCase());
            setSuccess(true);
            if (!isInstantBuy) clearCart();
        } catch (error) {
            console.error('Consistency Error:', error);
            // In a real system, we'd trigger a reconciliation job here
            alert('Payment successful but order creation failed. Please provide your reference: ' + ref);
        } finally {
            setLoading(false);
        }
    };

    if (success) {
        return (
            <div className="container mx-auto px-6 py-24 flex justify-center">
                <div className="glass-card p-12 text-center max-w-lg border-green-100 bg-green-50/20">
                    <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center text-green-600 mx-auto mb-8 shadow-inner shadow-green-200">
                        <CheckCircle size={48} />
                    </div>
                    <h2 className="text-4xl font-black text-gray-900 mb-4">Great Success!</h2>
                    <p className="text-gray-600 mb-8 font-medium">Your order <span className="text-primary font-bold">#{orderRef}</span> is confirmed. Tracking is now available in your dashboard.</p>
                    <button onClick={() => navigate('/customer')} className="btn btn-primary w-full py-4 text-lg shadow-xl shadow-blue-500/30">Go to Dashboard</button>
                </div>
            </div>
        );
    }

    if (activeItems.length === 0) return (
        <div className="container mx-auto px-6 py-24 text-center">
            <div className="inline-block p-6 bg-gray-50 rounded-3xl mb-6">
                <Truck className="text-gray-300" size={60} />
            </div>
            <h2 className="text-3xl font-bold mb-4 text-gray-800">Your bag is empty</h2>
            <p className="text-gray-500 mb-8">Add something to your cart or use "Buy Now" on any product.</p>
            <button onClick={() => navigate('/customer/browse')} className="btn btn-primary px-8">Browse Products</button>
        </div>
    );

    return (
        <div className="container mx-auto px-4 sm:px-6 py-12 max-w-6xl animate-in fade-in duration-500">
            {/* Mobile Summary Badge (Quick view) */}
            <div className="lg:hidden flex items-center justify-between p-4 bg-primary text-white rounded-2xl mb-6 shadow-xl shadow-blue-500/20">
                <div className="flex flex-col">
                    <span className="text-[10px] font-black uppercase tracking-widest opacity-80">Total Due</span>
                    <span className="text-xl font-black">₦{finalTotal.toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-2 px-3 py-1 bg-white/20 rounded-lg text-[10px] font-bold">
                    <ShoppingBag size={14} /> {activeItems.length} Items
                </div>
            </div>

            <div className="flex flex-col lg:flex-row gap-10">
                <div className="lg:w-2/3 order-2 lg:order-1 space-y-8">
                    {/* Stepper Component */}
                    <div className="flex items-center gap-3 sm:gap-4 mb-8 overflow-x-auto pb-4 no-scrollbar">
                        {[1, 2, 3].map(step => (
                            <div key={step} className="flex-shrink-0 flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-sm transition-all ${
                                    currentStep === step ? 'bg-primary text-white shadow-lg shadow-blue-500/30 ring-4 ring-blue-50' : 
                                    currentStep > step ? 'bg-green-500 text-white' : 'bg-gray-100 text-gray-400 font-black'
                                }`}>
                                    {currentStep > step ? <CheckCircle size={18} /> : step}
                                </div>
                                <span className={`text-xs font-bold uppercase tracking-wider hidden sm:block ${currentStep === step ? 'text-gray-900' : 'text-gray-400'}`}>
                                    {step === 1 ? 'Review' : step === 2 ? 'Shipping' : 'Payment'}
                                </span>
                                {step < 3 && <div className="w-8 sm:w-12 h-1 bg-gray-100 rounded-full" />}
                            </div>
                        ))}
                    </div>

                    {currentStep === 1 && (
                        <div className="glass-card p-8 space-y-6 relative overflow-hidden">
                            {isInstantBuy && (
                                <div className="absolute top-0 right-0 bg-orange-500 text-white px-6 py-1 text-[10px] font-black uppercase tracking-[0.2em] transform rotate-45 translate-x-[2.5rem] translate-y-[0.8rem] shadow-lg">
                                    Instant Buy
                                </div>
                            )}
                            <h2 className="text-2xl font-black text-gray-900">Review Selection</h2>
                            <div className="space-y-4">
                                {activeItems.map(item => (
                                    <div key={item.id} className="flex justify-between items-center py-4 border-b border-gray-50 last:border-0">
                                        <div className="flex items-center gap-4">
                                            <div className="w-16 h-16 bg-gray-50 rounded-xl p-2 border border-gray-100">
                                                <img src={item.image || '/placeholder-med.jpg'} alt={item.name} className="w-full h-full object-contain" />
                                            </div>
                                            <div>
                                                <h4 className="font-bold text-gray-800">{item.name}</h4>
                                                <p className="text-xs text-gray-400">Qty: {item.quantity}</p>
                                            </div>
                                        </div>
                                        <span className="font-black text-sm">₦{(item.price * item.quantity).toLocaleString()}</span>
                                    </div>
                                ))}
                            </div>
                            {hasPomItems && (
                                <div className="p-4 bg-red-50/50 border border-red-100 rounded-2xl flex gap-3 text-red-600">
                                    <AlertCircle className="flex-shrink-0" size={18} />
                                    <span className="text-[10px] font-black uppercase tracking-widest leading-relaxed">POM Item Verification Required</span>
                                </div>
                            )}
                        </div>
                    )}

                    {currentStep === 2 && (
                        <div className="glass-card p-8 space-y-6">
                            <div className="flex items-center gap-3 mb-2">
                                <MapPin className="text-primary" size={24} />
                                <h2 className="text-2xl font-black text-gray-900">Shipping</h2>
                            </div>
                            <div className="space-y-4">
                                <textarea 
                                    value={address}
                                    onChange={(e) => setAddress(e.target.value)}
                                    className="w-full bg-gray-50 border-none rounded-2xl p-6 text-sm font-medium focus:ring-4 ring-primary/10 transition-all outline-none h-32"
                                    placeholder="Enter your detailed delivery address..."
                                />
                                <div className="p-4 bg-blue-50/50 border border-blue-100 rounded-2xl text-[10px] font-bold text-primary flex items-center gap-2 uppercase tracking-widest">
                                    <Truck size={14} /> Est. Delivery: 24 Hours
                                </div>
                            </div>
                        </div>
                    )}

                    {currentStep === 3 && (
                        <div className="glass-card p-12 text-center space-y-6">
                            <div className="w-20 h-20 bg-blue-50 text-primary rounded-[2rem] flex items-center justify-center mx-auto shadow-inner mb-2">
                                <CreditCard size={32} />
                            </div>
                            <h2 className="text-2xl font-black">Final Step</h2>
                            <p className="text-gray-500 text-sm max-w-xs mx-auto">Paystack handles your payment securely. Click below to pay <span className="text-primary font-bold">₦{finalTotal.toLocaleString()}</span></p>
                            <img src="https://checkout.paystack.com/assets/img/paystack-badge-light.png" alt="Paystack" className="h-5 mx-auto opacity-50" />
                        </div>
                    )}

                    <div className="flex justify-between items-center gap-4">
                        {currentStep > 1 ? (
                            <button onClick={() => setCurrentStep(currentStep - 1)} className="flex items-center gap-2 text-gray-400 font-bold hover:text-gray-700 transition-all">
                                <ArrowLeft size={20} /> Back
                            </button>
                        ) : <div />}

                        {currentStep < 3 ? (
                            <button 
                                onClick={handleNextStep}
                                disabled={loading}
                                className="btn btn-primary px-10 gap-2 h-14 text-lg shadow-xl shadow-blue-500/20"
                            >
                                {loading ? <Loader2 className="animate-spin" /> : <>Continue <ArrowRight size={20} /></>}
                            </button>
                        ) : (
                            <button 
                                onClick={handlePayment}
                                disabled={paymentLoading || loading}
                                className="btn btn-primary px-12 gap-2 h-14 text-lg shadow-xl shadow-blue-500/20 bg-blue-600 hover:bg-blue-700"
                            >
                                {paymentLoading ? <Loader2 className="animate-spin" /> : <>Complete Payment</>}
                            </button>
                        )}
                    </div>
                </div>

                {/* Sticky Summary Sidebar */}
                <div className="lg:w-1/3">
                    <div className="glass-card p-8 sticky top-24 bg-white/40">
                        <h3 className="font-bold text-gray-800 mb-6">Summary</h3>
                        <div className="space-y-4 mb-6">
                            <div className="flex justify-between text-sm text-gray-500 font-medium">
                                <span>Subtotal</span>
                                <span>₦{activeSubtotal.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between text-sm text-gray-500 font-medium">
                                <span>Shipping</span>
                                <span>₦{deliveryFee.toLocaleString()}</span>
                            </div>
                            <div className="pt-4 border-t border-gray-100 flex justify-between items-end">
                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Total to Pay</span>
                                <span className="text-3xl font-black text-primary tracking-tighter">₦{finalTotal.toLocaleString()}</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-xl">
                            <Lock size={14} className="text-green-500" />
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Encrypted Checkout</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Checkout;
