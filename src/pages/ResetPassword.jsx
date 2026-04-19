import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, ArrowRight, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import PasswordInput, { isPasswordValid } from '../components/PasswordInput';
import { supabase } from '../lib/supabase';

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
            setError("Passwords do not match");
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

    return (
        <div className="min-h-screen relative flex items-center justify-center p-6 bg-gradient-to-br from-blue-50 to-cyan-50 overflow-hidden">
            {/* Animated Background Blobs */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-400/20 rounded-full mix-blend-multiply filter blur-[80px] animate-blob"></div>
                <div className="absolute top-[20%] right-[-10%] w-[60%] h-[60%] bg-purple-400/20 rounded-full mix-blend-multiply filter blur-[80px] animate-blob animation-delay-2000"></div>
                <div className="absolute bottom-[-20%] left-[20%] w-[50%] h-[50%] bg-cyan-400/20 rounded-full mix-blend-multiply filter blur-[80px] animate-blob animation-delay-4000"></div>
            </div>

            <div className="relative w-full max-w-md backdrop-blur-2xl bg-white/40 border border-white/50 shadow-[0_8px_32px_0_rgba(31,38,135,0.15)] rounded-3xl p-8 md:p-12">
                <div className="relative z-10">
                    <div className="text-center mb-10">
                        <Link to="/" className="inline-block mb-6">
                            <div className="flex items-center gap-2 justify-center">
                                <img src="/omab_logo.jpg" alt="OMAB Pharma" className="w-10 h-10 object-contain rounded-xl shadow-lg" />
                                <span className="text-2xl font-bold tracking-tight text-gray-900">OMAB Pharma</span>
                            </div>
                        </Link>
                        <h2 className="text-3xl font-bold text-primary mb-2">Reset Password</h2>
                        <p className="text-gray-500">Please enter your new password below.</p>
                    </div>

                    {preparingSession ? (
                        <div className="text-center py-10 text-gray-600">
                            <Loader2 className="mx-auto mb-4 animate-spin text-primary" size={32} />
                            <p>Preparing your secure reset session...</p>
                        </div>
                    ) : linkError ? (
                        <div className="text-center py-6">
                            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6">
                                <AlertCircle size={32} />
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 mb-2">Reset Link Unavailable</h3>
                            <p className="text-gray-600 mb-8">{linkError}</p>
                            <Link to="/forgot-password" className="btn btn-primary w-full py-4 rounded-xl flex items-center justify-center gap-2">
                                Request New Link
                            </Link>
                        </div>
                    ) : success ? (
                        <div className="text-center py-6">
                            <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
                                <CheckCircle2 size={32} />
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 mb-2">Password Updated!</h3>
                            <p className="text-gray-600 mb-8">Your password has been successfully reset. Redirecting to login...</p>
                            <Link to="/login" className="btn btn-primary w-full py-4 rounded-xl flex items-center justify-center gap-2">
                                Go to Login
                            </Link>
                        </div>
                    ) : (
                        <form className="space-y-6" onSubmit={handleSubmit}>
                            {error && (
                                <div className="p-3 rounded-lg bg-red-50 text-red-600 text-sm border border-red-100">
                                    {error}
                                </div>
                            )}

                            <PasswordInput
                                label="New Password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                showStrength={true}
                                name="new-password"
                            />

                            <PasswordInput
                                label="Confirm New Password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                showStrength={false}
                                name="confirm-password"
                            />

                            <button
                                type="submit"
                                disabled={loading}
                                className="btn btn-primary w-full py-4 rounded-xl shadow-[0_10px_20px_-5px_rgba(77,166,255,0.4)] group disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {loading ? (
                                    <span className="flex items-center justify-center gap-2">
                                        <Loader2 className="animate-spin" size={20} />
                                        Updating Password...
                                    </span>
                                ) : (
                                    <span className="flex items-center justify-center gap-2">
                                        Update Password
                                        <ArrowRight size={20} className="ml-2 group-hover:translate-x-1 transition-transform" />
                                    </span>
                                )}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ResetPassword;
