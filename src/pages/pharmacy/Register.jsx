import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { Building2, FileText, MapPin, Mail, Phone, Upload, ArrowRight, Loader2, CheckCircle2, ShieldCheck, Files } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const PharmacyRegister = () => {
    const navigate = useNavigate();
    const { signUpPharmacy, user, profile } = useAuth();
    const [files, setFiles] = useState([]);
    const [isDragging, setIsDragging] = useState(false);
    const [loading, setLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [error, setError] = useState(null);
    const [formData, setFormData] = useState({
        pharmacyName: '',
        licenseNumber: '',
        address: '',
        email: '',
        phone: '',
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

    const handleFileChange = (e) => {
        if (e.target.files) {
            const newFiles = Array.from(e.target.files);
            validateAndAddFiles(newFiles);
        }
    };

    const handleDrag = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") {
            setIsDragging(true);
        } else if (e.type === "dragleave") {
            setIsDragging(false);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        if (e.dataTransfer.files) {
            const droppedFiles = Array.from(e.dataTransfer.files);
            validateAndAddFiles(droppedFiles);
        }
    };

    const validateAndAddFiles = (newFiles) => {
        const validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png'];
        const filtered = newFiles.filter(f => validTypes.includes(f.type));

        if (filtered.length !== newFiles.length) {
            setError('Some files were rejected. Supported formats: PDF, DOC, DOCX, JPEG, PNG.');
        }

        setFiles([...files, ...filtered]);
    };

    const removeFile = (index) => {
        setFiles(files.filter((_, i) => i !== index));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (files.length === 0) {
            setError('Please upload your credentials (e.g. License, CAC).');
            return;
        }
        setLoading(true);
        setError(null);

        try {
            await signUpPharmacy(formData.email, formData.password, formData, files);
            setIsSuccess(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err) {
            setError(err.message || 'An error occurred during registration.');
        } finally {
            setLoading(false);
        }
    };

    if (isSuccess) {
        return (
            <div className="min-h-screen relative flex items-center justify-center p-6 bg-gradient-to-br from-blue-50 to-cyan-50 overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
                    <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-400/20 rounded-full mix-blend-multiply filter blur-[80px]"></div>
                    <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-purple-400/20 rounded-full mix-blend-multiply filter blur-[80px]"></div>
                </div>

                <div className="relative w-full max-w-xl backdrop-blur-2xl bg-white/60 border border-white/50 shadow-2xl rounded-[2.5rem] p-8 md:p-12 text-center animate-in zoom-in-95 duration-500">
                    <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-8 shadow-inner">
                        <CheckCircle2 size={40} />
                    </div>
                    <h1 className="text-3xl font-bold text-gray-900 mb-4">Application Submitted!</h1>
                    <p className="text-gray-600 mb-8 leading-relaxed">
                        Thank you for partnering with OMAB. Your license and documents are being reviewed by our compliance team. This typically takes <strong>24-48 hours</strong>.
                    </p>
                    <div className="space-y-4">
                        <div className="bg-blue-50/50 rounded-2xl p-6 text-left border border-blue-100/50">
                            <h4 className="font-bold text-blue-900 flex items-center gap-2 mb-2">
                                <ShieldCheck size={18} />
                                What's next?
                            </h4>
                            <ul className="text-sm text-blue-800 space-y-2">
                                <li>• We will verify your license with the Council.</li>
                                <li>• Check your email for status updates.</li>
                                <li>• Once approved, you can list your products.</li>
                            </ul>
                        </div>
                        <button
                            onClick={() => navigate('/login')}
                            className="btn btn-primary w-full py-4 rounded-xl shadow-lg hover:shadow-xl transition-all"
                        >
                            Return to Login
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen relative flex items-center justify-center p-6 bg-gradient-to-br from-blue-50 to-cyan-50 overflow-hidden">
            {/* Animated Background Blobs */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-400/20 rounded-full mix-blend-multiply filter blur-[80px] animate-blob"></div>
                <div className="absolute top-[20%] right-[-10%] w-[60%] h-[60%] bg-purple-400/20 rounded-full mix-blend-multiply filter blur-[80px] animate-blob animation-delay-2000"></div>
                <div className="absolute bottom-[-20%] left-[20%] w-[50%] h-[50%] bg-cyan-400/20 rounded-full mix-blend-multiply filter blur-[80px] animate-blob animation-delay-4000"></div>
            </div>

            {/* Glass Card */}
            <div className="relative w-full max-w-2xl backdrop-blur-2xl bg-white/40 border border-white/50 shadow-[0_8px_32px_0_rgba(31,38,135,0.15)] rounded-3xl p-8 md:p-12 overflow-hidden">
                {/* Decorative sheen */}
                <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-transparent pointer-events-none"></div>

                <div className="relative z-10">
                    <div className="text-center mb-8">
                        <Link to="/" className="inline-flex items-center gap-2 mb-4 justify-center">
                            <img src="/omab_logo.jpg" alt="OMAB Pharma" className="w-10 h-10 object-contain rounded-xl shadow-lg" />
                            <span className="text-2xl font-bold tracking-tight text-gray-900">OMAB Pharma</span>
                        </Link>
                        <h1 className="text-3xl font-bold text-primary mb-2">Partner with OMAB</h1>
                        <p className="text-gray-500">Register your pharmacy to reach millions of customers.</p>
                    </div>

                    {error && (
                        <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-600 text-sm border border-red-100">
                            {error}
                        </div>
                    )}

                    <form className="space-y-6" onSubmit={handleSubmit}>
                        <div className="grid md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-gray-700 ml-1">Pharmacy Name</label>
                                <div className="relative group">
                                    <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                                    <input
                                        type="text"
                                        name="pharmacyName"
                                        onChange={handleChange}
                                        required
                                        className="w-full bg-white/50 border border-white/60 focus:border-primary/50 focus:ring-4 focus:ring-blue-100 rounded-2xl py-3 pl-12 pr-4 outline-none backdrop-blur-sm transition-all shadow-sm group-hover:bg-white/70"
                                        placeholder="e.g. HealthPlus Pharmacy"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-gray-700 ml-1">License Number</label>
                                <div className="relative group">
                                    <FileText className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                                    <input
                                        type="text"
                                        name="licenseNumber"
                                        onChange={handleChange}
                                        required
                                        className="w-full bg-white/50 border border-white/60 focus:border-primary/50 focus:ring-4 focus:ring-blue-100 rounded-2xl py-3 pl-12 pr-4 outline-none backdrop-blur-sm transition-all shadow-sm group-hover:bg-white/70"
                                        placeholder="PCN License No."
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-gray-700 ml-1">Full Address</label>
                            <div className="relative group">
                                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                                <input
                                    type="text"
                                    name="address"
                                    onChange={handleChange}
                                    required
                                    className="w-full bg-white/50 border border-white/60 focus:border-primary/50 focus:ring-4 focus:ring-blue-100 rounded-2xl py-3 pl-12 pr-4 outline-none backdrop-blur-sm transition-all shadow-sm group-hover:bg-white/70"
                                    placeholder="Street address, City, State"
                                />
                            </div>
                        </div>

                        <div className="grid md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-gray-700 ml-1">Contact Email</label>
                                <div className="relative group">
                                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                                    <input
                                        type="email"
                                        name="email"
                                        onChange={handleChange}
                                        required
                                        className="w-full bg-white/50 border border-white/60 focus:border-primary/50 focus:ring-4 focus:ring-blue-100 rounded-2xl py-3 pl-12 pr-4 outline-none backdrop-blur-sm transition-all shadow-sm group-hover:bg-white/70"
                                        placeholder="contact@pharmacy.com"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-gray-700 ml-1">Phone Number</label>
                                <div className="relative group">
                                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                                    <input
                                        type="tel"
                                        name="phone"
                                        onChange={handleChange}
                                        required
                                        className="w-full bg-white/50 border border-white/60 focus:border-primary/50 focus:ring-4 focus:ring-blue-100 rounded-2xl py-3 pl-12 pr-4 outline-none backdrop-blur-sm transition-all shadow-sm group-hover:bg-white/70"
                                        placeholder="+234..."
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Password Field - Added */}
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-gray-700 ml-1">Create Password</label>
                            <div className="relative group">
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                                </div>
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

                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-gray-700 ml-1 flex items-center gap-2">
                                Upload Credentials
                                <span className="text-xs font-normal text-gray-400">(License, CAC, etc.)</span>
                            </label>
                            <div
                                className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer group relative ${isDragging ? 'border-primary bg-blue-50/50' : 'border-gray-300/60 bg-white/30 hover:bg-white/50 hover:border-primary/50'}`}
                                onDragEnter={handleDrag}
                                onDragLeave={handleDrag}
                                onDragOver={handleDrag}
                                onDrop={handleDrop}
                            >
                                <input
                                    type="file"
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                    onChange={handleFileChange}
                                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                                    multiple
                                />
                                <div className="w-12 h-12 bg-blue-50 text-primary rounded-full flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                                    {files.length > 0 ? <Files size={20} /> : <Upload size={20} />}
                                </div>
                                {files.length > 0 ? (
                                    <div className="space-y-2">
                                        <p className="font-bold text-gray-800">{files.length} document(s) selected</p>
                                        <div className="flex flex-wrap justify-center gap-2">
                                            {files.map((f, i) => (
                                                <div key={i} className="flex items-center gap-1 bg-blue-100/50 px-2 py-1 rounded-md text-xs font-medium text-blue-700">
                                                    <span className="truncate max-w-[100px]">{f.name}</span>
                                                    <button type="button" onClick={(e) => { e.preventDefault(); removeFile(i); }} className="hover:text-red-500 font-bold ml-1">×</button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        <p className="text-gray-500 text-sm font-medium">Drag and drop your Pharmacist License & CAC Documents</p>
                                        <p className="text-xs text-gray-400 mt-2 italic">Supports: PDF, DOC, JPG, PNG</p>
                                    </>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-3 ml-1">
                            <input type="checkbox" id="terms" required className="w-5 h-5 rounded border-gray-300 text-primary focus:ring-primary bg-white/50" />
                            <label htmlFor="terms" className="text-sm text-gray-600">I agree to the Terms of Service and Privacy Policy</label>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="btn btn-primary w-full py-4 rounded-xl shadow-[0_10px_20px_-5px_rgba(77,166,255,0.4)] hover:shadow-[0_15px_30px_-5px_rgba(77,166,255,0.5)] group disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                            {loading ? (
                                <span className="flex items-center justify-center gap-2">
                                    <Loader2 className="animate-spin" size={20} />
                                    Submitting Application...
                                </span>
                            ) : (
                                <span className="flex items-center justify-center gap-2">
                                    Submit Application
                                    <ArrowRight size={20} className="ml-2 group-hover:translate-x-1 transition-transform" />
                                </span>
                            )}
                        </button>
                    </form>

                    <p className="text-center mt-8 text-sm text-gray-600">
                        Already a partner? <Link to="/login" className="text-primary font-bold hover:underline">Login here</Link>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default PharmacyRegister;
