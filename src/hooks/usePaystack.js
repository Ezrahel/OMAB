import { useCallback, useEffect, useState } from 'react';

const SCRIPT_ID = 'paystack-inline-js';
const SCRIPT_SRC = 'https://js.paystack.co/v1/inline.js';

/**
 * Loads Paystack Inline and opens the payment popup.
 *
 * The popup's success callback is NOT proof of payment — it only tells us to ask the server,
 * which verifies the transaction with Paystack before creating the order.
 */
export const usePaystack = (publicKey) => {
    const [scriptLoaded, setScriptLoaded] = useState(() => typeof window !== 'undefined' && Boolean(window.PaystackPop));
    const [isProcessing, setIsProcessing] = useState(false);

    useEffect(() => {
        if (window.PaystackPop) return undefined; // already loaded; initial state reflects it

        let script = document.getElementById(SCRIPT_ID);
        if (!script) {
            script = document.createElement('script');
            script.id = SCRIPT_ID;
            script.src = SCRIPT_SRC;
            script.async = true;
            document.body.appendChild(script);
        }

        const onLoad = () => setScriptLoaded(true);
        script.addEventListener('load', onLoad);
        return () => script.removeEventListener('load', onLoad);
    }, []);

    /**
     * @param {{ email: string, amountKobo: number, reference: string, metadata?: object,
     *           onSuccess: (reference: string) => void, onClose?: () => void }} options
     */
    const initializePayment = useCallback(async ({ email, amountKobo, reference, metadata, onSuccess, onClose }) => {
        if (!publicKey) throw new Error('Payments are not configured. Please contact support.');
        if (!scriptLoaded || !window.PaystackPop) throw new Error('Payment gateway is still loading. Please try again in a moment.');

        setIsProcessing(true);
        const handler = window.PaystackPop.setup({
            key: publicKey,
            email,
            amount: amountKobo,
            currency: 'NGN',
            ref: reference,
            metadata,
            callback: (response) => {
                setIsProcessing(false);
                onSuccess?.(response.reference);
            },
            onClose: () => {
                setIsProcessing(false);
                onClose?.();
            },
        });
        handler.openIframe();
    }, [publicKey, scriptLoaded]);

    return { initializePayment, scriptLoaded, isProcessing };
};
