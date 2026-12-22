import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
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

export function ProfileView() {
    const { state, setState, screen, aiStatus, generating, fillLaddersInBackground, install, startOver } = useCtl();
    return <><p className="eyebrow">{state.profile.name ? `HI, ${state.profile.name.toUpperCase()}` : 'YOU'}</p><h1>Profile</h1><AboutYou/><div className="settings-card"><h3>AI step writing</h3><p className="muted">When on, Next Step writes steps that fit each task instead of generic templates. Task titles and notes are sent to a free AI service (Google Gemini or Groq), which may use them to improve its products. Avoid sensitive details.</p><div className="segmented"><button className={state.mode === 'AI-assisted' ? 'active' : ''} onClick={() => setState(s => ({ ...s, mode: 'AI-assisted', modeChosen: true }))}>On</button><button className={state.mode === 'Rule-based' ? 'active' : ''} onClick={() => setState(s => ({ ...s, mode: 'Rule-based', modeChosen: true }))}>Off</button></div><small className="ai-status">{state.mode === 'Rule-based' ? 'Off: using simple built-in steps.' : aiStatus === 'checking' ? 'Checking the AI service…' : aiStatus === 'ready' ? 'AI is connected.' : 'AI isn’t available right now, so simple built-in steps are used. Your tasks still work normally.'}</small>{state.mode === 'AI-assisted' && aiStatus === 'ready' && state.tasks.some(t => !t.ladder.some(x => x.ai) && !t.completed.length) && <button className="secondary" disabled={generating.length > 0} onClick={() => fillLaddersInBackground(state.tasks.filter(t => !t.ladder.some(x => x.ai) && !t.completed.length))}>{generating.length ? 'Writing steps…' : 'Rewrite steps for my tasks with AI'}</button>}</div><div className="settings-card"><h3>Start over</h3><p className="muted">Clears your tasks from this browser and returns to the first screen. There is no account to manage.</p><button className="secondary" onClick={startOver}>Reset everything</button></div><div className="settings-card"><h3>Install app</h3><p className="muted">Add Next Step to your device for a focused, app-like experience.</p><button className="secondary" onClick={install}>Install app</button><small>iPhone: Share, then Add to Home Screen.</small></div><p className="fine">Task history stays in this browser’s local storage. No account is required.</p></>;
}
