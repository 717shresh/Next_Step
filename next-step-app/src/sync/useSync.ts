import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type { State } from '../types';
import { authEnabled, authRedirect, supabase } from '../lib/supabase';
import { API_BASE } from '../lib/constants';
import { hasProfile } from '../lib/profile';
import { useAppStore } from '../store/appStore';
import { clearStoredState, emptyProfile, hasStoredState, initialState } from '../store/state';
import { applyRemote, deletedRow, mergeTasks, toRow, type TaskRow } from './merge';

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'offline' | 'error';

// What still has to be sent, kept in localStorage so nothing is lost if the tab closes offline.
type Meta = { owner: string; queue: string[]; profileDirty: boolean; profileAt: number; lastSync: number };
const META = 'next-step-sync';
const readMeta = (): Meta => {
    try {
        return { owner: '', queue: [], profileDirty: false, profileAt: 0, lastSync: 0, ...JSON.parse(localStorage.getItem(META) || '{}') };
    }
    catch {
        return { owner: '', queue: [], profileDirty: false, profileAt: 0, lastSync: 0 };
    }
};
const writeMeta = (m: Meta) => localStorage.setItem(META, JSON.stringify(m));

// Changes that came from the account must not be queued to be sent back.
let applyingRemote = false;
const applyFromAccount = (next: State) => {
    applyingRemote = true;
    try {
        useAppStore.setState({ state: next });
    }
    finally {
        applyingRemote = false;
    }
};

const profileData = (s: State) => ({ profile: s.profile, buddyName: s.buddyName, mode: s.mode });

