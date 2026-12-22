import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Accounts are optional. Without these two settings the app is guest-only and hides sign-in.
// Both are public by design (the key is the "anon"/"publishable" key); row-level security
// in the database is what keeps each person's data private.
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const supabase: SupabaseClient | null = url && key
    ? createClient(url, key, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'next-step-auth' } })
    : null;
export const authEnabled = !!supabase;
export const authRedirect = () => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}/auth/callback`;
