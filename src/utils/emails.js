/**
 * Email Utility using Resend API
 * 
 * IMPORTANT: For production, email sending should be handled via 
 * Supabase Edge Functions to keep the API Key server-side.
 */

const RESEND_API_KEY = import.meta.env.VITE_RESEND_API_KEY;

export const sendEmail = async ({ to, subject, html }) => {
    if (!RESEND_API_KEY) {
        console.warn('Resend API Key missing. Skipping email.');
        return;
    }

    try {
        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${RESEND_API_KEY}`,
            },
            body: JSON.stringify({
                from: 'OMAB Pharma <notifications@omabpharma.com>', // Use your verified domain
                to: Array.isArray(to) ? to : [to],
                subject,
                html,
            }),
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Failed to send email');
        
        console.log('Email sent successfully:', data.id);
        return data;
    } catch (error) {
        console.error('Email Send Error:', error);
        // We don't throw here to avoid breaking the UI flow for non-critical emails
    }
};

export const emailTemplates = {
    orderConfirmation: (orderId, total) => ({
        subject: `Order Confirmed - #${orderId}`,
        html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: auto;">
                <h1 style="color: #4da6ff;">Thanks for your order!</h1>
                <p>Your order <strong>#${orderId}</strong> has been received and is being processed.</p>
                <p>Total Paid: <strong>₦${total.toLocaleString()}</strong></p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                <p style="font-size: 12px; color: #888;">OMAB Pharma - Your trusted digital pharmacy.</p>
            </div>
        `
    }),
    prescriptionUpdate: (status, notes) => ({
        subject: `Prescription Update - ${status.toUpperCase()}`,
        html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: auto;">
                <h2 style="color: ${status === 'verified' ? '#10b981' : '#ef4444'};">Prescription ${status.toUpperCase()}</h2>
                <p>Status: <strong>${status}</strong></p>
                ${notes ? `<p>Notes: ${notes}</p>` : ''}
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                <a href="https://omab-pharma.vercel.app/customer/prescriptions" style="background: #4da6ff; color: white; padding: 10px 20px; border-radius: 8px; text-decoration: none; display: inline-block;">View Details</a>
            </div>
        `
    })
};