export function useSync({ firstRun, setFirstRun, notify }: { firstRun: boolean; setFirstRun: (v: boolean) => void; notify: (m: string) => void }) {
    const [user, setUser] = useState<User | null>(null);
    const [status, setStatus] = useState<SyncStatus>('off');
    const [lastSync, setLastSync] = useState(() => readMeta().lastSync);
    const [showSignIn, setShowSignIn] = useState(false);
    // True after the person opens a password-reset link: the sign-in sheet asks for a new password.
    const [passwordRecovery, setPasswordRecovery] = useState(false);
    const userRef = useRef<User | null>(null);
    const firstRunRef = useRef(firstRun);
    firstRunRef.current = firstRun;
    // Held in refs so the auth listener is set up once, not on every render.
    const cb = useRef({ setFirstRun, notify });
    cb.current = { setFirstRun, notify };
    const say = (m: string) => cb.current.notify(m);
    const retry = useRef({ timer: 0, delay: 2000 });
    const flushTimer = useRef(0);
    const lastPull = useRef(0);

    const markSynced = () => {
        const m = readMeta();
        m.lastSync = Date.now();
        writeMeta(m);
        setLastSync(m.lastSync);
        setStatus('synced');
        retry.current.delay = 2000;
    };
    const failed = (again: () => void) => {
        setStatus(navigator.onLine ? 'error' : 'offline');
        clearTimeout(retry.current.timer);
        retry.current.timer = window.setTimeout(again, retry.current.delay);
        retry.current.delay = Math.min(60000, retry.current.delay * 2);
    };

    /** Send everything queued. Safe to call any time; does nothing for guests. */
    const flush = useCallback(async (): Promise<boolean> => {
        const u = userRef.current;
        if (!supabase || !u)
            return false;
        if (!navigator.onLine) {
            setStatus('offline');
            return false;
        }
        const m = readMeta();
        const s = useAppStore.getState().state;
        const ids = [...new Set(m.queue)];
        if (!ids.length && !m.profileDirty) {
            setStatus('synced');
            return true;
        }
        setStatus('syncing');
        const rows: TaskRow[] = ids.flatMap(id => {
            const t = s.tasks.find(x => x.id === id);
            return t ? [toRow(t)] : s.tombstones[id] !== undefined ? [deletedRow(id, s.tombstones[id])] : [];
        });
        try {
            if (rows.length) {
                const { error } = await supabase.from('tasks').upsert(rows.map(r => ({ ...r, user_id: u.id })), { onConflict: 'user_id,id' });
                if (error)
                    throw error;
            }
            const profileAt = Date.now();
            if (m.profileDirty) {
                const { error } = await supabase.from('profiles').upsert({ user_id: u.id, data: profileData(s), updated_at: profileAt });
                if (error)
                    throw error;
            }
            // Only clear what was sent; anything queued meanwhile stays for the next round.
            const after = readMeta();
            after.queue = after.queue.filter(id => !ids.includes(id));
            if (m.profileDirty) {
                after.profileDirty = false;
                after.profileAt = profileAt;
            }
            writeMeta(after);
            markSynced();
            if (after.queue.length || after.profileDirty)
                scheduleFlush();
            return true;
        }
        catch {
            failed(() => flush());
            return false;
        }
    }, []);
    const scheduleFlush = () => {
        clearTimeout(flushTimer.current);
        flushTimer.current = window.setTimeout(() => flush(), 1500);
    };

    /** Bring in changes made on other devices. */
    const pull = useCallback(async (force = false) => {
        const u = userRef.current;
        if (!supabase || !u || !navigator.onLine || (!force && Date.now() - lastPull.current < 15000))
            return;
        lastPull.current = Date.now();
        try {
            const [{ data: rows, error }, { data: prof }] = await Promise.all([
                supabase.from('tasks').select('id,data,updated_at,deleted').eq('user_id', u.id),
                supabase.from('profiles').select('data,updated_at').eq('user_id', u.id).maybeSingle(),
            ]);
            if (error)
                throw error;
            const s = useAppStore.getState().state;
            const { tasks, changed } = applyRemote(s.tasks, (rows || []) as TaskRow[]);
            const m = readMeta();
            const takeProfile = prof && prof.updated_at > m.profileAt && !m.profileDirty;
            if (changed || takeProfile)
                applyFromAccount({ ...s, tasks, ...(takeProfile ? { ...prof!.data, profile: { ...emptyProfile(), ...prof!.data.profile } } : {}) });
            if (takeProfile) {
                m.profileAt = prof!.updated_at;
                writeMeta(m);
            }
            markSynced();
        }
        catch {
            setStatus(navigator.onLine ? 'error' : 'offline');
        }
    }, []);

    /** First time this account is used on this device: merge, upload, download. */
    const connect = useCallback(async (u: User) => {
        if (!supabase)
            return;
        userRef.current = u;
        setUser(u);
        const m = readMeta();
        if (m.owner === u.id) {
            await flush();
            await pull(true);
            return;
        }
        setStatus('syncing');
        try {
            const [{ data: rows, error }, { data: prof, error: pErr }] = await Promise.all([
                supabase.from('tasks').select('id,data,updated_at,deleted').eq('user_id', u.id),
                supabase.from('profiles').select('data,updated_at').eq('user_id', u.id).maybeSingle(),
            ]);
            if (error || pErr)
                throw error || pErr;
            const s = useAppStore.getState().state;
            // A brand-new device (still on the welcome screen) only has sample tasks: never upload those.
            // Data left by a different account is not merged into this one either.
            const fresh = firstRunRef.current || !hasStoredState();
            const foreign = !!m.owner && m.owner !== u.id;
            const base: State = fresh || foreign ? { ...initialState(), tasks: [], events: [] } : s;
            const { tasks, push } = mergeTasks(base.tasks, base.tombstones, (rows || []) as TaskRow[]);
            if (push.length) {
                const { error: upErr } = await supabase.from('tasks').upsert(push.map(r => ({ ...r, user_id: u.id })), { onConflict: 'user_id,id' });
                if (upErr)
                    throw upErr;
            }
            const remoteProfile = prof?.data as ReturnType<typeof profileData> | undefined;
            const useRemoteProfile = !!remoteProfile && (fresh || foreign || !hasProfile(s.profile));
            let next: State = { ...base, tasks };
            if (useRemoteProfile)
                next = { ...next, buddyName: remoteProfile!.buddyName || next.buddyName, mode: remoteProfile!.mode || next.mode, profile: { ...emptyProfile(), ...remoteProfile!.profile } };
            if (fresh && !next.profile.onboardedAt)
                next = { ...next, profile: { ...next.profile, onboardedAt: Date.now() } };
            const profileAt = Date.now();
            if (!useRemoteProfile) {
                const { error: prErr } = await supabase.from('profiles').upsert({ user_id: u.id, data: profileData(next), updated_at: profileAt });
                if (prErr)
                    throw prErr;
            }
            applyFromAccount(next);
            writeMeta({ owner: u.id, queue: [], profileDirty: false, profileAt: useRemoteProfile ? prof!.updated_at : profileAt, lastSync: Date.now() });
            if (fresh)
                cb.current.setFirstRun(false);
            markSynced();
            const n = tasks.length;
            say(fresh || foreign ? `Signed in. ${n ? `${n} task${n === 1 ? '' : 's'} loaded.` : 'Your tasks will be saved to your account.'}` : `Signed in. Your tasks are saved to your account.`);
        }
        catch {
            setStatus('error');
            say('Signed in, but syncing failed. Your tasks are safe on this device; we’ll keep trying.');
            failed(() => connect(u));
        }
    }, [flush, pull]);

    // Queue every local change for upload.
    useEffect(() => useAppStore.subscribe((cur, prev) => {
        if (applyingRemote || !userRef.current || cur.state === prev.state)
            return;
        const m = readMeta();
        if (m.owner !== userRef.current.id)
            return;
        const before = new Map(prev.state.tasks.map(t => [t.id, t]));
        const changed = cur.state.tasks.filter(t => before.get(t.id) !== t).map(t => t.id);
        const deleted = Object.keys(cur.state.tombstones).filter(id => cur.state.tombstones[id] !== prev.state.tombstones[id]);
        const profileChanged = cur.state.profile !== prev.state.profile || cur.state.buddyName !== prev.state.buddyName || cur.state.mode !== prev.state.mode;
        if (!changed.length && !deleted.length && !profileChanged)
            return;
        m.queue = [...new Set([...m.queue, ...changed, ...deleted])];
        m.profileDirty = m.profileDirty || profileChanged;
        writeMeta(m);
        scheduleFlush();
    }), []);

    // Session start, sign-in and sign-out.
    useEffect(() => {
        if (!supabase)
            return;
        const params = new URLSearchParams(window.location.search + window.location.hash.replace(/^#/, '&'));
        const authError = params.get('error_description');
        if (authError)
            say(`Sign-in didn’t work: ${authError}. You can keep using the app as a guest.`);
        const { data } = supabase.auth.onAuthStateChange((event, session) => {
            const u = session?.user || null;
            if (event === 'PASSWORD_RECOVERY') {
                setPasswordRecovery(true);
                setShowSignIn(true);
            }
            // Supabase advises not to await its own calls inside this callback.
            window.setTimeout(() => {
                if (u && userRef.current?.id !== u.id)
                    connect(u);
                else if (!u && event === 'SIGNED_OUT') {
                    userRef.current = null;
                    setUser(null);
                    setStatus('off');
                }
            }, 0);
        });
        return () => data.subscription.unsubscribe();
    }, [connect]);

    // Catch up when the app comes back into view, every minute while open, and when back online.
    useEffect(() => {
        if (!supabase)
            return;
        const onVisible = () => { if (document.visibilityState === 'visible') { flush(); pull(); } };
        const onOnline = () => { flush(); pull(true); };
        const onOffline = () => { if (userRef.current) setStatus('offline'); };
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('focus', onVisible);
        window.addEventListener('online', onOnline);
        window.addEventListener('offline', onOffline);
        const iv = window.setInterval(() => { if (document.visibilityState === 'visible') pull(); }, 60000);
        return () => { document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('focus', onVisible); window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOffline); clearInterval(iv); };
    }, [flush, pull]);

    // ---- Actions ----
    const signInGoogle = async () => {
        if (!supabase)
            return;
        const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: authRedirect() } });
        if (error)
            say(`Google sign-in didn’t start: ${error.message}`);
    };
    const friendly = (m: string) => /invalid login credentials/i.test(m) ? 'That email and password don’t match. Try again, or reset your password.'
        : /email not confirmed/i.test(m) ? 'Please confirm your email first: open the link we sent you, then sign in.'
            : /already registered|already been registered/i.test(m) ? 'There’s already an account with this email. Sign in instead.'
                : /rate|seconds|too many/i.test(m) ? 'Too many tries. Please wait a minute and try again.'
                    : /password/i.test(m) && /least|short|weak/i.test(m) ? 'Please choose a longer password (at least 8 characters).' : m;
    const signInPassword = async (email: string, password: string): Promise<string | null> => {
        if (!supabase)
            return 'Accounts are not set up.';
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error)
            return friendly(error.message);
        setShowSignIn(false);
        return null;
    };
    /** Returns 'confirm' when the account was created but the email must be confirmed first. */
    const signUpPassword = async (email: string, password: string): Promise<{ error?: string; confirm?: boolean }> => {
        if (!supabase)
            return { error: 'Accounts are not set up.' };
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: authRedirect() } });
        if (error)
            return { error: friendly(error.message) };
        // Supabase hides whether an email is already registered: an existing account comes back with no identities.
        if (data.user && !data.user.identities?.length)
            return { error: 'There’s already an account with this email. Sign in instead.' };
        if (!data.session)
            return { confirm: true };
        setShowSignIn(false);
        return {};
    };
    const resetPassword = async (email: string): Promise<string | null> => {
        if (!supabase)
            return 'Accounts are not set up.';
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: authRedirect() });
        return error ? friendly(error.message) : null;
    };
    const updatePassword = async (password: string): Promise<string | null> => {
        if (!supabase)
            return 'Accounts are not set up.';
        const { error } = await supabase.auth.updateUser({ password });
        if (error)
            return friendly(error.message);
        setPasswordRecovery(false);
        setShowSignIn(false);
        say('Password changed. You’re signed in.');
        return null;
    };
    const sendCode = async (email: string): Promise<string | null> => {
        if (!supabase)
            return 'Accounts are not set up.';
        const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: authRedirect() } });
        return error ? (/rate|seconds/i.test(error.message) ? 'Please wait a minute before asking for another code.' : error.message) : null;
    };
    const verifyCode = async (email: string, token: string): Promise<string | null> => {
        if (!supabase)
            return 'Accounts are not set up.';
        const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
        if (error)
            return /expired|invalid/i.test(error.message) ? 'That code didn’t work. Check it, or ask for a new one.' : error.message;
        setShowSignIn(false);
        return null;
    };
    /** Signing out removes this account's tasks from this device; they stay in the account. */
    const signOut = async () => {
        if (!supabase)
            return;
        const pending = readMeta();
        if ((pending.queue.length || pending.profileDirty) && !(await flush()) && !confirm('Some changes haven’t reached your account yet (you seem to be offline). Sign out anyway and lose them?'))
            return;
        await supabase.auth.signOut({ scope: 'local' });
        localStorage.removeItem(META);
        clearStoredState();
        window.location.assign(import.meta.env.BASE_URL);
    };
    const deleteAccount = async () => {
        if (!supabase || !userRef.current)
            return;
        const typed = prompt('This permanently deletes your account and every task saved in it. It cannot be undone.\n\nType DELETE to confirm.');
        if (typed?.trim() !== 'DELETE')
            return;
        const { data } = await supabase.auth.getSession();
        try {
            const res = await fetch(`${API_BASE}/api/delete-account`, { method: 'POST', headers: { Authorization: `Bearer ${data.session?.access_token || ''}` } });
            if (!res.ok)
                throw new Error((await res.json().catch(() => ({}))).error || 'Delete failed');
        }
        catch (e) {
            say(`Couldn’t delete the account: ${e instanceof Error ? e.message : 'please try again'}.`);
            return;
        }
        await supabase.auth.signOut({ scope: 'local' });
        localStorage.removeItem(META);
        clearStoredState();
        window.location.assign(import.meta.env.BASE_URL);
    };

    return { authEnabled, user, syncStatus: status, lastSync, showSignIn, setShowSignIn, passwordRecovery, setPasswordRecovery, signInGoogle, signInPassword, signUpPassword, resetPassword, updatePassword, sendCode, verifyCode, signOut, deleteAccount, syncNow: () => { flush(); pull(true); } };
}
