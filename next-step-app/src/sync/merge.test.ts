import { describe, expect, it } from 'vitest';
import { applyRemote, mergeTasks, toRow, deletedRow } from './merge';
import { makeTask } from '../store/seed';

const t = (id: string, at: number, title = id) => ({ ...makeTask(id, title, [], 1), updatedAt: at });

describe('first sign-in merge', () => {
    it('uploads local tasks the account has never seen and downloads remote ones', () => {
        const { tasks, push } = mergeTasks([t('a', 5)], {}, [toRow(t('b', 7))]);
        expect(tasks.map(x => x.id).sort()).toEqual(['a', 'b']);
        expect(push.map(r => r.id)).toEqual(['a']);
    });
    it('the newer copy of the same task wins, whole', () => {
        const local = t('a', 10, 'local title');
        const r1 = mergeTasks([local], {}, [toRow(t('a', 5, 'old remote'))]);
        expect(r1.tasks[0].title).toBe('local title');
        expect(r1.push).toHaveLength(1);
        const r2 = mergeTasks([local], {}, [toRow(t('a', 20, 'new remote'))]);
        expect(r2.tasks[0].title).toBe('new remote');
        expect(r2.push).toHaveLength(0);
    });
    it('a newer deletion on another device removes the task here', () => {
        const { tasks, push } = mergeTasks([t('a', 5)], {}, [deletedRow('a', 9)]);
        expect(tasks).toHaveLength(0);
        expect(push).toHaveLength(0);
    });
    it('an edit made after a deletion brings the task back', () => {
        const { tasks, push } = mergeTasks([t('a', 12)], {}, [deletedRow('a', 9)]);
        expect(tasks).toHaveLength(1);
        expect(push[0]).toMatchObject({ id: 'a', deleted: false });
    });
    it('a local deletion is sent up and the remote copy is not restored', () => {
        const { tasks, push } = mergeTasks([], { a: 15 }, [toRow(t('a', 10))]);
        expect(tasks).toHaveLength(0);
        expect(push[0]).toMatchObject({ id: 'a', deleted: true, updated_at: 15 });
    });
    it('a remote edit newer than the local deletion wins', () => {
        const { tasks } = mergeTasks([], { a: 5 }, [toRow(t('a', 10))]);
        expect(tasks.map(x => x.id)).toEqual(['a']);
    });
});

describe('live updates from another device', () => {
    it('applies newer rows and ignores older ones', () => {
        const local = [t('a', 10, 'mine'), t('b', 10)];
        const { tasks, changed } = applyRemote(local, [toRow(t('a', 5, 'older')), toRow(t('b', 20, 'newer')), toRow(t('c', 3)), deletedRow('x', 1)]);
        expect(changed).toBe(true);
        expect(tasks.find(x => x.id === 'a')!.title).toBe('mine');
        expect(tasks.find(x => x.id === 'b')!.title).toBe('newer');
        expect(tasks.some(x => x.id === 'c')).toBe(true);
    });
    it('reports no change when nothing is newer', () => {
        expect(applyRemote([t('a', 10)], [toRow(t('a', 10))]).changed).toBe(false);
    });
});
