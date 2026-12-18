import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { apiGet, apiPost } from '../lib/apiClient';
import { normalizeEmail } from '../../shared/validation';

const AuthContext = createContext({});

const PROFILE_EDITABLE_FIELDS = ['full_name', 'username', 'avatar_url'];

/**
 * Minimal profile used only when the profiles row cannot be read (e.g. transient network error).
 * The role comes from app_metadata, which users cannot edit — never from user_metadata.
 */
const buildFallbackProfile = (authUser) => {
    if (!authUser) return null;
    const metadata = authUser.user_metadata || {};
    return {
        id: authUser.id,
        email: authUser.email,
        full_name: metadata.full_name || authUser.email?.split('@')[0] || 'User',
        role: authUser.app_metadata?.role === 'admin' ? 'admin' : (metadata.role === 'pharmacy' ? 'pharmacy' : 'customer'),
        is_superadmin: false,
    };
};

const signPrescriptionUrls = async (imageUrls) => {
    const entries = String(imageUrls || '')
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean);

    const signed = await Promise.all(entries.map(async (entry) => {
        if (/^https?:\/\//.test(entry)) return entry;
        const { data, error } = await supabase.storage.from('prescriptions').createSignedUrl(entry, 60 * 60);
        if (error) {
            console.error('Signed URL error:', error);
            return '';
        }
        return data?.signedUrl || '';
    }));

    return signed.filter(Boolean).join(',');
};

/** Columns read for a prescription, including what it covers and how much is left. */
const PRESCRIPTION_ITEMS = 'items:prescription_items(id, product_id, quantity_approved, quantity_dispensed, product:products(id, name, strength, dosage_form))';

