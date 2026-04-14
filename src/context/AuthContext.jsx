import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext({});

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);

    const buildFallbackProfile = (authUser, overrides = {}) => {
        if (!authUser) return null;

        const metadata = authUser.user_metadata || {};
        const derivedName =
            metadata.full_name ||
            metadata.name ||
            authUser.email?.split('@')[0] ||
            'User';

        return {
            id: authUser.id,
            email: authUser.email,
            full_name: derivedName,
            role: metadata.role || 'customer',
            ...overrides
        };
    };

    useEffect(() => {
        let mounted = true;
        let authBootstrapTimeout;

        const bootstrapAuth = async (currentUser) => {
            if (!mounted) return;

            setUser(currentUser);

            if (!currentUser) {
                setProfile(null);
                setLoading(false);
                return;
            }

            await fetchProfile(currentUser.id, currentUser);

            if (mounted) {
                setLoading(false);
            }
        };

        const initAuth = async () => {
            try {
                const { data: { session } } = await supabase.auth.getSession();
                await bootstrapAuth(session?.user ?? null);
            } catch (err) {
                console.error("AuthContext: Init error", err);
                if (mounted) {
                    setUser(null);
                    setProfile(null);
                    setLoading(false);
                }
            }
        };

        authBootstrapTimeout = window.setTimeout(() => {
            if (mounted) {
                setLoading(false);
            }
        }, 5000);

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            const currentUser = session?.user ?? null;

            window.setTimeout(() => {
                void bootstrapAuth(currentUser);
            }, 0);
        });

        void initAuth();

        return () => {
            mounted = false;
            window.clearTimeout(authBootstrapTimeout);
            subscription.unsubscribe();
        };
    }, []);

    const resolvePrescriptionUrls = async (imageUrls) => {
        if (!imageUrls) return '';

        const rawEntries = imageUrls
            .split(',')
            .map((entry) => entry.trim())
            .filter(Boolean);

        if (rawEntries.length === 0) return '';

        const signedEntries = await Promise.all(rawEntries.map(async (entry) => {
            if (entry.startsWith('http://') || entry.startsWith('https://')) {
                return entry;
            }

            const { data, error } = await supabase.storage
                .from('prescriptions')
                .createSignedUrl(entry, 60 * 60);

            if (error) {
                console.error('Signed URL error:', error);
                return '';
            }

            return data?.signedUrl || '';
        }));

        return signedEntries.filter(Boolean).join(',');
    };

    const fetchProfile = async (userId, authUserOverride = null) => {
        if (!userId) return null;

        try {
            const authUser = authUserOverride || (await supabase.auth.getUser()).data.user;

            const [profileRes, pharmacyRes] = await Promise.all([
                supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
                supabase.from('pharmacies').select('*').eq('user_id', userId).maybeSingle()
            ]);

            if (profileRes.error) throw profileRes.error;
            if (pharmacyRes.error) throw pharmacyRes.error;

            const { data: profileData } = profileRes;
            const { data: pharmacyData } = pharmacyRes;
            const metaRole = authUser?.user_metadata?.role;

            let mergedProfile = buildFallbackProfile(authUser, {
                role: profileData?.role || metaRole || 'customer'
            });

            if (profileData) {
                mergedProfile = { ...mergedProfile, ...profileData };
            }

            if (pharmacyData) {
                // If it's a pharmacy, we merge pharmacy details
                // We keep 'pharmacy' role and use pharmacy name as fallback if full_name is missing
                mergedProfile = {
                    ...mergedProfile,
                    ...pharmacyData,
                    role: 'pharmacy',
                    // Preserve the identity fields from profiles if they exist
                    full_name: profileData?.full_name || pharmacyData.name,
                    avatar_url: profileData?.avatar_url || mergedProfile.avatar_url
                };
            }

            setProfile(mergedProfile);
            return mergedProfile;
        } catch (error) {
            console.error('AuthContext: Profile fetch error', error);
            const fallbackProfile = buildFallbackProfile(authUserOverride, { id: userId });
            setProfile(fallbackProfile);
            return fallbackProfile;
        }
    };

    const signIn = async (email, password) => {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return data;
    };

    const signUpCustomer = async (email, password, fullName) => {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: { data: { full_name: fullName, role: 'customer' } }
        });
        if (error) throw error;
        return data;
    };

    const signUpPharmacy = async (email, password, pharmacyData, files) => {
        const { data: authData, error: authError } = await supabase.auth.signUp({
            email,
            password,
            options: { data: { role: 'pharmacy', full_name: pharmacyData.pharmacyName } }
        });

        if (authError) throw authError;
        if (!authData.user) return authData;

        const userId = authData.user.id;

        // Upload documents
        const documentPaths = [];
        if (files && files.length > 0) {
            for (const file of files) {
                const fileExt = file.name.split('.').pop();
                const fileName = `${userId}/${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
                const { error: uploadError } = await supabase.storage
                    .from('pharmacy-docs')
                    .upload(fileName, file);

                if (!uploadError) {
                    documentPaths.push(fileName);
                }
            }
        }

        const { error: dbError } = await supabase.from('pharmacies').insert([{
            user_id: userId,
            name: pharmacyData.pharmacyName,
            license_number: pharmacyData.licenseNumber,
            address: pharmacyData.address,
            phone: pharmacyData.phone,
            email: email,
            status: 'pending',
            documents_url: documentPaths.join(',')
        }]);

        if (dbError) {
            console.error("Pharmacy registration DB error:", dbError);
            throw dbError;
        }

        return authData;
    };

    const createAdminAccount = async (email, password, fullName, role = 'admin') => {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) {
            throw new Error('Your session expired. Please sign in again.');
        }

        const response = await fetch('/api/admin/create-account', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session.access_token}`
            },
            body: JSON.stringify({
                email,
                password,
                fullName,
                role
            })
        });

        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.message || 'Failed to create admin account');
        }

        return result;
    };

    const signOut = async () => {
        await supabase.auth.signOut();
        setUser(null);
        setProfile(null);
    };

    const updateProfile = async (updates) => {
        // 1. Update profiles table (Primary source for identity)
        const { error: profileError } = await supabase
            .from('profiles')
            .update(updates)
            .eq('id', user.id);

        if (profileError) throw profileError;

        // 2. If pharmacy, sync name if full_name changed
        if (profile?.role === 'pharmacy' && updates.full_name) {
            const { error: pharmError } = await supabase
                .from('pharmacies')
                .update({ name: updates.full_name })
                .eq('user_id', user.id);

            if (pharmError) console.error("Sync to pharmacies table failed:", pharmError);
        }

        await fetchProfile(user.id);
    };

    const uploadAvatar = async (file) => {
        const fileExt = file.name.split('.').pop();
        const fileName = `${user.id}/${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
            .from('profiles')
            .upload(fileName, file, { upsert: true });

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
            .from('profiles')
            .getPublicUrl(fileName);

        await updateProfile({ avatar_url: publicUrl });
        return publicUrl;
    };

    const uploadPrescriptions = async (files, notes = '') => {
        if (!user) throw new Error('You must be logged in to upload prescriptions');

        const documentPaths = [];
        if (files && files.length > 0) {
            for (const file of files) {
                const fileExt = file.name.split('.').pop();
                const fileName = `${user.id}/${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
                const { error: uploadError } = await supabase.storage
                    .from('prescriptions')
                    .upload(fileName, file);

                if (uploadError) {
                    console.error("Prescription upload error:", uploadError);
                    throw uploadError;
                }

                documentPaths.push(fileName);
            }
        }

        const { data, error: dbError } = await supabase.from('prescriptions').insert([{
            customer_id: user.id,
            image_urls: documentPaths.join(','),
            notes: notes,
            status: 'pending'
        }]).select();

        if (dbError) {
            console.error("Prescription DB error:", dbError);
            throw dbError;
        }

        return data[0];
    };

    const fetchPrescriptions = async () => {
        if (!user) return [];
        const { data, error } = await supabase
            .from('prescriptions')
            .select('*')
            .eq('customer_id', user.id)
            .order('created_at', { ascending: false });

        if (error) {
            console.error("Fetch prescriptions error:", error);
            return [];
        }

        return Promise.all((data || []).map(async (prescription) => ({
            ...prescription,
            image_urls: await resolvePrescriptionUrls(prescription.image_urls)
        })));
    };

    const fetchAllPrescriptions = async () => {
        if (!user || profile?.role !== 'pharmacy') return [];
        const { data, error } = await supabase
            .from('prescriptions')
            .select(`
                *,
                customer:profiles(id, full_name, email)
            `)
            .order('created_at', { ascending: false });

        if (error) {
            console.error("Fetch all prescriptions error:", error);
            return [];
        }

        return Promise.all((data || []).map(async (prescription) => ({
            ...prescription,
            image_urls: await resolvePrescriptionUrls(prescription.image_urls)
        })));
    };

    const updatePrescriptionStatus = async (prescriptionId, status, pharmacyNotes = '') => {
        const { data, error } = await supabase
            .from('prescriptions')
            .update({ status, pharmacist_notes: pharmacyNotes, verified_by: user?.id || null })
            .eq('id', prescriptionId)
            .select();

        if (error) throw error;
        return data[0];
    };

    const value = {
        user,
        profile,
        loading,
        signIn,
        signUpCustomer,
        signUpPharmacy,
        signOut,
        updateProfile,
        uploadAvatar,
        uploadPrescriptions,
        fetchPrescriptions,
        fetchAllPrescriptions,
        updatePrescriptionStatus,
        createAdminAccount,
        refreshProfile: () => user && fetchProfile(user.id)
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
