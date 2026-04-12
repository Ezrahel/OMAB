import { useState, useCallback, useEffect } from 'react';
import { supabase } from '../lib/supabase';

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

    const initializePayment = useCallback(async ({ email, amount, metadata, onSuccess, onClose }) => {
        if (!scriptLoaded || !window.PaystackPop) {
            throw new Error('Payment gateway not ready');
        }

        setIsProcessing(true);

        const reference = `OMAB-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;

        // 1. Log transaction initiation in Supabase
        const { data: transaction, error: txError } = await supabase
            .from('payment_transactions')
            .insert([{
                user_id: (await supabase.auth.getUser()).data.user?.id,
                amount: amount / 100, // Convert kobo to Naira for DB
                status: 'initiated',
                reference,
                metadata: metadata || {}
            }])
            .select()
            .single();

        if (txError) {
            console.error('Paystack Transaction Log Error:', txError);
            setIsProcessing(false);
            throw new Error(`Payment could not be initialized: ${txError.message}`);
        }

        console.log('Payment Initialized:', { reference, amount });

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
                            // 3. Atomic update: only if status is 'initiated'
                            const { error: updateError } = await supabase
                                .from('payment_transactions')
                                .update({ 
                                    status: 'success', 
                                    gateway_response: verifyData.data 
                                })
                                .eq('id', transaction.id)
                                .eq('status', 'initiated');

                            if (updateError) console.error('Transaction Status Update Failed:', updateError);

                            if (onSuccess) onSuccess(response, transaction.id);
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
                supabase
                    .from('payment_transactions')
                    .update({ status: 'abandoned' })
                    .eq('id', transaction.id)
                    .then();
                if (onClose) onClose();
            }
        });

        handler.openIframe();
    }, [scriptLoaded, publicKey]);

    return { initializePayment, scriptLoaded, isProcessing };
};
