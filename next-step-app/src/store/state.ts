import type { EventRow, Profile, State, Task } from '../types';
import { seedTasks } from './seed';

export const STORE_V4 = 'next-step-v4';
/** The v3 key is read once for migration and kept as a backup. */
export const STORE_V3 = 'next-step-complete-v3';

export const emptyProfile = (): Profile => ({ name: '', useFor: [], startStyle: '', blockers: [], energyTime: '', tipsSeen: [] });

export const initialState = (): State => ({
    tasks: seedTasks(), events: [], virtualOffset: 0, energy: 'Medium', minutes: 25, buddyName: 'Riya', nudges: [true, true, true], sharedResources: [true, false],
    mode: 'AI-assisted', participant: '', sessionId: `NS-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, bannerDismissed: [], lastWelcomeDay: '', patternsHidden: false,
    schemaVersion: 4, profile: emptyProfile(), tombstones: {},
});

const arr = <T,>(v: unknown, fallback: T[] = []): T[] => (Array.isArray(v) ? (v as T[]) : fallback);

/** Fill in fields a stored task may be missing (older versions, partial sync rows). */
export const normalizeTask = (t: any): Task => {
    const created = typeof t?.createdAt === 'number' ? t.createdAt : Date.now();
    return {
        id: String(t?.id ?? Math.random().toString(36).slice(2, 10)), title: String(t?.title ?? 'Untitled task'), project: t?.project ?? '', why: t?.why ?? '', dueDate: t?.dueDate ?? '', barrier: t?.barrier ?? '',
        ladder: arr(t?.ladder), currentSize: [0, 1, 2, 3].includes(t?.currentSize) ? t.currentSize : 1,
        status: ['not started', 'in progress', 'parked', 'done for now'].includes(t?.status) ? t.status : 'not started',
        resources: arr(t?.resources), parked: t?.parked ?? null, createdAt: created, lastActiveAt: typeof t?.lastActiveAt === 'number' ? t.lastActiveAt : created,
        history: arr(t?.history), learnings: arr(t?.learnings), completed: arr(t?.completed), feedback: t?.feedback, feedbackAsked: t?.feedbackAsked, firstStartedAt: t?.firstStartedAt,
        ignoredNudges: typeof t?.ignoredNudges === 'number' ? t.ignoredNudges : 0, saved: !!t?.saved, sessionStep: typeof t?.sessionStep === 'number' ? t.sessionStep : 0,
        pinned: !!t?.pinned, updatedAt: typeof t?.updatedAt === 'number' ? t.updatedAt : (typeof t?.lastActiveAt === 'number' ? t.lastActiveAt : created),
        session: t?.session && Array.isArray(t.session.steps) ? t.session : null, ...(t?.deleted ? { deleted: true } : {}),
    };
};

/** Turn any stored object (v3 or v4) into a valid v4 state. */
export const migrate = (v: any): State => {
    const base = initialState();
    if (!v || typeof v !== 'object')
        return base;
    const { tab: _tab, ...rest } = v;
    const profile = { ...emptyProfile(), ...(v.profile && typeof v.profile === 'object' ? v.profile : {}) };
    return {
        ...base, ...rest,
        mode: v.modeChosen ? v.mode : 'AI-assisted',
        tasks: Array.isArray(v.tasks) ? v.tasks.map(normalizeTask) : base.tasks,
        events: arr<EventRow>(v.events),
        bannerDismissed: arr<string>(v.bannerDismissed),
        schemaVersion: 4,
        tombstones: v.tombstones && typeof v.tombstones === 'object' && !Array.isArray(v.tombstones) ? v.tombstones : {},
        profile: { ...profile, useFor: arr(profile.useFor), blockers: arr(profile.blockers), tipsSeen: arr(profile.tipsSeen) },
    };
};

export const hasStoredState = () => !!(localStorage.getItem(STORE_V4) || localStorage.getItem(STORE_V3));

export const loadState = (): State => {
    for (const key of [STORE_V4, STORE_V3]) {
        try {
            const raw = localStorage.getItem(key);
            if (raw)
                return migrate(JSON.parse(raw));
        }
        catch { }
    }
    return initialState();
};

export const saveState = (s: State) => {
    try {
        localStorage.setItem(STORE_V4, JSON.stringify(s));
    }
    catch { }
};

export const clearStoredState = () => {
    localStorage.removeItem(STORE_V4);
    localStorage.removeItem(STORE_V3);
};
