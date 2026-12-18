import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AuthFrame from '../components/AuthFrame';
import Button from '../components/ui/Button';
import { Input } from '../components/ui/Field';
import { Alert } from '../components/ui/Feedback';
import { dashboardPathFor } from '../lib/site';

const ForgotPassword = () => {
    const navigate = useNavigate();
    const { resetPassword, user, profile } = useAuth();
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [message, setMessage] = useState(null);

    useEffect(() => {
        if (user && profile) navigate(dashboardPathFor(profile), { replace: true });
    }, [user, profile, navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            const result = await resetPassword(email);
            setMessage(result?.message || 'If an account with that email exists, a reset link is on its way.');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthFrame
            title="Reset your password"
            description="Enter the email you signed up with and we’ll send you a link to choose a new password."
            footer={<>Remembered it? <Link to="/login" className="link">Back to log in</Link>.</>}
        >
            {message ? (
                <Alert tone="success" title="Check your inbox">{message}</Alert>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                    {error && <Alert tone="danger">{error}</Alert>}
                    <Input label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                    <Button type="submit" size="lg" className="w-full" loading={loading}>Send reset link</Button>
                </form>
            )}
        </AuthFrame>
    );
};

export default ForgotPassword;
