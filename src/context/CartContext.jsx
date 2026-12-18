import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { resolveUnitPrice } from '../../shared/pricing';

const CartContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useCart = () => useContext(CartContext);

/**
 * Attaches the current unit price and line total to a cart line.
 * Uses the same pricing rule as the server, so the bag total matches the Paystack charge.
 */
// eslint-disable-next-line react-refresh/only-export-components
export const priceLine = (line) => {
    const { unitPrice, isBulk } = resolveUnitPrice(
        { price: line.retail_price, bulk_price: line.bulk_price, bulk_min_quantity: line.bulk_min_quantity },
        line.quantity
    );
    return { ...line, price: unitPrice, is_bulk_price: isBulk, line_total: unitPrice * line.quantity };
};

const clampQuantity = (quantity, stockLevel) => {
    const max = Number.isInteger(stockLevel) && stockLevel > 0 ? stockLevel : Infinity;
    return Math.min(max, Math.max(1, quantity));
};

/**
 * Builds a cart line from an inventory offer.
 * @param {object} offer { inventory_id, product_id, pharmacy_id, name, price, bulk_price?, bulk_min_quantity?, image?, type?, stock_level?, quantity? }
 */
// eslint-disable-next-line react-refresh/only-export-components
export const toCartLine = (offer) => priceLine({
    cart_key: offer.inventory_id,
    inventory_id: offer.inventory_id,
    product_id: offer.product_id,
    pharmacy_id: offer.pharmacy_id,
    name: offer.name,
    image: offer.image || null,
    category: offer.category || null,
    type: offer.type || 'otc',
    stock_level: offer.stock_level,
    retail_price: Number(offer.price) || 0,
    bulk_price: offer.bulk_price ?? null,
    bulk_min_quantity: offer.bulk_min_quantity ?? null,
    quantity: clampQuantity(Number.parseInt(offer.quantity, 10) || 1, offer.stock_level),
});

export const CartProvider = ({ children }) => {
    const [lines, setLines] = useState([]);
    const [isCartOpen, setIsCartOpen] = useState(false);

    const cartPharmacyId = lines[0]?.pharmacy_id ?? null;

    const addToCart = useCallback((offer) => {
        if (!offer?.inventory_id || !offer?.product_id || !offer?.pharmacy_id) {
            return { added: false, reason: 'invalid_product' };
        }
        if (cartPharmacyId && cartPharmacyId !== offer.pharmacy_id) {
            return { added: false, reason: 'mixed_pharmacy' };
        }

        const incoming = toCartLine(offer);
        setLines((prev) => {
            const existing = prev.find((line) => line.cart_key === incoming.cart_key);
            if (!existing) return [...prev, incoming];
            return prev.map((line) => line.cart_key === incoming.cart_key
                ? priceLine({ ...line, quantity: clampQuantity(line.quantity + incoming.quantity, line.stock_level) })
                : line);
        });
        setIsCartOpen(true);
        return { added: true };
    }, [cartPharmacyId]);

    const removeFromCart = useCallback((cartKey) => {
        setLines((prev) => prev.filter((line) => line.cart_key !== cartKey));
    }, []);

    const updateQuantity = useCallback((cartKey, delta) => {
        setLines((prev) => prev.map((line) => line.cart_key === cartKey
            ? priceLine({ ...line, quantity: clampQuantity(line.quantity + delta, line.stock_level) })
            : line));
    }, []);

    const clearCart = useCallback(() => setLines([]), []);

    const value = useMemo(() => ({
        cart: lines,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        isCartOpen,
        setIsCartOpen,
        cartTotal: lines.reduce((total, line) => total + line.line_total, 0),
        cartCount: lines.reduce((count, line) => count + line.quantity, 0),
        cartPharmacyId,
    }), [lines, addToCart, removeFromCart, updateQuantity, clearCart, isCartOpen, cartPharmacyId]);

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};
