import { useState } from 'react';
import { ArrowRight, Footprints, ListChecks, PauseCircle } from 'lucide-react';
import type { Profile } from '../../types';
import { emptyProfile } from '../../store/state';
import { useCtl } from '../../app/context';
import { ProfileQuestions } from '../profile/ProfileQuestions';

const examples: Record<string, string[]> = {
    study: ['Revise chapter 4 for the exam', 'Finish the literature review'],
    work: ['Reply to the client about changes', 'Prepare slides for Monday'],
    creative: ['Edit the first video', 'Write the opening scene'],
    home: ['Sort out the bills', 'Clean the kitchen'],
};

export function FirstRun() {
    const { finishOnboarding, startWithSamples, authEnabled, setShowSignIn } = useCtl();
    const [step, setStep] = useState<'welcome' | 'how' | 'profile' | 'task'>('welcome');
    const [profile, setProfile] = useState<Profile>(emptyProfile());
    const [title, setTitle] = useState('');
    const ideas = (profile.useFor.length ? profile.useFor : ['study', 'work']).flatMap(u => examples[u]).slice(0, 3);
    const stepNo = { welcome: 0, how: 1, profile: 2, task: 3 }[step];
    const dots = <div className="ob-dots" aria-label={`Step ${stepNo} of 3`}>{[1, 2, 3].map(i => <span key={i} className={i <= stepNo ? 'on' : ''}/>)}</div>;
    if (step === 'welcome')
        return <section className="first-run ob ob-welcome"><h1>Start the task you keep putting off.</h1><p className="subhead">One small step at a time. Pause whenever you need to, and pick up exactly where you stopped.</p><button className="primary full" onClick={() => setStep('how')}>Get started <ArrowRight size={18}/></button>{authEnabled && <button className="secondary full" onClick={() => setShowSignIn(true)}>I already have an account</button>}<button className="text-link" onClick={startWithSamples}>Look around with sample tasks first</button><p className="fine">No sign-up needed. Your tasks stay on this device{authEnabled ? ' until you choose to sign in' : ''}.</p></section>;
    if (step === 'how')
        return <section className="first-run ob">{dots}<p className="eyebrow">HOW IT WORKS</p><h1>Three things to know</h1><ol className="ob-cards">
            <li><ListChecks size={22}/><b>Pick one task</b><span>Only one. The one you keep avoiding is a good choice.</span></li>
            <li><Footprints size={22}/><b>Do a small step</b><span>Each session is split into short steps with a timer. The first is about 2 minutes.</span></li>
            <li><PauseCircle size={22}/><b>Pause &amp; save, come back later</b><span>Write a few words about where you stopped. Next time you start right there.</span></li>
        </ol><button className="primary full" onClick={() => setStep('profile')}>Next <ArrowRight size={18}/></button><button className="text-link" onClick={() => setStep('profile')}>Skip</button></section>;
    if (step === 'profile')
        return <section className="first-run ob">{dots}<p className="eyebrow">ABOUT YOU · 4 TAPS</p><h1>How do you work?</h1><p className="subhead">This sets your session length and the kind of steps you get. Change it any time in Profile.</p><ProfileQuestions value={profile} onChange={setProfile}/><button className="primary full" onClick={() => setStep('task')}>Next <ArrowRight size={18}/></button><button className="text-link" onClick={() => { setProfile(emptyProfile()); setStep('task'); }}>Skip</button></section>;
    return <section className="first-run ob">{dots}<p className="eyebrow">YOUR FIRST TASK</p><h1>What do you keep putting off?</h1><p className="subhead">Just the name. You can add notes and links later.</p>
        <form onSubmit={e => { e.preventDefault(); if (title.trim()) finishOnboarding(profile, title); }}><input className="first-input" autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Finish the literature review" aria-label="Your first task" maxLength={150}/>
            <div className="chips ideas">{ideas.map(x => <button type="button" key={x} className="chip" onClick={() => setTitle(x)}>{x}</button>)}</div>
            <button className="primary full" type="submit" disabled={!title.trim()}>Start the first step <ArrowRight size={18}/></button></form>
        <button className="text-link" onClick={() => finishOnboarding(profile, '')}>I’ll add tasks later</button></section>;
}
