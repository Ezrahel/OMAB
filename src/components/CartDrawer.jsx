import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatNaira, PLACEHOLDER_PRODUCT_IMAGE } from '../lib/format';
import Button from './ui/Button';
import { EmptyState } from './ui/Feedback';

const CartDrawer = () => {
    const { cart, removeFromCart, updateQuantity, isCartOpen, setIsCartOpen, cartTotal } = useCart();
    const navigate = useNavigate();
    const close = () => setIsCartOpen(false);

    useEffect(() => {
        if (!isCartOpen) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') setIsCartOpen(false); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [isCartOpen, setIsCartOpen]);

    if (!isCartOpen) return null;

    return (
        <div className="fixed inset-0 z-50">
            <div className="absolute inset-0 bg-ink/30" onClick={close} aria-hidden="true" />
            <aside role="dialog" aria-modal="true" aria-label="Your bag" className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-pop">
                <div className="flex h-14 items-center justify-between border-b border-line px-5">
                    <h2 className="text-base font-semibold">Your bag</h2>
                    <button type="button" onClick={close} className="rounded-md p-1.5 text-muted hover:bg-subtle hover:text-ink" aria-label="Close bag">
                        <X className="size-5" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto">
                    {cart.length === 0 ? (
                        <EmptyState icon={ShoppingBag} title="Your bag is empty" action={<Button variant="secondary" onClick={() => { close(); navigate('/customer/browse'); }}>Shop medicines</Button>}>
                            Items you add will appear here.
                        </EmptyState>
                    ) : (
                        <ul className="divide-y divide-line">
                            {cart.map((item) => (
                                <li key={item.cart_key} className="flex gap-4 px-5 py-4">
                                    <div className="size-16 shrink-0 overflow-hidden rounded-md border border-line bg-surface p-1.5">
                                        <img src={item.image || PLACEHOLDER_PRODUCT_IMAGE} alt="" className="size-full object-contain" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium">{item.name}</p>
                                                <p className="text-[13px] text-muted">{formatNaira(item.price)} each{item.type === 'pom' ? ' · Prescription needed' : ''}</p>
                                            </div>
                                            <button type="button" onClick={() => removeFromCart(item.cart_key)} className="rounded p-1 text-muted hover:bg-subtle hover:text-red-600" aria-label={`Remove ${item.name}`}>
                                                <Trash2 className="size-4" />
                                            </button>
                                        </div>
                                        {item.is_bulk_price ? (
                                            <p className="mt-1 text-[13px] text-emerald-700">Wholesale price applied</p>
                                        ) : item.bulk_min_quantity && item.bulk_price ? (
                                            <p className="mt-1 text-[13px] text-muted">Buy {item.bulk_min_quantity}+ for {formatNaira(item.bulk_price)} each</p>
                                        ) : null}
                                        <div className="mt-3 flex items-center justify-between">
                                            <div className="inline-flex items-center rounded-md border border-line">
                                                <button type="button" onClick={() => updateQuantity(item.cart_key, -1)} className="p-1.5 text-ink-soft hover:bg-subtle disabled:opacity-40" disabled={item.quantity <= 1} aria-label="Decrease quantity">
                                                    <Minus className="size-3.5" />
                                                </button>
                                                <span className="min-w-[2.25rem] text-center text-sm tabular" aria-live="polite">{item.quantity}</span>
                                                <button type="button" onClick={() => updateQuantity(item.cart_key, 1)} className="p-1.5 text-ink-soft hover:bg-subtle" aria-label="Increase quantity">
                                                    <Plus className="size-3.5" />
                                                </button>
                                            </div>
                                            <span className="text-sm font-medium tabular">{formatNaira(item.line_total)}</span>
                                        </div>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {cart.length > 0 && (
                    <div className="space-y-4 border-t border-line bg-surface px-5 py-5">
                        <div className="flex items-baseline justify-between">
                            <span className="text-sm text-muted">Subtotal</span>
                            <span className="text-lg font-semibold tabular">{formatNaira(cartTotal)}</span>
                        </div>
                        <Button size="lg" className="w-full" onClick={() => { close(); navigate('/checkout'); }}>Checkout</Button>
                        <p className="text-center text-[13px] text-muted">Delivery is added at checkout.</p>
                    </div>
                )}
            </aside>
        </div>
    );
};

export default CartDrawer;
