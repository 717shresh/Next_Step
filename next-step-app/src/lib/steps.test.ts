import { describe, expect, it } from 'vitest';
import { buildChunks, defaultLadder, isReadingTask } from './steps';
import { makeTask } from '../store/seed';

describe('isReadingTask', () => {
    it('uses reading steps for reading and study tasks', () => {
        expect(isReadingTask('Read chapter 3')).toBe(true);
        expect(isReadingTask('Study for the entrance exam')).toBe(true);
        expect(isReadingTask('Literature review')).toBe(true);
    });
    it('does not use reading steps for making tasks that mention study words', () => {
        expect(isReadingTask('Prepare slides for my thesis defense')).toBe(false);
        expect(isReadingTask('Write the essay introduction')).toBe(false);
        expect(isReadingTask('Do the laundry')).toBe(false);
    });
});

describe('defaultLadder', () => {
    it('always returns 2/10/25/45 minute steps', () => {
        expect(defaultLadder('Read chapter 3', '').map(x => x.minutes)).toEqual([2, 10, 25, 45]);
        expect(defaultLadder('Do the laundry', '').map(x => x.minutes)).toEqual([2, 10, 25, 45]);
    });
    it('respects the barrier for reading tasks too', () => {
        expect(defaultLadder('Read chapter 3', 'Low energy')[0].text).toMatch(/light day/);
        expect(defaultLadder('Read chapter 3', 'Missing information')[1].text).toMatch(/what you are missing/);
    });
});

describe('buildChunks', () => {
    const task = makeTask('t', 'Write the report', defaultLadder('Write the report', ''), 0);
    it.each([10, 25, 45])('fills exactly %i minutes with warm-up, focus and wrap-up', total => {
        const plan = buildChunks(task, total, 'Medium');
        expect(plan.reduce((a, c) => a + c.minutes, 0)).toBe(total);
        expect(plan[0].name).toBe('Warm-up');
        expect(plan[plan.length - 1].name).toBe('Wrap-up');
    });
    it('starts a resume with the saved note', () => {
        expect(buildChunks(task, 25, 'Medium', 'methods next', 'draft.docx')[0].text).toContain('methods next');
    });
});
