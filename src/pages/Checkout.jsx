import { useState, useEffect } from 'react';
import { useCart } from '../context/CartContext';
import { useNavigate } from 'react-router-dom';
import { CreditCard, Truck, CheckCircle, Lock } from 'lucide-react';

const Checkout = () => {
    const { cart, cartTotal, clearCart } = useCart();
    const navigate = useNavigate();
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [scriptLoaded, setScriptLoaded] = useState(false);

    useEffect(() => {
        const script = document.createElement('script');
        script.src = 'https://js.paystack.co/v1/inline.js';
        script.async = true;
        script.onload = () => setScriptLoaded(true);
        document.body.appendChild(script);

        return () => {
            document.body.removeChild(script);
        };
    }, []);

    const handlePayment = () => {
        if (!scriptLoaded) {
            alert('Payment system is initializing. Please try again in a moment.');
            return;
        }

        setLoading(true);

        const handler = window.PaystackPop.setup({
            key: 'pk_test_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', // Replace with your public key
            email: 'customer@email.com',
            amount: (cartTotal + 1500) * 100, // Amount in kobo
            currency: 'NGN',
            ref: '' + Math.floor((Math.random() * 1000000000) + 1),
            onClose: function () {
                setLoading(false);
                alert('Window closed.');
            },
            callback: function (response) {
                // In production, verify transaction on backend
                setLoading(false);
                setSuccess(true);
                clearCart();
            }
        });

        handler.openIframe();
    };

    if (success) {
        return (
            <div className="container mx-auto px-6 py-24 flex justify-center">
                <div className="glass-card p-12 text-center max-w-lg">
                    <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center text-green-600 mx-auto mb-6">
                        <CheckCircle size={40} />
                    </div>
                    <h2 className="text-3xl font-bold mb-4">Order Confirmed!</h2>
                    <p className="text-gray-600 mb-8">Thank you for your purchase. Your order #OMAB-{Math.floor(Math.random() * 10000)} has been received and is being processed.</p>
                    <button onClick={() => navigate('/customer')} className="btn btn-primary w-full">Go to Dashboard</button>
                </div>
            </div>
        );
    }

    if (cart.length === 0) {
        return (
            <div className="container mx-auto px-6 py-24 text-center">
                <h2 className="text-2xl font-bold mb-4">Your cart is empty</h2>
                <button onClick={() => navigate('/customer/browse')} className="text-primary font-bold">Start Shopping</button>
            </div>
        );
    }

    return (
        <div className="container mx-auto px-6 py-12">
            <h1 className="text-3xl font-bold mb-8">Checkout</h1>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
                {/* Order Summary */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="glass-panel p-6">
                        <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-primary text-white text-xs flex items-center justify-center">1</span>
                            Review Order
                        </h3>
                        <div className="space-y-4">
                            {cart.map(item => (
                                <div key={item.id} className="flex justify-between items-center border-b border-gray-100 pb-4">
                                    <div className="flex items-center gap-4">
                                        <img src={item.image} alt={item.name} className="w-16 h-16 rounded-lg object-cover bg-gray-100" />
                                        <div>
                                            <h4 className="font-bold">{item.name}</h4>
                                            <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                                        </div>
                                    </div>
                                    <span className="font-bold">₦{(item.price * item.quantity).toLocaleString()}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="glass-panel p-6 opacity-50 cursor-not-allowed">
                        <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-gray-300 text-white text-xs flex items-center justify-center">2</span>
                            Shipping Details
                        </h3>
                        <p className="text-gray-500 text-sm">123 User Street, Lagos, Nigeria (Default)</p>
                    </div>
                </div>

                {/* Secure Payment */}
                <div className="glass-card p-6 h-fit sticky top-24">
                    <h3 className="text-xl font-bold mb-6">Payment Summary</h3>
                    <div className="space-y-3 mb-6">
                        <div className="flex justify-between text-gray-600">
                            <span>Subtotal</span>
                            <span>₦{cartTotal.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-gray-600">
                            <span>Delivery</span>
                            <span>₦1,500</span>
                        </div>
                        <div className="border-t border-gray-200 pt-3 flex justify-between font-bold text-lg">
                            <span>Total</span>
                            <span>₦{(cartTotal + 1500).toLocaleString()}</span>
                        </div>
                    </div>

                    <button
                        onClick={handlePayment}
                        disabled={loading}
                        className="btn btn-primary w-full flex items-center justify-center gap-3 py-4"
                    >
                        {loading ? 'Processing...' : (
                            <>
                                <CreditCard size={20} /> Pay with Paystack
                            </>
                        )}
                    </button>
                    <p className="text-xs text-center text-gray-400 mt-4 flex items-center justify-center gap-1">
                        <Lock size={12} /> SSL Secure Payment
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Checkout;
