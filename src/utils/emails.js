export const emailTemplates = {
    signupConfirmation: ({ fullName, confirmationUrl, role = 'customer' }) => ({
        subject: 'Confirm your OMAB account',
        html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: auto; color: #1f2937;">
                <h1 style="color: #4da6ff;">Confirm your email</h1>
                <p>Hello ${fullName || 'there'},</p>
                <p>
                    Thanks for joining OMAB Pharma${role === 'pharmacy' ? ' as a pharmacy partner' : ''}.
                    Confirm your email address to continue.
                </p>
                <p style="margin: 32px 0;">
                    <a href="${confirmationUrl}" style="background: #4da6ff; color: white; padding: 14px 22px; border-radius: 10px; text-decoration: none; display: inline-block; font-weight: 600;">Confirm My Email</a>
                </p>
                <p style="font-size: 14px; color: #4b5563;">
                    If the button does not work, copy and paste this link into your browser:
                </p>
                <p style="font-size: 13px; word-break: break-all; color: #2563eb;">${confirmationUrl}</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;">
                <p style="font-size: 12px; color: #888;">OMAB Pharma - Your trusted digital pharmacy.</p>
            </div>
        `
    }),
    passwordReset: ({ resetUrl }) => ({
        subject: 'Reset your OMAB password',
        html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: auto; color: #1f2937;">
                <h1 style="color: #4da6ff;">Reset your password</h1>
                <p>We received a request to reset your OMAB Pharma password.</p>
                <p style="margin: 32px 0;">
                    <a href="${resetUrl}" style="background: #4da6ff; color: white; padding: 14px 22px; border-radius: 10px; text-decoration: none; display: inline-block; font-weight: 600;">Reset Password</a>
                </p>
                <p style="font-size: 14px; color: #4b5563;">
                    If the button does not work, copy and paste this link into your browser:
                </p>
                <p style="font-size: 13px; word-break: break-all; color: #2563eb;">${resetUrl}</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;">
                <p style="font-size: 12px; color: #888;">If you did not request this change, you can ignore this email.</p>
            </div>
        `
    }),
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
