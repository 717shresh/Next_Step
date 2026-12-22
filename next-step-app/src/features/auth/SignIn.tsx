import { useEffect, useState } from 'react';
import { ArrowLeft, Mail } from 'lucide-react';
import { useCtl } from '../../app/context';
import { modal } from '../../ui/modal';

const GoogleMark = () => <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>;

/** Sign in with Google or a one-time code sent by email. No passwords. */
export function SignInSheet() {
    const { showSignIn, setShowSignIn, signInGoogle, sendCode, verifyCode } = useCtl();
    const [email, setEmail] = useState('');
    const [code, setCode] = useState('');
    const [sent, setSent] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    if (!showSignIn)
        return null;
    const close = () => { setShowSignIn(false); setSent(false); setCode(''); setError(''); };
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    const send = async () => {
        setBusy(true); setError('');
        const err = await sendCode(email.trim());
        setBusy(false);
        if (err) setError(err); else setSent(true);
    };
    const verify = async () => {
        setBusy(true); setError('');
        const err = await verifyCode(email.trim(), code.trim());
        setBusy(false);
        if (err) setError(err); else close();
    };
    return modal(sent ? 'Check your email' : 'Save your progress', sent
        ? <form className="signin" onSubmit={e => { e.preventDefault(); verify(); }}>
            <p className="muted">We sent a 6-digit code to <b>{email.trim()}</b>. It can take a minute. You can also tap the link in that email.</p>
            <label htmlFor="otp">Code</label>
            <input id="otp" className="first-input code-input" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={10} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="123456"/>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary full" type="submit" disabled={busy || code.length < 6}>{busy ? 'Checking…' : 'Sign in'}</button>
            <div className="signin-links"><button type="button" className="text-link" onClick={() => { setSent(false); setCode(''); setError(''); }}><ArrowLeft size={14}/> Use a different email</button><button type="button" className="text-link" disabled={busy} onClick={send}>Send a new code</button></div>
        </form>
        : <div className="signin">
            <p className="muted">Sign in to keep your tasks safe and use them on your phone and laptop. Your tasks on this device come with you. No password needed.</p>
            <button className="secondary full google-btn" onClick={signInGoogle}><GoogleMark/> Continue with Google</button>
            <div className="or"><span>or</span></div>
            <form onSubmit={e => { e.preventDefault(); if (validEmail) send(); }}>
                <label htmlFor="signin-email">Email</label>
                <input id="signin-email" className="first-input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/>
                {error && <p className="form-error" role="alert">{error}</p>}
                <button className="primary full" type="submit" disabled={busy || !validEmail}><Mail size={17}/> {busy ? 'Sending…' : 'Email me a code'}</button>
            </form>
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
