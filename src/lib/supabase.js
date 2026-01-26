
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
    console.error('Missing Supabase environment variables. Please check your .env.local file.');
}

// Prevent crash if variables are missing
export const supabase = (supabaseUrl && supabaseAnonKey)
    ? createClient(supabaseUrl, supabaseAnonKey)
    : {
        auth: {
            signInWithPassword: () => Promise.reject(new Error('Supabase URL/Key missing. Check console.')),
            signUp: () => Promise.reject(new Error('Supabase URL/Key missing. Check console.')),
            signOut: () => Promise.resolve(),
        },
        from: () => ({
            select: () => ({ error: { message: 'Supabase URL/Key missing. Check console.' } }),
            insert: () => ({ error: { message: 'Supabase URL/Key missing. Check console.' } }),
            update: () => ({ error: { message: 'Supabase URL/Key missing. Check console.' } }),
        }),
        storage: {
            from: () => ({
                upload: () => ({ error: { message: 'Supabase URL/Key missing. Check console.' } }),
                getPublicUrl: () => ({ data: { publicUrl: '' } })
            })
        }
    };
