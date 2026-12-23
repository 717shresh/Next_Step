import { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useCtl } from '../../app/context';
import { modal } from '../../ui/modal';

type Mode = 'signin' | 'signup' | 'confirm' | 'forgot' | 'forgotSent';

/** Sign in with email and password. */
export function SignInSheet() {
    const { showSignIn, setShowSignIn, passwordRecovery, setPasswordRecovery, signInPassword, signUpPassword, resetPassword, updatePassword } = useCtl();
    const [mode, setMode] = useState<Mode>('signin');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPw, setShowPw] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    if (!showSignIn)
        return null;
    const go = (m: Mode) => { setMode(m); setError(''); };
    const close = () => { setShowSignIn(false); setPasswordRecovery(false); go('signin'); setPassword(''); };
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    const run = async (f: () => Promise<string | null | undefined>) => {
        setBusy(true); setError('');
        const err = await f();
        setBusy(false);
        if (err) setError(err);
    };
    const err = error && <p className="form-error" role="alert">{error}</p>;
    const emailField = <><label htmlFor="signin-email">Email</label><input id="signin-email" className="first-input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></>;
    const pwField = (label: string, auto: string) => <><label htmlFor="signin-password">{label}</label><div className="pw-wrap"><input id="signin-password" className="first-input" type={showPw ? 'text' : 'password'} autoComplete={auto} value={password} onChange={e => setPassword(e.target.value)} placeholder={auto === 'new-password' ? 'At least 8 characters' : 'Your password'} minLength={auto === 'new-password' ? 8 : undefined}/><button type="button" className="pw-toggle" onClick={() => setShowPw(v => !v)} aria-label={showPw ? 'Hide password' : 'Show password'}>{showPw ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></>;
    const back = <button type="button" className="text-link back-link" onClick={() => go('signin')}><ArrowLeft size={14}/> Back to sign in</button>;

    if (passwordRecovery)
        return modal('Choose a new password', <form className="signin" onSubmit={e => { e.preventDefault(); run(() => updatePassword(password)); }}>
            <p className="muted">You opened a reset link. Pick a new password for your account.</p>
            {pwField('New password', 'new-password')}{err}
            <button className="primary full" type="submit" disabled={busy || password.length < 8}>{busy ? 'Saving…' : 'Save new password'}</button></form>, close);
    if (mode === 'confirm')
        return modal('Confirm your email', <div className="signin"><p className="muted">We sent a link to <b>{email.trim()}</b>. Open it to confirm your account; you’ll be signed in and your tasks will sync. It can take a minute, and might land in spam.</p><button className="primary full" onClick={() => go('signin')}>I’ve confirmed, sign in</button></div>, close);
    if (mode === 'forgot' || mode === 'forgotSent')
        return modal('Reset your password', mode === 'forgotSent'
            ? <div className="signin"><p className="muted">If there’s an account for <b>{email.trim()}</b>, we’ve emailed a link to choose a new password.</p>{back}</div>
            : <form className="signin" onSubmit={e => { e.preventDefault(); run(async () => { const r = await resetPassword(email.trim()); if (!r) go('forgotSent'); return r; }); }}>
                <p className="muted">We’ll email you a link to choose a new password.</p>{emailField}{err}
                <button className="primary full" type="submit" disabled={busy || !validEmail}>{busy ? 'Sending…' : 'Send reset link'}</button>{back}</form>, close);
    const signup = mode === 'signup';
    return modal(signup ? 'Create your account' : 'Sign in', <div className="signin">
        <p className="muted">Keep your tasks safe and use them on your phone and laptop. Your tasks on this device come with you.</p>
        <div className="segmented auth-tabs" role="tablist"><button type="button" role="tab" aria-selected={!signup} className={!signup ? 'active' : ''} onClick={() => go('signin')}>Sign in</button><button type="button" role="tab" aria-selected={signup} className={signup ? 'active' : ''} onClick={() => go('signup')}>Create account</button></div>
        <form onSubmit={e => { e.preventDefault(); if (!validEmail) return; run(async () => {
            if (!signup) return signInPassword(email.trim(), password);
            const r = await signUpPassword(email.trim(), password);
            if (r.confirm) go('confirm');
            return r.error;
        }); }}>
            {emailField}{pwField('Password', signup ? 'new-password' : 'current-password')}{err}
            <button className="primary full" type="submit" disabled={busy || !validEmail || (signup ? password.length < 8 : !password)}>{busy ? (signup ? 'Creating…' : 'Signing in…') : signup ? 'Create account' : 'Sign in'}</button>
        </form>
        <div className="signin-links">{!signup && <button type="button" className="text-link" onClick={() => go('forgot')}>Forgot password?</button>}</div>
        <p className="fine">Without an account everything still works; it just stays on this device.</p>
    </div>, close);
}

/** Shown on /auth/callback while Supabase finishes signing in from an email link. */
export function AuthCallback() {
    const { user, navigate } = useCtl();
    const [slow, setSlow] = useState(false);
    useEffect(() => { const t = window.setTimeout(() => setSlow(true), 8000); return () => clearTimeout(t); }, []);
    useEffect(() => { if (user) navigate('/', { replace: true }); }, [user]);
    return <section className="first-run ob ob-welcome"><h1>Signing you in…</h1>{slow && <><p className="subhead">This is taking longer than usual.</p><button className="primary full" onClick={() => navigate('/', { replace: true })}>Continue without signing in</button></>}</section>;
}
