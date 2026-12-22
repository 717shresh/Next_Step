// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { STORE_V3, STORE_V4, clearStoredState, hasStoredState, loadState, migrate, saveState } from './state';
import { stampChangedTasks } from './appStore';

const v3 = {
    tab: 'Review', mode: 'Rule-based', modeChosen: true, energy: 'Low', minutes: 10, buddyName: 'Asha', bannerDismissed: ['x'],
    tasks: [{ id: 'a', title: 'Old task', ladder: [{ text: 'Open the file', minutes: 2 }], status: 'parked', parked: { note: 'page 4', reason: 'Interrupted', remind: true, parkedAt: 5 }, createdAt: 1, lastActiveAt: 7, history: [], learnings: [], completed: [], resources: [], currentSize: 1 }],
    events: [{ event_type: 'parked' }],
};

describe('migrate v3 -> v4', () => {
    it('keeps the user data and adds the new fields', () => {
        const s = migrate(v3);
        expect(s.schemaVersion).toBe(4);
        expect('tab' in s).toBe(false);
        expect(s.mode).toBe('Rule-based');
        expect(s.energy).toBe('Low');
        expect(s.buddyName).toBe('Asha');
        expect(s.events).toHaveLength(1);
        expect(s.profile).toMatchObject({ name: '', useFor: [], tipsSeen: [] });
        const t = s.tasks[0];
        expect(t).toMatchObject({ id: 'a', title: 'Old task', status: 'parked', pinned: false, session: null, updatedAt: 7, ignoredNudges: 0 });
        expect(t.parked?.note).toBe('page 4');
    });
    it('turns AI on when the user never chose a mode', () => {
        expect(migrate({ ...v3, modeChosen: false }).mode).toBe('AI-assisted');
    });
    it('survives junk', () => {
        expect(migrate(null).schemaVersion).toBe(4);
        expect(migrate({ tasks: 'nope', events: 3 }).events).toEqual([]);
    });
});

describe('storage', () => {
    beforeEach(() => localStorage.clear());
    it('reads v3 when there is no v4 yet, and keeps the v3 copy', () => {
        localStorage.setItem(STORE_V3, JSON.stringify(v3));
        expect(hasStoredState()).toBe(true);
        expect(loadState().tasks[0].title).toBe('Old task');
        saveState(loadState());
        expect(localStorage.getItem(STORE_V3)).not.toBeNull();
        expect(JSON.parse(localStorage.getItem(STORE_V4)!).schemaVersion).toBe(4);
    });
    it('prefers v4 over v3', () => {
        localStorage.setItem(STORE_V3, JSON.stringify(v3));
        localStorage.setItem(STORE_V4, JSON.stringify({ ...migrate(v3), buddyName: 'New' }));
        expect(loadState().buddyName).toBe('New');
    });
    it('falls back to v3 when v4 is corrupt, and clears both', () => {
        localStorage.setItem(STORE_V4, '{broken');
        localStorage.setItem(STORE_V3, JSON.stringify(v3));
        expect(loadState().buddyName).toBe('Asha');
        clearStoredState();
        expect(hasStoredState()).toBe(false);
    });
});

describe('stampChangedTasks', () => {
    it('only stamps tasks that changed', () => {
        const a = migrate(v3).tasks[0];
        const b = { ...a, id: 'b' };
        const out = stampChangedTasks([a, b], [a, { ...b, title: 'changed' }], 999);
        expect(out[0]).toBe(a);
        expect(out[1].updatedAt).toBe(999);
    });
});
