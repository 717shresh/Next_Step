import { useState } from 'react';
import { ClipboardList, Pencil, Pin, PinOff, Play, Plus, Trash2 } from 'lucide-react';
import { useCtl } from '../../app/context';
import { isSessionDone } from '../../lib/session';
import { fitSize } from '../../lib/steps';
import { MAX_PINNED, statusLabel } from '../../lib/tasks';
import type { Task } from '../../types';

type Filter = 'active' | 'paused' | 'done';
const inFilter = (t: Task, f: Filter) => f === 'done' ? t.status === 'done for now' : f === 'paused' ? t.status === 'parked' : t.status === 'not started' || t.status === 'in progress';

export function TasksView() {
    const { state, sortedTasks, startTask, togglePin, deleteTask, openEdit, openAdd, setShowPaste } = useCtl();
    const [filter, setFilter] = useState<Filter>('active');
    const counts = { active: 0, paused: 0, done: 0 } as Record<Filter, number>;
    sortedTasks.forEach(t => (['active', 'paused', 'done'] as Filter[]).forEach(f => { if (inFilter(t, f)) counts[f]++; }));
    const shown = sortedTasks.filter(t => inFilter(t, filter));
    const pinned = state.tasks.filter(t => t.pinned).length;
    return <>
        <p className="eyebrow">EVERYTHING ON YOUR LIST</p>
        <div className="section-row page-head"><h1>Tasks</h1><span className="inline-actions"><button className="secondary compact" onClick={() => setShowPaste(true)}><ClipboardList size={15}/> Paste a list</button><button className="primary compact" onClick={openAdd}><Plus size={15}/> Add task</button></span></div>
        <div className="segmented filter-tabs" role="tablist">{(['active', 'paused', 'done'] as Filter[]).map(f => <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>{f === 'active' ? 'Active' : f === 'paused' ? 'Paused' : 'Done'} · {counts[f]}</button>)}</div>
        <p className="fine">Pin up to {MAX_PINNED} tasks to keep them at the top of Today ({pinned}/{MAX_PINNED} pinned).</p>
        {!shown.length && <div className="empty-card"><b>{filter === 'active' ? 'Nothing active.' : filter === 'paused' ? 'Nothing paused.' : 'Nothing finished yet.'}</b><p className="muted">{filter === 'active' ? 'Add a task, or paste a list from your notes.' : filter === 'paused' ? 'Tasks you pause with Pause & save show up here.' : 'Finished tasks show up here.'}</p></div>}
        <ul className="task-list">{shown.map(t => {
            const s = t.session && !isSessionDone(t.session) ? t.session : null;
            const meta = [statusLabel(t.status), s ? `step ${s.index + 1} of ${s.steps.length}` : `${t.completed.length} step${t.completed.length === 1 ? '' : 's'} done`, t.dueDate && `due ${new Date(t.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`].filter(Boolean).join(' · ');
            return <li className={`task-item ${t.pinned ? 'pinned' : ''}`} key={t.id}>
                <div className="grow"><b>{t.title}</b><small>{meta}</small>{t.status === 'parked' && t.parked?.note && <small className="quote">“{t.parked.note}”</small>}</div>
                <div className="task-actions">
                    {t.status !== 'done for now' && <button className="secondary compact" onClick={() => startTask(t, fitSize(t.currentSize, state), 'Opened from Tasks')}><Play size={14}/> {s || t.status === 'parked' ? 'Continue' : 'Start'}</button>}
                    <button className="icon-btn small" onClick={() => togglePin(t.id)} aria-label={t.pinned ? `Unpin ${t.title}` : `Pin ${t.title}`} aria-pressed={t.pinned}>{t.pinned ? <PinOff size={16}/> : <Pin size={16}/>}</button>
                    <button className="icon-btn small" onClick={() => openEdit(t)} aria-label={`Edit ${t.title}`}><Pencil size={16}/></button>
                    <button className="icon-btn small" onClick={() => deleteTask(t.id)} aria-label={`Delete ${t.title}`}><Trash2 size={16}/></button>
                </div>
            </li>;
        })}</ul>
    </>;
}
