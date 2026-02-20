import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { User, Mail, Camera, Save, Loader2, CheckCircle, Shield, Share2, Copy } from 'lucide-react';

const Settings = () => {
    const { user, profile, updateProfile, uploadAvatar } = useAuth();
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [formData, setFormData] = useState({
        full_name: profile?.full_name || '',
        username: profile?.username || '',
    });
    const fileInputRef = useRef(null);

    // Sync formData with profile when profile loads
    useEffect(() => {
        if (profile) {
            setFormData({
                full_name: profile.full_name || '',
                username: profile.username || '',
            });
        }
    }, [profile]);

    const handleUpdate = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await updateProfile(formData);
            setSuccess(true);
            setTimeout(() => setSuccess(false), 3000);
        } catch (error) {
            console.error(error);
            if (error.code === '23505') {
                alert('Username already taken. Please choose another one.');
            } else {
                alert(error.message || 'Failed to update profile');
            }
        } finally {
            setLoading(false);
        }
    };

    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setLoading(true);
        try {
            await uploadAvatar(file);
            setSuccess(true);
            setTimeout(() => setSuccess(false), 3000);
        } catch (error) {
            console.error("Avatar upload error:", error);
            alert(`Failed to upload image: ${error.message || 'Unknown error'}`);
        } finally {
            setLoading(false);
        }
    };

    const userInitials = profile?.full_name
        ? profile.full_name.split(' ').map(n => n[0]).join('').toUpperCase()
        : 'U';

    return (
        <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">Account Settings</h2>
                    <p className="text-gray-500 mt-1 font-medium text-sm sm:text-base">Manage your profile and account preferences</p>
                </div>
                {success && (
                    <div className="flex items-center gap-2 px-4 py-2 bg-green-50 text-green-600 rounded-2xl border border-green-100 animate-in zoom-in duration-300">
                        <CheckCircle size={18} />
                        <span className="text-sm font-bold">Changes Saved</span>
                    </div>
                )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Profile Card */}
                <div className="lg:col-span-1">
                    <div className="glass-card p-8 h-full flex flex-col items-center text-center relative overflow-hidden group">
                        <div className="absolute top-0 left-0 w-full h-24 bg-gradient-to-br from-primary/10 to-blue-500/10"></div>

                        <div className="relative mt-8">
                            <div className="w-32 h-32 rounded-[2.5rem] bg-gradient-to-br from-blue-500 to-primary p-1 shadow-2xl shadow-blue-500/20 group-hover:scale-105 transition-transform duration-500 ring-8 ring-white/50">
                                {profile?.avatar_url ? (
                                    <img
                                        src={profile.avatar_url}
                                        alt="Avatar"
                                        className="w-full h-full object-cover rounded-[2.3rem]"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-white text-4xl font-black tracking-tighter">
                                        {userInitials}
                                    </div>
                                )}
                            </div>
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                className="absolute -bottom-2 -right-2 p-3 bg-white text-primary rounded-2xl shadow-xl hover:bg-gray-50 transition-all hover:scale-110 active:scale-95 group-hover:shadow-blue-500/10 border border-blue-50"
                            >
                                <Camera size={20} />
                            </button>
                            <input
                                type="file"
                                ref={fileInputRef}
                                className="hidden"
                                accept="image/*"
                                onChange={handleFileChange}
                            />
                        </div>

                        <div className="mt-8 space-y-1">
                            <h3 className="text-xl font-bold text-gray-900">{profile?.full_name || 'Your Name'}</h3>
                            <p className="text-sm text-gray-400 font-bold uppercase tracking-widest">@{profile?.username || 'username'}</p>
                        </div>

                        <div className="mt-8 w-full p-4 bg-blue-50/50 rounded-2xl border border-blue-100/50">
                            <p className="text-[10px] text-primary font-black uppercase tracking-widest mb-1">Account Role</p>
                            <div className="flex items-center justify-center gap-2 text-primary font-bold">

                                <span>
                                    {profile?.role === 'pharmacy' ? 'Verified Pharmacy' :
                                        profile?.role === 'admin' ? 'Administrator' :
                                            'Verified Customer'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Edit Form */}
                <div className="lg:col-span-2">
                    <form onSubmit={handleUpdate} className="glass-card p-8 space-y-8">
                        <section className="space-y-6">
                            <h4 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                <User size={20} className="text-primary" />
                                Personal Information
                            </h4>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Full Name</label>
                                    <div className="relative group">
                                        <input
                                            type="text"
                                            value={formData.full_name}
                                            onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                                            className="w-full bg-gray-50/50 border border-gray-100 rounded-2xl px-5 py-4 pl-12 focus:ring-4 focus:ring-primary/10 focus:border-primary outline-none transition-all font-medium text-gray-800"
                                            placeholder="John Doe"
                                        />
                                        <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-primary transition-colors" size={20} />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Username</label>
                                    <div className="relative group">
                                        <input
                                            type="text"
                                            value={formData.username}
                                            onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                                            className="w-full bg-gray-50/50 border border-gray-100 rounded-2xl px-5 py-4 pl-12 focus:ring-4 focus:ring-primary/10 focus:border-primary outline-none transition-all font-medium text-gray-800"
                                            placeholder="johndoe"
                                        />
                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-primary font-bold text-lg select-none">@</span>
                                    </div>
                                </div>
                            </div>
                        </section>

                        <section className="space-y-6">
                            <h4 className="text-lg font-bold text-gray-800 flex items-center gap-2 pt-4 border-t border-gray-100">
                                <Mail size={20} className="text-primary" />
                                Email Address
                            </h4>
                            <div className="space-y-2 opacity-60">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Primary Email</label>
                                <div className="relative">
                                    <input
                                        type="email"
                                        value={user?.email || ''}
                                        disabled
                                        className="w-full bg-gray-100 border border-gray-100 rounded-2xl px-5 py-4 pl-12 cursor-not-allowed font-medium text-gray-500"
                                    />
                                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                                </div>
                                <p className="text-[10px] text-gray-400 font-bold ml-1">Email cannot be changed manually for security reasons.</p>
                            </div>
                        </section>

                        <section className="space-y-6">
                            <h4 className="text-lg font-bold text-gray-800 flex items-center gap-2 pt-4 border-t border-gray-100">
                                <Share2 size={20} className="text-primary" />
                                Referral Program
                            </h4>
                            <div className="p-6 bg-gradient-to-br from-blue-500/5 to-primary/5 border border-blue-100/50 rounded-2xl relative overflow-hidden group">
                                <Share2 className="absolute -right-4 -bottom-4 text-primary/10 group-hover:scale-110 transition-transform duration-700" size={120} />
                                <div className="relative z-10">
                                    <p className="text-sm text-gray-600 font-medium mb-4">Share your referral code with friends and family to earn rewards on their first purchase.</p>
                                    <div className="flex items-center gap-3">
                                        <div className="flex-1 bg-white border border-gray-100 rounded-xl px-3 sm:px-4 py-3 font-mono font-black text-primary text-base sm:text-xl tracking-widest flex items-center justify-center shadow-sm break-all">
                                            {profile?.referral_code || 'GNRATING...'}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                navigator.clipboard.writeText(profile?.referral_code || '');
                                                alert('Referral code copied!');
                                            }}
                                            className="p-3 bg-white text-primary rounded-xl border border-gray-100 shadow-sm hover:bg-primary hover:text-white transition-all active:scale-95"
                                            title="Copy to clipboard"
                                        >
                                            <Copy size={20} />
                                        </button>
                                    </div>
                                    <div className="text-[10px] text-gray-400 font-bold mt-4 uppercase tracking-widest flex items-center gap-1.5">
                                        <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></div>
                                        Your referral code is active
                                    </div>
                                </div>
                            </div>
                        </section>

                        <div className="pt-4">
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full sm:w-auto px-10 py-4 bg-primary text-white rounded-2xl font-black text-lg flex items-center justify-center gap-3 hover:shadow-2xl hover:shadow-blue-500/30 transition-all hover:-translate-y-1 active:translate-y-0 disabled:opacity-50"
                            >
                                {loading ? (
                                    <Loader2 className="animate-spin" />
                                ) : (
                                    <>
                                        <Save size={22} /> Save Changes
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default Settings;