const withSignedUrls = (prescriptions) =>
    Promise.all((prescriptions || []).map(async (prescription) => ({
        ...prescription,
        image_urls: await signPrescriptionUrls(prescription.image_urls),
    })));

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [profile, setProfile] = useState(null);
    const [pharmacy, setPharmacy] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isRecoverySession, setIsRecoverySession] = useState(false);

    /** Loads the profile row and, for pharmacy accounts, the pharmacy row. */
    const loadIdentity = useCallback(async (authUser) => {
        if (!authUser) {
            setProfile(null);
            setPharmacy(null);
            return null;
        }

        try {
            const [profileRes, pharmacyRes] = await Promise.all([
                supabase.from('profiles').select('*').eq('id', authUser.id).maybeSingle(),
                supabase.from('pharmacies').select('*').eq('user_id', authUser.id).maybeSingle(),
            ]);
            if (profileRes.error) throw profileRes.error;
            if (pharmacyRes.error) throw pharmacyRes.error;

            const nextProfile = {
                ...buildFallbackProfile(authUser),
                ...(profileRes.data || {}),
                email: profileRes.data?.email || authUser.email,
            };
            if (pharmacyRes.data && !profileRes.data?.full_name) {
                nextProfile.full_name = pharmacyRes.data.name;
            }

            setProfile(nextProfile);
            setPharmacy(pharmacyRes.data || null);
            return nextProfile;
        } catch (error) {
            console.error('AuthContext: profile fetch error', error);
            const fallback = buildFallbackProfile(authUser);
            setProfile(fallback);
            setPharmacy(null);
            return fallback;
        }
    }, []);

    useEffect(() => {
        let mounted = true;

        const applySession = async (session) => {
            const currentUser = session?.user ?? null;
            if (!mounted) return;
            setUser(currentUser);
            await loadIdentity(currentUser);
            if (mounted) setLoading(false);
        };

        // Never leave the UI spinning forever if Supabase is unreachable.
        const safetyTimeout = window.setTimeout(() => mounted && setLoading(false), 5000);

        supabase.auth.getSession()
            .then(({ data: { session } }) => applySession(session))
            .catch((error) => {
                console.error('AuthContext: init error', error);
                if (mounted) setLoading(false);
            });

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'PASSWORD_RECOVERY') setIsRecoverySession(true);
            if (event === 'SIGNED_OUT') setIsRecoverySession(false);
            if (event === 'INITIAL_SESSION') return; // handled by getSession above
            // Defer: Supabase recommends not awaiting other Supabase calls inside this callback.
            window.setTimeout(() => { void applySession(session); }, 0);
        });

        return () => {
            mounted = false;
            window.clearTimeout(safetyTimeout);
            subscription.unsubscribe();
        };
    }, [loadIdentity]);

    const signIn = useCallback(async (email, password) => {
        const { data, error } = await supabase.auth.signInWithPassword({ email: normalizeEmail(email), password });
        if (error) throw error;
        return data;
    }, []);

    const signUpCustomer = useCallback((email, password, fullName, acceptTerms) =>
        apiPost('/api/auth/register-customer', { email: normalizeEmail(email), password, fullName, acceptTerms }, { auth: false }), []);

    /**
     * Two-step pharmacy registration:
     *   1. the server validates the application, creates the account and issues signed upload URLs;
     *   2. each document is uploaded straight to private storage;
     *   3. the server is told the submission is complete, which alerts the admins.
     */
    const signUpPharmacy = useCallback(async (email, password, pharmacyData, files, acceptTerms) => {
        const fileList = files || [];
        const { uploads, applicationId } = await apiPost('/api/auth/register-pharmacy', {
            email: normalizeEmail(email),
            password,
            pharmacyData,
            documents: fileList.map((file) => ({ name: file.name, type: file.type, size: file.size })),
            acceptTerms,
        }, { auth: false });

        const failed = [];
        await Promise.all(uploads.map(async (upload, index) => {
            const { error } = await supabase.storage
                .from('pharmacy-docs')
                .uploadToSignedUrl(upload.path, upload.token, fileList[index], { contentType: fileList[index].type });
            if (error) {
                console.error(`Document upload failed for ${upload.name}:`, error);
                failed.push(upload.name);
            }
        }));

        if (failed.length > 0) {
            throw new Error(
                `Your application was created, but these documents failed to upload: ${failed.join(', ')}. ` +
                'Please contact support so we can complete your verification.'
            );
        }

        // The application is in either way; if this alert fails, admins still see it in their queue.
        await apiPost(`/api/auth/register-pharmacy/${applicationId}/complete`, {}, { auth: false })
            .catch((error) => console.error('Could not alert admins about the new application:', error));
    }, []);

    /**
     * A rejected pharmacy applies again: documents go to its own private folder, then the
     * server checks they arrived and puts the application back in the review queue.
     */
    const resubmitPharmacyApplication = useCallback(async (pharmacyData, files) => {
        if (!user) throw new Error('You must be signed in.');
        const safe = (value) => String(value || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
        const documents = [];
        for (const [index, file] of (files || []).entries()) {
            const dot = file.name.lastIndexOf('.');
            const base = dot > 0 ? file.name.slice(0, dot) : file.name;
            const extension = dot > 0 ? file.name.slice(dot + 1) : 'bin';
            const path = `${user.id}/${Date.now()}_${index}_${Math.random().toString(16).slice(2, 10)}_${safe(base)}.${safe(extension)}`;
            const { error } = await supabase.storage.from('pharmacy-docs').upload(path, file, { contentType: file.type });
            if (error) throw new Error(`${file.name} didn’t upload: ${error.message}`);
            documents.push({ path, name: file.name, type: file.type, size: file.size });
        }
        await apiPost('/api/pharmacy/reapply', { pharmacyData, documents });
        await loadIdentity(user);
    }, [user, loadIdentity]);

    const resetPassword = useCallback((email) =>
        apiPost('/api/auth/reset-password', { email: normalizeEmail(email) }, { auth: false }), []);

    const updatePassword = useCallback(async (password) => {
        const { data, error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        return data;
    }, []);

    const createAdminAccount = useCallback((email, password, fullName) =>
        apiPost('/api/admin/create-account', { email, password, fullName }), []);

    const setUserRole = useCallback((userId, role) =>
        apiPost(`/api/admin/users/${userId}/role`, { role }), []);

    const signOut = useCallback(async () => {
        await supabase.auth.signOut();
        setUser(null);
        setProfile(null);
        setPharmacy(null);
    }, []);

    const updateProfile = useCallback(async (updates) => {
        if (!user) throw new Error('You must be signed in.');
        const allowed = Object.fromEntries(
            Object.entries(updates).filter(([key]) => PROFILE_EDITABLE_FIELDS.includes(key))
        );

        const { error } = await supabase
            .from('profiles')
            .update({ ...allowed, updated_at: new Date().toISOString() })
            .eq('id', user.id);
        if (error) throw error;

        if (pharmacy && allowed.full_name) {
            const { error: pharmacyError } = await supabase
                .from('pharmacies')
                .update({ name: allowed.full_name })
                .eq('id', pharmacy.id);
            if (pharmacyError) console.error('Pharmacy name sync failed:', pharmacyError);
        }

        await loadIdentity(user);
    }, [user, pharmacy, loadIdentity]);

    const uploadAvatar = useCallback(async (file) => {
        if (!user) throw new Error('You must be signed in.');
        const extension = file.name.split('.').pop();
        const path = `${user.id}/${Date.now()}.${extension}`;

        const { error } = await supabase.storage.from('profiles').upload(path, file, { upsert: true });
        if (error) throw error;

        const { data: { publicUrl } } = supabase.storage.from('profiles').getPublicUrl(path);
        await updateProfile({ avatar_url: publicUrl });
        return publicUrl;
    }, [user, updateProfile]);

    /**
     * @param {File[]} files
     * @param {string} [notes]
     * @param {{ prescriberName?: string, issuedOn?: string }} [details] what the customer can read off the paper; the pharmacist confirms it
     */
    const uploadPrescriptions = useCallback(async (files, notes = '', details = {}) => {
        if (!user) throw new Error('You must be logged in to upload prescriptions');

        const paths = [];
        for (const file of files || []) {
            const extension = file.name.split('.').pop();
            const path = `${user.id}/${Date.now()}_${Math.random().toString(36).slice(2, 9)}.${extension}`;
            const { error } = await supabase.storage.from('prescriptions').upload(path, file);
            if (error) throw error;
            paths.push(path);
        }

        const { data, error } = await supabase
            .from('prescriptions')
            .insert([{
                customer_id: user.id,
                image_urls: paths.join(','),
                notes,
                status: 'pending',
                prescriber_name: details.prescriberName?.trim() || null,
                issued_on: details.issuedOn || null,
            }])
            .select()
            .single();
        if (error) throw error;
        return data;
    }, [user]);

    const fetchPrescriptions = useCallback(async () => {
        if (!user) return [];
        const { data, error } = await supabase
            .from('prescriptions')
            .select(`*, ${PRESCRIPTION_ITEMS}`)
            .eq('customer_id', user.id)
            .order('created_at', { ascending: false });
        if (error) {
            console.error('Fetch prescriptions error:', error);
            return [];
        }
        return withSignedUrls(data);
    }, [user]);

    /**
     * Prescriptions a pharmacy or admin may see: the review queue, their own reviews, and
     * those behind their orders (RLS decides). Files are not included; open them with
     * getPrescriptionFiles, which logs the access.
     */
    const fetchAllPrescriptions = useCallback(async () => {
        if (!user || !['pharmacy', 'admin'].includes(profile?.role)) return [];
        const { data, error } = await supabase
            .from('prescriptions')
            .select(`*, customer:profiles!prescriptions_customer_id_fkey(id, full_name, email), ${PRESCRIPTION_ITEMS}`)
            .order('created_at', { ascending: false });
        if (error) {
            console.error('Fetch all prescriptions error:', error);
            return [];
        }
        return data || [];
    }, [user, profile?.role]);

    /** Short-lived links to a prescription's files, issued (and logged) by the server. */
    const getPrescriptionFiles = useCallback((prescriptionId) =>
        apiGet(`/api/prescriptions/${prescriptionId}/files`).then((result) => result.files || []), []);

    const exportMyData = useCallback(() => apiGet('/api/account/export'), []);

    const deleteMyAccount = useCallback(async (password, confirmation) => {
        await apiPost('/api/account/delete', { password, confirmation });
        await supabase.auth.signOut().catch(() => {});
        setUser(null);
        setProfile(null);
        setPharmacy(null);
    }, []);

    const refreshProfile = useCallback(() => (user ? loadIdentity(user) : Promise.resolve(null)), [user, loadIdentity]);

    const value = useMemo(() => ({
        user,
        profile,
        pharmacy,
        loading,
        isRecoverySession,
        signIn,
        signUpCustomer,
        signUpPharmacy,
        resetPassword,
        updatePassword,
        signOut,
        updateProfile,
        uploadAvatar,
        uploadPrescriptions,
        fetchPrescriptions,
        fetchAllPrescriptions,
        getPrescriptionFiles,
        resubmitPharmacyApplication,
        exportMyData,
        deleteMyAccount,
        createAdminAccount,
        setUserRole,
        refreshProfile,
    }), [
        user, profile, pharmacy, loading, isRecoverySession, signIn, signUpCustomer, signUpPharmacy,
        resetPassword, updatePassword, signOut, updateProfile, uploadAvatar, uploadPrescriptions,
        fetchPrescriptions, fetchAllPrescriptions, getPrescriptionFiles, resubmitPharmacyApplication, exportMyData, deleteMyAccount,
        createAdminAccount, setUserRole, refreshProfile,
    ]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
