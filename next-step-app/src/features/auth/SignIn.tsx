import { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Mail } from 'lucide-react';
import { useCtl } from '../../app/context';
import { modal } from '../../ui/modal';

const GoogleMark = () => <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>;

type Mode = 'signin' | 'signup' | 'confirm' | 'forgot' | 'forgotSent' | 'code' | 'codeSent';

/** Sign in with Google, email + password, or a one-time email code. */
export function SignInSheet() {
    const { showSignIn, setShowSignIn, passwordRecovery, setPasswordRecovery, signInGoogle, signInPassword, signUpPassword, resetPassword, updatePassword, sendCode, verifyCode } = useCtl();
    const [mode, setMode] = useState<Mode>('signin');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPw, setShowPw] = useState(false);
    const [code, setCode] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    if (!showSignIn)
        return null;
    const go = (m: Mode) => { setMode(m); setError(''); setCode(''); };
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
    if (mode === 'code' || mode === 'codeSent')
        return modal(mode === 'codeSent' ? 'Check your email' : 'Sign in with a code', mode === 'codeSent'
            ? <form className="signin" onSubmit={e => { e.preventDefault(); run(() => verifyCode(email.trim(), code.trim())); }}>
                <p className="muted">We sent a code to <b>{email.trim()}</b>. It can take a minute. You can also tap the link in that email.</p>
                <label htmlFor="otp">Code</label>
                <input id="otp" className="first-input code-input" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={10} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="123456"/>{err}
                <button className="primary full" type="submit" disabled={busy || code.length < 6}>{busy ? 'Checking…' : 'Sign in'}</button>
                <div className="signin-links"><button type="button" className="text-link" onClick={() => go('code')}><ArrowLeft size={14}/> Different email</button><button type="button" className="text-link" disabled={busy} onClick={() => run(() => sendCode(email.trim()))}>Send a new code</button></div></form>
            : <form className="signin" onSubmit={e => { e.preventDefault(); run(async () => { const r = await sendCode(email.trim()); if (!r) go('codeSent'); return r; }); }}>
                <p className="muted">No password needed: we’ll email you a one-time code.</p>{emailField}{err}
                <button className="primary full" type="submit" disabled={busy || !validEmail}><Mail size={17}/> {busy ? 'Sending…' : 'Email me a code'}</button>{back}</form>, close);

    const signup = mode === 'signup';
    return modal(signup ? 'Create your account' : 'Sign in', <div className="signin">
        <p className="muted">Keep your tasks safe and use them on your phone and laptop. Your tasks on this device come with you.</p>
        <button className="secondary full google-btn" onClick={signInGoogle}><GoogleMark/> Continue with Google</button>
        <div className="or"><span>or with email</span></div>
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
        <div className="signin-links">{!signup ? <button type="button" className="text-link" onClick={() => go('forgot')}>Forgot password?</button> : <span/>}<button type="button" className="text-link" onClick={() => go('code')}>Email me a code instead</button></div>
        <p className="fine">Without an account everything still works; it just stays on this device.</p>
    </div>, close);
}

/** Shown on /auth/callback while Supabase finishes the Google or email-link sign-in. */
export function AuthCallback() {
    const { user, navigate } = useCtl();
    const [slow, setSlow] = useState(false);
    useEffect(() => { const t = window.setTimeout(() => setSlow(true), 8000); return () => clearTimeout(t); }, []);
    useEffect(() => { if (user) navigate('/', { replace: true }); }, [user]);
    return <section className="first-run ob ob-welcome"><h1>Signing you in…</h1>{slow && <><p className="subhead">This is taking longer than usual.</p><button className="primary full" onClick={() => navigate('/', { replace: true })}>Continue without signing in</button></>}</section>;
}
