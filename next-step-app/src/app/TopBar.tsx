import { Plus, Settings } from 'lucide-react';
import { headerLogoUrl } from '../lib/constants';
import { defaultLadder } from '../lib/steps';
import { useCtl } from './context';

export function TopBar() {
    const { firstRun, setShowAdd, resourceValue, setNewTask, setLadderDraft, setLadderTouched, setEditTaskId, holdStart, holdEnd, navigate } = useCtl();
    return <header className="topbar"><button className="brand" onPointerDown={holdStart} onPointerUp={holdEnd} onPointerLeave={holdEnd} aria-label="Next Step logo"><img src={headerLogoUrl} alt="Next Step"/></button>{!firstRun && <div className="top-actions"><button className="icon-btn" onClick={() => { setEditTaskId(''); setNewTask({ title: '', project: '', why: '', dueDate: '', barrier: '', resourceLabel: '', resourceValue: '', resourceType: 'note' }); setLadderTouched(false); setShowAdd(true); setLadderDraft(defaultLadder('your task', '')); }} aria-label="Add task"><Plus /></button><button className="icon-btn" onClick={() => navigate('/profile')} aria-label="Settings"><Settings /></button></div>}</header>;
}
