import type { Chunk, Session, State } from '../types';

// A session is saved on its task, so it survives reloads, other tabs and app restarts.
// The timer stores when it ends (endsAt) rather than counting down, so it stays correct
// when the tab sleeps or the page reloads.

export const newSession = (steps: Chunk[], minutes: number, energy: State['energy'], at = Date.now()): Session =>
    ({ steps, index: 0, doneIdx: [], endsAt: null, remainingSec: (steps[0]?.minutes || 2) * 60, minutes, energy, startedAt: at });

export const remainingSec = (s: Session, at = Date.now()) => s.endsAt ? Math.max(0, Math.ceil((s.endsAt - at) / 1000)) : s.remainingSec;

export const pauseTimer = (s: Session, at = Date.now()): Session => s.endsAt ? { ...s, endsAt: null, remainingSec: remainingSec(s, at) } : s;

export const startTimer = (s: Session, at = Date.now()): Session => s.endsAt || s.remainingSec <= 0 ? s : { ...s, endsAt: at + s.remainingSec * 1000, pausedAt: undefined };

export const resetTimer = (s: Session): Session => ({ ...s, endsAt: null, remainingSec: (s.steps[s.index]?.minutes || 2) * 60 });

export const goToStep = (s: Session, i: number): Session => {
    const index = Math.max(0, Math.min(s.steps.length - 1, i));
    return { ...s, index, endsAt: null, remainingSec: (s.steps[index]?.minutes || 2) * 60 };
};

export const isSessionDone = (s: Session) => s.steps.length > 0 && s.steps.every((_, i) => s.doneIdx.includes(i));

/** Mark the current step done and move to the next unfinished one. */
export const completeStep = (s: Session): Session => {
    const doneIdx = s.doneIdx.includes(s.index) ? s.doneIdx : [...s.doneIdx, s.index];
    const next: Session = { ...s, doneIdx, endsAt: null, pausedAt: undefined };
    const n = s.steps.findIndex((_, i) => i > s.index && !doneIdx.includes(i));
    return n >= 0 ? goToStep(next, n) : { ...next, remainingSec: 0 };
};

/** Split the current step: a 2-minute set-up step first, then the rest. Total time stays the same. */
export const splitStep = (s: Session): Session | null => {
    const cur = s.steps[s.index];
    if (!cur || cur.minutes <= 2)
        return null;
    const setup: Chunk = { name: cur.name, minutes: 2, text: 'Get set up: open only what you need for this step and write one line.', ai: false };
    const steps = [...s.steps.slice(0, s.index), setup, { ...cur, minutes: cur.minutes - 2 }, ...s.steps.slice(s.index + 1)];
    const doneIdx = s.doneIdx.map(i => (i > s.index ? i + 1 : i));
    return { ...s, steps, doneIdx, endsAt: null, remainingSec: 120 };
};

export const editStepText = (s: Session, i: number, text: string): Session =>
    ({ ...s, steps: s.steps.map((c, j) => (j === i ? { ...c, text, ai: false } : c)) });

/** Replace the plan (longer/shorter session), keeping the position and finished steps where they still fit. */
export const replacePlan = (s: Session, steps: Chunk[], minutes: number): Session => {
    const index = Math.min(s.index, steps.length - 1);
    return { ...s, steps, minutes, index, doneIdx: s.doneIdx.filter(i => i < index), endsAt: null, remainingSec: (steps[index]?.minutes || 2) * 60 };
};

export const formatClock = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
