import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, ArrowRight, Loader2, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ForgotPassword = () => {
    const navigate = useNavigate();
    const { resetPassword, user, profile } = useAuth();
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [sent, setSent] = useState(false);
    const [successMessage, setSuccessMessage] = useState('');

    // Redirect if already logged in
    useEffect(() => {
        if (user && profile) {
            if (profile.role === 'admin') {
                navigate('/admin', { replace: true });
            } else if (profile.role === 'pharmacy') {
                navigate('/pharmacy', { replace: true });
            } else {
                navigate('/customer', { replace: true });
            }
        }
    }, [user, profile, navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const result = await resetPassword(email);
            setSuccessMessage(result?.message || 'If an account with that email exists, a password reset link will be sent shortly.');
            setSent(true);
        } catch (err) {
            console.error('Reset password error:', err);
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
                        <h2 className="text-3xl font-bold text-primary mb-2">Forgot Password?</h2>
                        <p className="text-gray-500">No worries, we'll send you reset instructions.</p>
                    </div>

                    {sent ? (
                        <div className="text-center py-6">
                            <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
                                <CheckCircle2 size={32} />
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 mb-2">Check your email</h3>
                            <p className="text-gray-600 mb-8">{successMessage}</p>
                            <Link to="/login" className="btn btn-primary w-full py-4 rounded-xl flex items-center justify-center gap-2">
                                Back to Login
                            </Link>
                        </div>
                    ) : (
                        <form className="space-y-6" onSubmit={handleSubmit}>
                            {error && (
                                <div className="p-3 rounded-lg bg-red-50 text-red-600 text-sm border border-red-100">
                                    {error}
                                </div>
                            )}

                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-gray-700 ml-1">Email Address</label>
                                <div className="relative group">
                                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="w-full bg-white/50 border border-white/60 focus:border-primary/50 focus:ring-4 focus:ring-blue-100 rounded-2xl py-3 pl-12 pr-4 outline-none backdrop-blur-sm transition-all shadow-sm"
                                        placeholder="name@example.com"
                                        required
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="btn btn-primary w-full py-4 rounded-xl shadow-[0_10px_20px_-5px_rgba(77,166,255,0.4)] group disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {loading ? (
                                    <span className="flex items-center justify-center gap-2">
                                        <Loader2 className="animate-spin" size={20} />
                                        Sending Instructions...
                                    </span>
                                ) : (
                                    <span className="flex items-center justify-center gap-2">
                                        Reset Password
                                        <ArrowRight size={20} className="ml-2 group-hover:translate-x-1 transition-transform" />
                                    </span>
                                )}
                            </button>

                            <p className="text-center text-sm text-gray-600 mt-6">
                                Remembered your password? <Link to="/login" className="text-primary font-bold hover:underline">Back to Login</Link>
                            </p>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ForgotPassword;
