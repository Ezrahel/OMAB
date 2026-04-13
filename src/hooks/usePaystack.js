import { useState, useCallback, useEffect } from 'react';

/**
 * usePaystack Hook
 * Encapsulates Paystack script loading and payment orchestration.
 */
export const usePaystack = (publicKey) => {
    const [scriptLoaded, setScriptLoaded] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);

    useEffect(() => {
        const id = 'paystack-script';
        if (document.getElementById(id)) {
            setScriptLoaded(true);
            return;
        }

        const script = document.createElement('script');
        script.id = id;
        script.src = 'https://js.paystack.co/v1/inline.js';
        script.async = true;
        script.onload = () => setScriptLoaded(true);
        document.body.appendChild(script);

        return () => {
            // We usually keep the script loaded to avoid re-fetching, 
            // but we could clean up if needed.
        };
    }, []);

    const initializePayment = useCallback(async ({ email, amount, reference, metadata, onSuccess, onClose }) => {
        if (!scriptLoaded || !window.PaystackPop) {
            throw new Error('Payment gateway not ready');
        }

        setIsProcessing(true);

        const handler = window.PaystackPop.setup({
            key: publicKey,
            email,
            amount,
            currency: 'NGN',
            ref: reference,
            metadata,
            callback: (response) => {
                // Move async logic into an internal scope to ensure compatibility with older function checks
                const verifyAndFinalize = async () => {
                    setIsProcessing(true);
                    try {
                        console.log('Payment completed on gateway, verifying...', response.reference);
                        // 2. Server-side verification using the reference
                        const verifyResponse = await fetch('/api/verify-payment', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ reference: response.reference })
                        });
                        
                        const verifyData = await verifyResponse.json();
                        console.log('Verification result:', verifyData);
                        
                        if (verifyData.verified) {
                            if (onSuccess) onSuccess(response);
                        } else {
                            console.error('Payment verification failed:', verifyData.message);
                            alert(`Payment Verification Failed: ${verifyData.message}`);
                        }
                    } catch (error) {
                        console.error('Verification Request Error:', error);
                        alert('An error occurred during payment verification.');
                    } finally {
                        setIsProcessing(false);
                    }
                };
                verifyAndFinalize();
            },
            onClose: () => {
                setIsProcessing(false);
                if (onClose) onClose();
            }
        });

        handler.openIframe();
    }, [scriptLoaded, publicKey]);

    return { initializePayment, scriptLoaded, isProcessing };
};
