import type { Profile } from '../../types';
import { BLOCKERS, ENERGY_TIMES, START_STYLES, USE_FOR } from '../../lib/profile';

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]);

/** The four profile questions. Used in onboarding and on the Profile screen. */
export function ProfileQuestions({ value, onChange }: { value: Profile; onChange: (p: Profile) => void }) {
    const set = (patch: Partial<Profile>) => onChange({ ...value, ...patch });
    return <div className="profile-qs">
        <fieldset className="q">
            <legend>What will you use it for? <span>Pick any</span></legend>
            <div className="chips">{USE_FOR.map(o => <button type="button" key={o.id} className={`chip ${value.useFor.includes(o.id) ? 'on' : ''}`} aria-pressed={value.useFor.includes(o.id)} onClick={() => set({ useFor: toggle(value.useFor, o.id) })}>{o.label}</button>)}</div>
        </fieldset>
        <fieldset className="q">
            <legend>How do you like to start?</legend>
            <div className="chips">{START_STYLES.map(o => <button type="button" key={o.id} className={`chip ${value.startStyle === o.id ? 'on' : ''}`} aria-pressed={value.startStyle === o.id} onClick={() => set({ startStyle: value.startStyle === o.id ? '' : o.id })}>{o.label}<small>{o.hint}</small></button>)}</div>
        </fieldset>
        <fieldset className="q">
            <legend>What usually stops you? <span>Pick any</span></legend>
            <div className="chips">{BLOCKERS.map(o => <button type="button" key={o.barrier} className={`chip ${value.blockers.includes(o.barrier) ? 'on' : ''}`} aria-pressed={value.blockers.includes(o.barrier)} onClick={() => set({ blockers: toggle(value.blockers, o.barrier) })}>{o.label}</button>)}</div>
        </fieldset>
        <fieldset className="q">
            <legend>When is your energy best?</legend>
            <div className="chips">{ENERGY_TIMES.map(o => <button type="button" key={o.id} className={`chip ${value.energyTime === o.id ? 'on' : ''}`} aria-pressed={value.energyTime === o.id} onClick={() => set({ energyTime: value.energyTime === o.id ? '' : o.id })}>{o.label}</button>)}</div>
        </fieldset>
    </div>;
}
