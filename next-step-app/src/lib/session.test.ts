import { describe, expect, it } from 'vitest';
import { smallerMinutes, completeStep, editStepText, formatClock, goToStep, isSessionDone, newSession, pauseTimer, remainingSec, replacePlan, splitStep, startTimer } from './session';
import type { Chunk } from '../types';

const steps: Chunk[] = [
    { name: 'Warm-up', minutes: 2, text: 'Open the file' },
    { name: 'Focus', minutes: 10, text: 'Write the intro' },
    { name: 'Wrap-up', minutes: 3, text: 'Note where to start next time' },
];
const s0 = newSession(steps, 15, 'Medium', 1000);

describe('timer', () => {
    it('starts paused with the first step’s time', () => {
        expect(s0).toMatchObject({ index: 0, endsAt: null, remainingSec: 120 });
    });
    it('counts down from an end time, so reloads and sleeping tabs stay correct', () => {
        const running = startTimer(s0, 10_000);
        expect(running.endsAt).toBe(130_000);
        expect(remainingSec(running, 70_000)).toBe(60);
        expect(remainingSec(running, 999_999)).toBe(0);
    });
    it('keeps the time left when paused and resumes from it', () => {
        const paused = pauseTimer(startTimer(s0, 0), 30_000);
        expect(paused).toMatchObject({ endsAt: null, remainingSec: 90 });
        expect(remainingSec(startTimer(paused, 100_000), 100_000)).toBe(90);
    });
    it('does not start when no time is left', () => {
        expect(startTimer({ ...s0, remainingSec: 0 }).endsAt).toBeNull();
    });
    it('formats mm:ss', () => {
        expect(formatClock(605)).toBe('10:05');
    });
});

describe('steps', () => {
    it('completing moves to the next unfinished step and resets its timer', () => {
        const s1 = completeStep(startTimer(s0, 0));
        expect(s1).toMatchObject({ index: 1, doneIdx: [0], endsAt: null, remainingSec: 600 });
    });
    it('finishing the last step ends the session', () => {
        const done = completeStep(completeStep(completeStep(s0)));
        expect(isSessionDone(done)).toBe(true);
        expect(done.remainingSec).toBe(0);
    });
    it('skips steps that are already done', () => {
        const s = completeStep({ ...goToStep(s0, 0), doneIdx: [1] });
        expect(s.index).toBe(2);
    });
    it('make it smaller splits into a 2-minute set-up plus smaller parts and keeps the total', () => {
        const s = splitStep(goToStep({ ...s0, doneIdx: [0, 2] }, 1))!;
        expect(s.steps.map(x => x.minutes)).toEqual([2, 2, 4, 4, 3]);
        expect(s.index).toBe(1);
        expect(s.doneIdx).toEqual([0, 4]);
        expect(s.remainingSec).toBe(120);
        expect(splitStep(s0)).toBeNull();
    });
    it('picks sensible smaller sizes', () => {
        expect(smallerMinutes(3)).toBeNull();
        expect(smallerMinutes(5)).toEqual([2, 3]);
        expect(smallerMinutes(7)).toEqual([2, 5]);
        expect(smallerMinutes(25)).toEqual([2, 12, 11]);
    });
    it('edits mark the step as written by the user', () => {
        const s = editStepText(steps.length ? s0 : s0, 1, 'Write two lines');
        expect(s.steps[1]).toMatchObject({ text: 'Write two lines', ai: false });
    });
    it('a new plan keeps the position and earlier done steps', () => {
        const s = replacePlan({ ...goToStep(s0, 2), doneIdx: [0, 1] }, steps.slice(0, 2), 12);
        expect(s.index).toBe(1);
        expect(s.doneIdx).toEqual([0]);
    });
});
