import { create } from 'zustand';
import type { State, Task } from '../types';
import { loadState } from './state';

type Updater = State | ((s: State) => State);

/** Stamp updatedAt on every task that changed, so sync can tell which copy is newer. */
export const stampChangedTasks = (prev: Task[], next: Task[], at = Date.now()): Task[] => {
    if (prev === next)
        return next;
    const before = new Map(prev.map(t => [t.id, t]));
    return next.map(t => (before.get(t.id) === t ? t : { ...t, updatedAt: at }));
};

type Store = { state: State; setState: (u: Updater) => void };

export const useAppStore = create<Store>(set => ({
    state: loadState(),
    setState: u => set(cur => {
        const next = typeof u === 'function' ? u(cur.state) : u;
        return { state: { ...next, tasks: stampChangedTasks(cur.state.tasks, next.tasks) } };
    }),
}));
