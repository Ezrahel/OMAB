import { createContext, useState, useContext } from 'react';

const CartContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useCart = () => useContext(CartContext);

export const CartProvider = ({ children }) => {
    const [cart, setCart] = useState([]);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [cartPharmacyId, setCartPharmacyId] = useState(null);

    const addToCart = (product) => {
        if (!product?.inventory_id || !product?.product_id || !product?.pharmacy_id) {
            return { added: false, reason: 'invalid_product' };
        }

        if (cartPharmacyId && cartPharmacyId !== product.pharmacy_id) {
            return { added: false, reason: 'mixed_pharmacy' };
        }

        const requestedQuantity = Math.max(1, Number.parseInt(product.quantity, 10) || 1);
        const minQty = product.is_bulk_available ? (product.bulk_min_quantity || 10) : 1;
        const initialQty = Math.max(minQty, requestedQuantity);
        const cartKey = product.inventory_id;

        setCart(prev => {
            const existing = prev.find(item => item.cart_key === cartKey);
            if (existing) {
                return prev.map(item => item.cart_key === cartKey ? { ...item, quantity: item.quantity + initialQty } : item);
            }
            return [...prev, {
                ...product,
                cart_key: cartKey,
                quantity: initialQty,
                is_bulk: product.is_bulk_available || false,
                type: product.type || 'otc',
                price: product.is_bulk_available ? (product.bulk_price || product.price) : (product.price || 0)
            }];
        });
        if (!cartPharmacyId) {
            setCartPharmacyId(product.pharmacy_id);
        }
        setIsCartOpen(true);
        return { added: true };
    };

    const removeFromCart = (cartKey) => {
        setCart(prev => {
            const next = prev.filter(item => item.cart_key !== cartKey);
            if (next.length === 0) {
                setCartPharmacyId(null);
            }
            return next;
        });
    };

    const updateQuantity = (cartKey, delta) => {
        setCart(prev => prev.map(item => {
            if (item.cart_key === cartKey) {
                const minQty = item.is_bulk ? (item.bulk_min_quantity || 10) : 1;
                const nextQuantity = Math.max(minQty, item.quantity + delta);
                const maxQty = Number.isInteger(item.stock_level) ? item.stock_level : nextQuantity;
                return { ...item, quantity: Math.min(maxQty, nextQuantity) };
            }
            return item;
        }));
    };

    const clearCart = () => {
        setCart([]);
        setCartPharmacyId(null);
    };

    const cartTotal = cart.reduce((total, item) => total + (item.price * item.quantity), 0);
    const cartCount = cart.reduce((count, item) => count + item.quantity, 0);

    return (
        <CartContext.Provider value={{
            cart, addToCart, removeFromCart, updateQuantity, clearCart,
            isCartOpen, setIsCartOpen, cartTotal, cartCount, cartPharmacyId
        }}>
            {children}
        </CartContext.Provider>
    );
};
