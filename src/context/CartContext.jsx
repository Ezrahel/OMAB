import { createContext, useState, useContext } from 'react';

const CartContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useCart = () => useContext(CartContext);

export const CartProvider = ({ children }) => {
    const [cart, setCart] = useState([]);
    const [isCartOpen, setIsCartOpen] = useState(false);

    const addToCart = (product) => {
        setCart(prev => {
            const existing = prev.find(item => item.id === product.id);
            if (existing) {
                return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + (product.bulk_min_quantity || 1) } : item);
            }
            const initialQty = product.is_bulk_available ? (product.bulk_min_quantity || 10) : 1;
            return [...prev, {
                ...product,
                quantity: initialQty,
                is_bulk: product.is_bulk_available || false,
                type: product.type || 'otc',
                price: product.is_bulk_available ? (product.bulk_price || product.price) : (product.price || 0)
            }];
        });
        setIsCartOpen(true);
    };

    const removeFromCart = (productId) => {
        setCart(prev => prev.filter(item => item.id !== productId));
    };

    const updateQuantity = (productId, delta) => {
        setCart(prev => prev.map(item => {
            if (item.id === productId) {
                const minQty = item.is_bulk ? (item.bulk_min_quantity || 10) : 1;
                return { ...item, quantity: Math.max(minQty, item.quantity + delta) };
            }
            return item;
        }));
    };

    const clearCart = () => setCart([]);

    const cartTotal = cart.reduce((total, item) => total + (item.price * item.quantity), 0);
    const cartCount = cart.reduce((count, item) => count + item.quantity, 0);

    return (
        <CartContext.Provider value={{
            cart, addToCart, removeFromCart, updateQuantity, clearCart,
            isCartOpen, setIsCartOpen, cartTotal, cartCount
        }}>
            {children}
        </CartContext.Provider>
    );
};
