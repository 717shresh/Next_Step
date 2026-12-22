import { describe, expect, it } from 'vitest';
import { defaultBarrier, defaultsFor, profileLine, timeOfDay } from './profile';
import { defaultLadder, taskKind } from './steps';
import { emptyProfile } from '../store/state';

const p = { ...emptyProfile(), name: 'Asha', useFor: ['study', 'home'] as const, startStyle: 'tiny' as const, blockers: ['It’s too big', 'Distracted'], energyTime: 'morning' as const };
const profile = { ...p, useFor: [...p.useFor] };

describe('profile → app behaviour', () => {
    it('start style sets the session length; energy follows the time of day', () => {
        expect(defaultsFor(profile, 9)).toEqual({ minutes: 10, energy: 'High' });
        expect(defaultsFor(profile, 15)).toEqual({ minutes: 10, energy: 'Medium' });
        expect(defaultsFor({ ...profile, startStyle: 'straight' }, 23)).toEqual({ minutes: 25, energy: 'Low' });
        expect(defaultsFor(emptyProfile(), 9)).toEqual({ minutes: 25, energy: 'Medium' });
        expect(timeOfDay(18)).toBe('evening');
    });
    it('the first blocker becomes the default reason on new tasks', () => {
        expect(defaultBarrier(profile)).toBe('It’s too big');
        expect(defaultBarrier(emptyProfile())).toBe('');
    });
    it('the AI line has the answers but never the name', () => {
        const line = profileLine(profile);
        expect(line).toContain('study, home & life');
        expect(line).toContain('likes to start tiny');
        expect(line).not.toContain('Asha');
        expect(profileLine(emptyProfile())).toBe('');
    });
});

describe('home and life tasks', () => {
    it('get practical steps, not study steps', () => {
        expect(taskKind('Clean the kitchen')).toBe('home');
        expect(taskKind('Pay the electricity bill')).toBe('home');
        expect(taskKind('Read chapter 4')).toBe('reading');
        expect(taskKind('Prepare slides for my thesis')).toBe('making');
        const l = defaultLadder('Clean the kitchen', '');
        expect(l[0].text).toContain('first tiny bit');
        expect(l.map(x => x.minutes)).toEqual([2, 10, 25, 45]);
        expect(defaultLadder('Clean the kitchen', 'Low energy')[0].text).toContain('light day');
    });
});
