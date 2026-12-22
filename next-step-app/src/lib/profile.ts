import type { Profile, State } from '../types';

// Every profile answer changes something the app does. Nothing here is a personality label.

export const USE_FOR: { id: Profile['useFor'][number]; label: string }[] = [
    { id: 'study', label: 'Study' }, { id: 'work', label: 'Work' }, { id: 'creative', label: 'Creative' }, { id: 'home', label: 'Home & life' },
];
export const START_STYLES: { id: Exclude<Profile['startStyle'], ''>; label: string; hint: string; minutes: State['minutes'] }[] = [
    { id: 'tiny', label: 'Tiny', hint: '2-minute first step, 10-minute sessions', minutes: 10 },
    { id: 'small', label: 'Small', hint: '25-minute sessions', minutes: 25 },
    { id: 'straight', label: 'Straight in', hint: '45-minute sessions', minutes: 45 },
];
/** Blockers map 1:1 onto the barriers a task can have. */
export const BLOCKERS: { label: string; barrier: string }[] = [
    { label: 'Don’t know where to start', barrier: 'Don’t know where to start' },
    { label: 'It feels too big', barrier: 'It’s too big' },
    { label: 'Low energy', barrier: 'Low energy' },
    { label: 'Distracted', barrier: 'Distracted' },
    { label: 'Missing info', barrier: 'Missing information' },
];
export const ENERGY_TIMES: { id: Exclude<Profile['energyTime'], ''>; label: string }[] = [
    { id: 'morning', label: 'Morning' }, { id: 'afternoon', label: 'Afternoon' }, { id: 'evening', label: 'Evening' }, { id: 'varies', label: 'It varies' },
];

export const hasProfile = (p: Profile) => !!(p.useFor.length || p.startStyle || p.blockers.length || p.energyTime);

export const timeOfDay = (hour: number): Exclude<Profile['energyTime'], '' | 'varies'> | 'night' =>
    hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : hour >= 17 && hour < 22 ? 'evening' : 'night';

/** Session length and energy to preselect on Today, from the profile and the time of day. */
export const defaultsFor = (p: Profile, hour: number): { minutes: State['minutes']; energy: State['energy'] } => {
    const minutes = START_STYLES.find(x => x.id === p.startStyle)?.minutes ?? 25;
    const tod = timeOfDay(hour);
    const energy: State['energy'] = !p.energyTime || p.energyTime === 'varies' ? 'Medium' : tod === p.energyTime ? 'High' : tod === 'night' ? 'Low' : 'Medium';
    return { minutes: energy === 'Low' && minutes > 25 ? 25 : minutes, energy };
};

/** The barrier a new task gets when the person doesn't pick one. */
export const defaultBarrier = (p: Profile) => BLOCKERS.find(b => b.barrier === p.blockers[0])?.barrier || '';

/** The only profile data the AI ever sees. Never the name. */
export const profileLine = (p: Profile) => {
    if (!hasProfile(p))
        return '';
    const parts: string[] = [];
    if (p.useFor.length)
        parts.push(`uses it for: ${p.useFor.map(u => USE_FOR.find(x => x.id === u)?.label.toLowerCase() || u).join(', ')}`);
    if (p.startStyle)
        parts.push(`likes to start ${p.startStyle === 'straight' ? 'straight in' : p.startStyle}`);
    if (p.blockers.length)
        parts.push(`usually stopped by: ${p.blockers.map(b => b.toLowerCase()).join(', ')}`);
    return parts.join('; ').slice(0, 240);
};

/** A short tip for the first session, matched to what usually stops this person. */
export const sessionTip = (p: Profile) => {
    switch (p.blockers[0]) {
        case 'It’s too big': return 'If a step still feels too big, press Make it smaller.';
        case 'Don’t know where to start': return 'You only need to do step 1. It’s small on purpose.';
        case 'Low energy': return 'A short session still counts. You can pick 10 minutes on Today.';
        case 'Distracted': return 'One step, one timer. Everything else can wait until it rings.';
        case 'Missing information': return 'Missing something? Write it in Progress notes and carry on with what you can do.';
        default: return 'Press Start and do just this step. Done moves you to the next one.';
    }
};
