import type { Task } from '../types';

export type TaskRow = { id: string; data: Task | Record<string, never>; updated_at: number; deleted: boolean };

/**
 * Merge the account's tasks with this device's tasks. One rule: for each task the copy with
 * the newer updatedAt wins, whole. A deletion is just a newer copy that says "deleted".
 * Nothing is lost silently: a local task the account has never seen is uploaded.
 */
export function mergeTasks(local: Task[], tombstones: Record<string, number>, remote: TaskRow[]) {
    const byId = new Map(remote.map(r => [r.id, r]));
    const tasks: Task[] = [];
    const push: TaskRow[] = [];
    const seen = new Set<string>();
    for (const l of local) {
        seen.add(l.id);
        const r = byId.get(l.id);
        if (!r || l.updatedAt > r.updated_at) {
            tasks.push(l);
            push.push(toRow(l));
        }
        else if (r.deleted)
            continue;
        else
            tasks.push(r.updated_at === l.updatedAt ? l : normalizeRemote(r));
    }
    for (const r of remote) {
        if (seen.has(r.id))
            continue;
        const gone = tombstones[r.id];
        if (gone !== undefined && gone >= r.updated_at) {
            if (!r.deleted)
                push.push(deletedRow(r.id, gone));
            continue;
        }
        if (!r.deleted)
            tasks.push(normalizeRemote(r));
    }
    for (const [id, at] of Object.entries(tombstones))
        if (!byId.has(id))
            push.push(deletedRow(id, at));
    return { tasks, push };
}

export const toRow = (t: Task): TaskRow => ({ id: t.id, data: t, updated_at: t.updatedAt, deleted: false });
export const deletedRow = (id: string, at: number): TaskRow => ({ id, data: {}, updated_at: at, deleted: true });
const normalizeRemote = (r: TaskRow): Task => ({ ...(r.data as Task), id: r.id, updatedAt: r.updated_at });

/** Apply rows that arrived from another device to the local list (newer wins). */
export function applyRemote(local: Task[], rows: TaskRow[]) {
    let tasks = local;
    let changed = false;
    for (const r of rows) {
        const i = tasks.findIndex(t => t.id === r.id);
        const l = i >= 0 ? tasks[i] : undefined;
        if (l && l.updatedAt >= r.updated_at)
            continue;
        if (r.deleted) {
            if (l) {
                tasks = tasks.filter(t => t.id !== r.id);
                changed = true;
            }
            continue;
        }
        const t = normalizeRemote(r);
        tasks = l ? tasks.map(x => (x.id === r.id ? t : x)) : [t, ...tasks];
        changed = true;
    }
    return { tasks, changed };
}
