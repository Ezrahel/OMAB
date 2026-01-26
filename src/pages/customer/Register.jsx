import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Lock, ArrowRight, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { supabase } from '../../lib/supabase';

const CustomerRegister = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        fullName: '',
        email: '',
        password: '',
    });

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSignup = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            // 1. Sign up user
            const { data: authData, error: authError } = await supabase.auth.signUp({
                email: formData.email,
                password: formData.password,
                options: {
                    data: {
                        full_name: formData.fullName,
                    },
                },
            });

            if (authError) throw authError;

            // 2. Create Profile (Optional, triggers usually handle this, but we'll do manual insert if triggers aren't set up)
            if (authData.user) {
                const { error: profileError } = await supabase
                    .from('profiles')
                    .insert([
                        {
                            id: authData.user.id,
                            full_name: formData.fullName,
                            username: formData.email.split('@')[0], // Simple username generation
                        }
                    ]);

                // If profile insertion fails (e.g. duplicate username), we might want to handle it, 
                // but for now let's assume it works or is handled by RLS/constraints gracefully.
                if (profileError) {
                    console.error('Error creating profile:', profileError);
                    // Continue anyway as Auth is successful
                }

                alert('Registration successful! Please login.');
                navigate('/login');
            }

        } catch (error) {
            console.error('Signup error:', error);
            alert(error.message || 'Failed to sign up');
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
                    <div className="text-center mb-8">
                        <Link to="/" className="inline-flex items-center gap-2 mb-4 justify-center">
                            <img src="/omab_logo.jpg" alt="OMAB Pharma" className="w-10 h-10 object-contain rounded-xl shadow-lg" />
                            <span className="text-2xl font-bold tracking-tight text-gray-900">OMAB Pharma</span>
                        </Link>
                        <h1 className="text-3xl font-bold text-primary mb-2">Create Account</h1>
                        <p className="text-gray-500">Join OMAB to order medicines instantly.</p>
                    </div>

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

                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-gray-700 ml-1">Password</label>
                            <div className="relative group">
                                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                                <input
                                    type="password"
                                    name="password"
                                    onChange={handleChange}
                                    required
                                    minLength="6"
                                    className="w-full bg-white/50 border border-white/60 focus:border-primary/50 focus:ring-4 focus:ring-blue-100 rounded-2xl py-3 pl-12 pr-4 outline-none backdrop-blur-sm transition-all shadow-sm group-hover:bg-white/70"
                                    placeholder="••••••••"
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

                    <div className="relative my-8">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-gray-300/50"></div>
                        </div>
                        <div className="relative flex justify-center text-sm">
                            <span className="px-4 bg-white/30 backdrop-blur-md rounded-full text-gray-500">Or continue with</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <button type="button" className="flex items-center justify-center gap-2 px-4 py-3 bg-white/60 hover:bg-white border border-white/60 rounded-xl transition-all shadow-sm hover:shadow-md cursor-pointer">
                            <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-5 h-5" alt="Google" />
                            <span className="font-semibold text-gray-700">Google</span>
                        </button>
                        <button type="button" className="flex items-center justify-center gap-2 px-4 py-3 bg-white/60 hover:bg-white border border-white/60 rounded-xl transition-all shadow-sm hover:shadow-md cursor-pointer">
                            <img src="https://www.svgrepo.com/show/475635/apple-color.svg" className="w-5 h-5" alt="Apple" />
                            <span className="font-semibold text-gray-700">Apple</span>
                        </button>
                    </div>

                    <p className="text-center mt-8 text-sm text-gray-600">
                        Already have an account? <Link to="/login" className="text-primary font-bold hover:underline">Log in</Link>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default CustomerRegister;
