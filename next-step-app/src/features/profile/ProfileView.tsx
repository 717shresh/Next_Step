import { useEffect, useState } from 'react';
import { Check, Cloud, Download, RefreshCw } from 'lucide-react';
import { ago } from '../../lib/time';
import type { Profile, Task } from '../../types';
import { useCtl } from '../../app/context';
import { ProfileQuestions } from './ProfileQuestions';

function AboutYou() {
    const { state, saveProfile } = useCtl();
    const [saved, setSaved] = useState(false);
    useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(false), 1500); return () => clearTimeout(t); }, [saved]);
    const save = (patch: Partial<Profile>) => { saveProfile(patch); setSaved(true); };
    return <div className="settings-card"><div className="section-row"><h3>How you work</h3>{saved && <span className="saved-flag"><Check size={14}/> Saved</span>}</div>
        <label className="field-label" htmlFor="profile-name">Your name <span className="fine">(optional, only shown in the app)</span></label>
        <input id="profile-name" className="first-input" value={state.profile.name} maxLength={40} onChange={e => save({ name: e.target.value })} placeholder="What should we call you?"/>
        <ProfileQuestions value={state.profile} onChange={p => save(p)}/>
        <p className="fine">Sets your usual session length, the energy suggested for this time of day, the reason preset on new tasks, and the style of steps. The AI gets a short summary of these answers, never your name.</p></div>;
}

function AccountCard() {
    const { authEnabled, user, syncStatus, lastSync, setShowSignIn, signOut, deleteAccount, syncNow, state } = useCtl();
    const download = () => {
        const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), app: 'Next Step', profile: state.profile, tasks: state.tasks, events: state.events }, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `next-step-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    const statusText = syncStatus === 'syncing' ? 'Syncing…' : syncStatus === 'offline' ? 'Offline. Changes are saved on this device and will sync when you’re back online.' : syncStatus === 'error' ? 'Not synced yet. Retrying automatically.' : lastSync ? `Synced ${ago(lastSync, Date.now())}` : 'Synced';
    return <div className="settings-card"><h3>Account</h3>
        {!authEnabled ? <p className="muted">Your tasks are saved in this browser. Accounts aren’t switched on for this copy of the app.</p>
            : !user ? <><p className="muted">You’re using Next Step as a guest, so your tasks live only in this browser. Sign in to keep them safe and use them on other devices. Your current tasks come with you.</p><button className="primary" onClick={() => setShowSignIn(true)}><Cloud size={17}/> Sign in or create account</button></>
                : <><p className="account-line"><b>{user.email || 'Signed in'}</b><span className={`sync-state ${syncStatus}`}>{statusText}</span></p>
                    <div className="inline-actions"><button className="secondary compact" onClick={syncNow}><RefreshCw size={15}/> Sync now</button><button className="secondary compact" onClick={signOut}>Sign out</button></div>
                    <p className="fine">Signing out removes your tasks from this device. They stay in your account.</p></>}
        <div className="account-data"><button className="text-link" onClick={download}><Download size={14}/> Download my data (JSON)</button>{user && <button className="text-link danger" onClick={deleteAccount}>Delete account</button>}</div>
    </div>;
}

export function ProfileView() {
    const { state, setState, screen, aiStatus, generating, fillLaddersInBackground, install, startOver } = useCtl();
    return <><p className="eyebrow">{state.profile.name ? `HI, ${state.profile.name.toUpperCase()}` : 'YOU'}</p><h1>Profile</h1><AboutYou/><AccountCard/><div className="settings-card"><h3>AI step writing</h3><p className="muted">When on, Next Step writes steps that fit each task instead of generic templates. Task titles and notes are sent to a free AI service (Google Gemini or Groq), which may use them to improve its products. Avoid sensitive details.</p><div className="segmented"><button className={state.mode === 'AI-assisted' ? 'active' : ''} onClick={() => setState(s => ({ ...s, mode: 'AI-assisted', modeChosen: true }))}>On</button><button className={state.mode === 'Rule-based' ? 'active' : ''} onClick={() => setState(s => ({ ...s, mode: 'Rule-based', modeChosen: true }))}>Off</button></div><small className="ai-status">{state.mode === 'Rule-based' ? 'Off: using simple built-in steps.' : aiStatus === 'checking' ? 'Checking the AI service…' : aiStatus === 'ready' ? 'AI is connected.' : 'AI isn’t available right now, so simple built-in steps are used. Your tasks still work normally.'}</small>{state.mode === 'AI-assisted' && aiStatus === 'ready' && state.tasks.some(t => !t.ladder.some(x => x.ai) && !t.completed.length) && <button className="secondary" disabled={generating.length > 0} onClick={() => fillLaddersInBackground(state.tasks.filter(t => !t.ladder.some(x => x.ai) && !t.completed.length))}>{generating.length ? 'Writing steps…' : 'Rewrite steps for my tasks with AI'}</button>}</div><div className="settings-card"><h3>Start over</h3><p className="muted">Clears your tasks from this browser and returns to the first screen.</p><button className="secondary" onClick={startOver}>Reset everything</button></div><div className="settings-card"><h3>Install app</h3><p className="muted">Add Next Step to your device for a focused, app-like experience.</p><button className="secondary" onClick={install}>Install app</button><small>iPhone: Share, then Add to Home Screen.</small></div></>;
}
