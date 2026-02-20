import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Login = () => {
    const navigate = useNavigate();
    const { signIn, profile, user } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (user) {
            if (profile?.role === 'admin') {
                navigate('/admin', { replace: true });
            } else if (profile?.role === 'pharmacy') {
                navigate('/pharmacy', { replace: true });
            } else {
                navigate(profile ? '/customer' : '/', { replace: true });
            }
        }
    }, [user, profile, navigate]);

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            await signIn(email, password);
            // AuthContext will handle profile fetching and state updates
            // useEffect will handle redirect based on profile.role
        } catch (err) {
            setError(err.message || 'Failed to sign in');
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

            {/* Login Glass Card */}
            <div className="relative w-full max-w-md backdrop-blur-2xl bg-white/40 border border-white/50 shadow-[0_8px_32px_0_rgba(31,38,135,0.15)] rounded-3xl p-8 md:p-12 overflow-hidden">
                {/* Decorative sheen */}
                <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-transparent pointer-events-none"></div>

                <div className="relative z-10">
                    <div className="text-center mb-10">
                        <Link to="/" className="inline-block mb-6">
                            <div className="flex items-center gap-2 justify-center">
                                <img src="/omab_logo.jpg" alt="OMAB Pharma" className="w-10 h-10 object-contain rounded-xl shadow-lg shadow-blue-500/30" />
                                <span className="text-2xl font-bold tracking-tight text-gray-900">OMAB Pharma</span>
                            </div>
                        </Link>
                        <h2 className="text-3xl font-bold text-primary mb-2">Welcome Back</h2>
                        <p className="text-gray-500">Enter your credentials to access your account</p>
                    </div>

                    {error && (
                        <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-600 text-sm border border-red-100">
                            {error}
                        </div>
                    )}

                    <form className="space-y-6" onSubmit={handleLogin}>
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-gray-700 ml-1">Email Address</label>
                            <div className="relative group">
                                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full bg-white/50 border border-white/60 focus:border-primary/50 focus:ring-4 focus:ring-blue-100 rounded-2xl py-3 pl-12 pr-4 outline-none backdrop-blur-sm transition-all shadow-sm group-hover:bg-white/70"
                                    placeholder="name@example.com"
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between items-center ml-1">
                                <label className="text-sm font-semibold text-gray-700">Password</label>
                                <Link to="/forgot-password" size="xs" className="text-xs font-semibold text-primary hover:text-primary-dark">Forgot Password?</Link>
                            </div>
                            <div className="relative group">
                                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                                <input
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full bg-white/50 border border-white/60 focus:border-primary/50 focus:ring-4 focus:ring-blue-100 rounded-2xl py-3 pl-12 pr-4 outline-none backdrop-blur-sm transition-all shadow-sm group-hover:bg-white/70"
                                    placeholder="••••••••"
                                    required
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="btn btn-primary w-full py-4 rounded-xl shadow-[0_10px_20px_-5px_rgba(77,166,255,0.4)] hover:shadow-[0_15px_30px_-5px_rgba(77,166,255,0.5)] group disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            {loading ? (
                                <span className="flex items-center justify-center gap-2">
                                    <Loader2 className="animate-spin" size={20} />
                                    Signing In...
                                </span>
                            ) : (
                                <span className="flex items-center justify-center gap-2">
                                    Sign In
                                    <ArrowRight size={20} className="ml-2 group-hover:translate-x-1 transition-transform" />
                                </span>
                            )}
                        </button>
                    </form>

                    <div className="text-center mt-8 text-sm text-gray-600 space-y-2">
                        <div className="block">Don't have an account? <Link to="/register/customer" className="text-primary font-bold hover:underline">Create Account</Link></div>
                        <div className="block">Or <Link to="/register/pharmacy" className="text-primary font-bold hover:underline">Become a Retailer</Link></div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
