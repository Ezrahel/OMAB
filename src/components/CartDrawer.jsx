import { X, ShoppingBag, Plus, Minus, Trash2, ArrowRight, ShieldCheck } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useNavigate } from 'react-router-dom';

const CartDrawer = () => {
    const { cart, removeFromCart, updateQuantity, isCartOpen, setIsCartOpen, cartTotal } = useCart();
    const navigate = useNavigate();

    if (!isCartOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] overflow-hidden">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity animate-in fade-in duration-300" 
                onClick={() => setIsCartOpen(false)} 
            />

            <div className="absolute inset-y-0 right-0 max-w-full flex">
                <div className="w-screen max-w-md transform transition-all animate-in slide-in-from-right duration-500 ease-out">
                    <div className="h-full flex flex-col bg-white shadow-2xl">
                        {/* Header */}
                        <div className="flex items-center justify-between px-6 py-6 border-b border-gray-50">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-blue-50 text-primary rounded-xl flex items-center justify-center shadow-inner">
                                    <ShoppingBag size={20} />
                                </div>
                                <h2 className="text-xl font-black text-gray-900 tracking-tight">Your Bag</h2>
                            </div>
                            <button 
                                onClick={() => setIsCartOpen(false)}
                                className="p-2 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-900 transition-all"
                            >
                                <X size={24} />
                            </button>
                        </div>

                        {/* Cart Items List */}
                        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6 custom-scrollbar">
                            {cart.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-60">
                                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center text-gray-200">
                                        <ShoppingBag size={40} />
                                    </div>
                                    <p className="font-bold text-gray-400 uppercase tracking-widest text-[10px]">Your bag is empty</p>
                                </div>
                            ) : (
                                cart.map((item) => (
                                    <div key={item.cart_key} className="flex gap-4 group">
                                        <div className="w-20 h-20 bg-gray-50 rounded-2xl overflow-hidden border border-gray-100 p-2 flex-shrink-0">
                                            <img src={item.image || '/placeholder-med.jpg'} alt={item.name} className="w-full h-full object-contain" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex justify-between items-start">
                                                <h4 className="font-bold text-gray-800 text-sm line-clamp-1">{item.name}</h4>
                                                <button 
                                                    onClick={() => removeFromCart(item.cart_key)}
                                                    className="text-gray-300 hover:text-red-500 transition-colors"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                            <p className="text-[10px] text-primary font-black uppercase tracking-widest mt-1">{item.category}</p>
                                            
                                            <div className="flex items-center justify-between mt-3">
                                                <div className="flex items-center gap-3 bg-gray-50 p-1 rounded-xl border border-gray-100/50">
                                                    <button 
                                                        onClick={() => updateQuantity(item.cart_key, -1)}
                                                        className="w-7 h-7 flex items-center justify-center bg-white rounded-lg text-gray-600 hover:bg-primary hover:text-white transition-all shadow-sm"
                                                    >
                                                        <Minus size={14} />
                                                    </button>
                                                    <span className="text-sm font-black w-4 text-center">{item.quantity}</span>
                                                    <button 
                                                        onClick={() => updateQuantity(item.cart_key, 1)}
                                                        className="w-7 h-7 flex items-center justify-center bg-white rounded-lg text-gray-600 hover:bg-primary hover:text-white transition-all shadow-sm"
                                                    >
                                                        <Plus size={14} />
                                                    </button>
                                                </div>
                                                <span className="font-black text-gray-900">₦{(item.price * item.quantity).toLocaleString()}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        {/* Footer / Summary */}
                        <div className="px-6 py-8 bg-gray-50/50 border-t border-gray-100 space-y-6">
                            <div className="space-y-3">
                                <div className="flex justify-between text-sm">
                                    <span className="text-gray-500 font-medium">Subtotal</span>
                                    <span className="font-black text-gray-900 text-lg">₦{cartTotal.toLocaleString()}</span>
                                </div>
                                <div className="flex items-center gap-2 p-3 bg-green-50 rounded-xl border border-green-100">
                                    <ShieldCheck size={14} className="text-green-600" />
                                    <span className="text-[10px] font-bold text-green-700 uppercase tracking-widest">Safe & Secure Checkout</span>
                                </div>
                            </div>

                            <button
                                onClick={() => {
                                    setIsCartOpen(false);
                                    navigate('/checkout');
                                }}
                                disabled={cart.length === 0}
                                className="w-full btn btn-primary py-4 text-lg flex items-center justify-center gap-3 shadow-xl shadow-blue-500/20 disabled:opacity-50 disabled:grayscale transition-all hover:scale-[1.02]"
                            >
                                Proceed to Checkout
                                <ArrowRight size={20} />
                            </button>
                            <p className="text-center text-[10px] text-gray-400 font-bold uppercase tracking-widest">Taxes & shipping calculated at checkout</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CartDrawer;
