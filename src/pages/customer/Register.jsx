import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Lock, ArrowRight, Loader2, CheckCircle2, MailCheck } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import PasswordInput, { isPasswordValid } from '../../components/PasswordInput';

const CustomerRegister = () => {
    const navigate = useNavigate();
    const { signUpCustomer, user, profile } = useAuth();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [isSuccess, setIsSuccess] = useState(false);
    const [formData, setFormData] = useState({
        fullName: '',
        email: '',
        password: '',
    });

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

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSignup = async (e) => {
        e.preventDefault();
        if (!isPasswordValid(formData.password)) {
            setError('Please meet all password requirements before continuing.');
            return;
        }
        setLoading(true);
        setError(null);

        try {
            await signUpCustomer(formData.email, formData.password, formData.fullName);
            setIsSuccess(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err) {
            setError(err.message || 'Failed to sign up');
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

            {/* Glass Card */}
            <div className="relative w-full max-w-md backdrop-blur-2xl bg-white/40 border border-white/50 shadow-[0_8px_32px_0_rgba(31,38,135,0.15)] rounded-3xl p-8 md:p-12 overflow-hidden">
                {/* Decorative sheen */}
                <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-transparent pointer-events-none"></div>

                <div className="relative z-10">
                    {isSuccess ? (
                        <div className="text-center py-4 animate-in zoom-in-95 duration-500">
                            <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                                <CheckCircle2 size={40} />
                            </div>
                            <h2 className="text-2xl font-bold text-gray-900 mb-3">Check Your Email! 📬</h2>
                            <p className="text-gray-600 mb-6 leading-relaxed">
                                We've sent a confirmation link to<br />
                                <strong className="text-primary">{formData.email}</strong>
                            </p>

                            <div className="bg-blue-50/60 rounded-2xl p-5 text-left border border-blue-100/50 mb-6">
                                <h4 className="font-bold text-blue-900 flex items-center gap-2 mb-3 text-sm">
                                    <MailCheck size={18} />
                                    What to do next
                                </h4>
                                <ul className="text-sm text-blue-800 space-y-2">
                                    <li className="flex items-start gap-2">
                                        <span className="text-blue-400 mt-0.5">1.</span>
                                        Open your email inbox
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-blue-400 mt-0.5">2.</span>
                                        Look for an email from <strong>OMAB Pharmaceuticals</strong>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-blue-400 mt-0.5">3.</span>
                                        Click the <strong>"Confirm My Email"</strong> button
                                    </li>
                                </ul>
                            </div>

                            <p className="text-xs text-gray-400 mb-6">Didn't receive it? Check your spam folder or wait a few minutes.</p>

                            <Link
                                to="/login"
                                className="btn btn-primary w-full py-4 rounded-xl flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all"
                            >
                                Go to Login
                                <ArrowRight size={18} />
                            </Link>
                        </div>
                    ) : (
                        <>
                            <div className="text-center mb-8">
                                <Link to="/" className="inline-flex items-center gap-2 mb-4 justify-center">
                                    <img src="/omab_logo.jpg" alt="OMAB Pharma" className="w-10 h-10 object-contain rounded-xl shadow-lg" />
                                    <span className="text-2xl font-bold tracking-tight text-gray-900">OMAB Pharma</span>
                                </Link>
                                <h1 className="text-3xl font-bold text-primary mb-2">Create Account</h1>
                                <p className="text-gray-500">Join OMAB to order medicines instantly.</p>
                            </div>

                            {error && (
                                <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-600 text-sm border border-red-100">
                                    {error}
                                </div>
                            )}

                            <form className="space-y-5" onSubmit={handleSignup}>
                                <div className="space-y-2">
                                    <label className="text-sm font-semibold text-gray-700 ml-1">Full Name</label>
                                    <div className="relative group">
                                        <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                                        <input
                                            type="text"
                                            name="fullName"
                                            onChange={handleChange}
                                            required
                                            className="w-full bg-white/50 border border-white/60 focus:border-primary/50 focus:ring-4 focus:ring-blue-100 rounded-2xl py-3 pl-12 pr-4 outline-none backdrop-blur-sm transition-all shadow-sm group-hover:bg-white/70"
                                            placeholder="Abimbola Tianah"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-semibold text-gray-700 ml-1">Email Address</label>
                                    <div className="relative group">
                                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                                        <input
                                            type="email"
                                            name="email"
                                            onChange={handleChange}
                                            required
                                            className="w-full bg-white/50 border border-white/60 focus:border-primary/50 focus:ring-4 focus:ring-blue-100 rounded-2xl py-3 pl-12 pr-4 outline-none backdrop-blur-sm transition-all shadow-sm group-hover:bg-white/70"
                                            placeholder="name@example.com"
                                        />
                                    </div>
                                </div>

                                <PasswordInput
                                    label="Password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    name="password"
                                    showStrength={true}
                                />

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="btn btn-primary w-full py-4 rounded-xl shadow-[0_10px_20px_-5px_rgba(77,166,255,0.4)] hover:shadow-[0_15px_30px_-5px_rgba(77,166,255,0.5)] group disabled:opacity-70 disabled:cursor-not-allowed"
                                >
                                    {loading ? (
                                        <span className="flex items-center justify-center gap-2">
                                            <Loader2 className="animate-spin" size={20} />
                                            Sign Up
                                        </span>
                                    ) : (
                                        <span className="flex items-center justify-center gap-2">
                                            Sign Up
                                            <ArrowRight size={20} className="ml-2 group-hover:translate-x-1 transition-transform" />
                                        </span>
                                    )}
                                </button>
                            </form>

                            <p className="text-center mt-8 text-sm text-gray-600">
                                Already have an account? <Link to="/login" className="text-primary font-bold hover:underline">Log in</Link>
                            </p>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CustomerRegister;
