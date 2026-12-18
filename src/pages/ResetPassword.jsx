import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PasswordInput, { isPasswordValid } from '../components/PasswordInput';
import { supabase } from '../lib/supabase';
import AuthFrame from '../components/AuthFrame';
import Button from '../components/ui/Button';
import { Alert, PageLoader } from '../components/ui/Feedback';

const ResetPassword = () => {
    const navigate = useNavigate();
    const { updatePassword, signOut, isRecoverySession } = useAuth();
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(false);
    const [preparingSession, setPreparingSession] = useState(true);
    const [linkError, setLinkError] = useState(null);

    useEffect(() => {
        let active = true;

        const prepareRecoverySession = async () => {
            const currentUrl = new URL(window.location.href);
            const hashParams = new URLSearchParams(currentUrl.hash.replace(/^#/, ''));
            const queryParams = currentUrl.searchParams;
            const code = queryParams.get('code');
            const accessToken = hashParams.get('access_token');
            const refreshToken = hashParams.get('refresh_token');
            const recoveryType = hashParams.get('type') || queryParams.get('type');

            try {
                let sessionReady = isRecoverySession;

                if (!sessionReady && code) {
                    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
                    if (exchangeError) throw exchangeError;
                    sessionReady = true;
                } else if (!sessionReady && accessToken && refreshToken) {
                    const { error: sessionError } = await supabase.auth.setSession({
                        access_token: accessToken,
                        refresh_token: refreshToken
                    });

                    if (sessionError) throw sessionError;
                    sessionReady = true;
                }

                if (!sessionReady) {
                    const { data: { session } } = await supabase.auth.getSession();
                    sessionReady = Boolean(session) && (isRecoverySession || recoveryType === 'recovery');
                }

                if (!sessionReady) {
                    throw new Error('This password reset link is invalid or has expired. Please request a new one.');
                }

                window.history.replaceState({}, document.title, currentUrl.pathname);

                if (active) {
                    setLinkError(null);
                }
            } catch (err) {
                if (active) {
                    setLinkError(err.message || 'Unable to verify your password reset link.');
                }
            } finally {
                if (active) {
                    setPreparingSession(false);
                }
            }
        };

        void prepareRecoverySession();

        return () => {
            active = false;
        };
    }, [isRecoverySession]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (password !== confirmPassword) {
            setError('The two passwords don’t match.');
            return;
        }
        if (!isPasswordValid(password)) {
            setError('Please meet all password requirements before continuing.');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            await updatePassword(password);
            await signOut();
            setSuccess(true);
            setTimeout(() => navigate('/login'), 3000);
        } catch (err) {
            console.error('Update password error:', err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    if (preparingSession) {
        return <AuthFrame title="Reset your password"><PageLoader label="Checking your reset link" /></AuthFrame>;
    }

    if (linkError) {
        return (
            <AuthFrame title="This link has expired">
                <Alert tone="danger">{linkError}</Alert>
                <Button to="/forgot-password" className="mt-6 w-full">Request a new link</Button>
            </AuthFrame>
        );
    }

    if (success) {
        return (
            <AuthFrame title="Password updated">
                <Alert tone="success">Your password has been changed. Taking you to log in…</Alert>
                <Button to="/login" variant="secondary" className="mt-6 w-full">Log in now</Button>
            </AuthFrame>
        );
    }

    return (
        <AuthFrame title="Choose a new password" description="Use something you haven’t used on this site before.">
            <form onSubmit={handleSubmit} className="space-y-5">
                {error && <Alert tone="danger">{error}</Alert>}
                <PasswordInput label="New password" name="new-password" value={password} onChange={(e) => setPassword(e.target.value)} showStrength />
                <PasswordInput label="Confirm new password" name="confirm-password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                <Button type="submit" size="lg" className="w-full" loading={loading}>Update password</Button>
                <p className="text-center text-sm text-muted"><Link to="/login" className="hover:text-ink">Back to log in</Link></p>
            </form>
        </AuthFrame>
    );
};

export default ResetPassword;
