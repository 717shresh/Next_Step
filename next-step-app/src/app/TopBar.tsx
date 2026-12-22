import { CloudOff, Plus, Settings } from 'lucide-react';
import { headerLogoUrl } from '../lib/constants';
import { defaultLadder } from '../lib/steps';
import { useCtl } from './context';

export function TopBar() {
    const { user, syncStatus, openAdd, firstRun, setShowAdd, resourceValue, setNewTask, setLadderDraft, setLadderTouched, setEditTaskId, holdStart, holdEnd, navigate } = useCtl();
    return <header className="topbar"><button className="brand" onPointerDown={holdStart} onPointerUp={holdEnd} onPointerLeave={holdEnd} aria-label="Next Step logo"><img src={headerLogoUrl} alt="Next Step"/></button>{user && (syncStatus === 'offline' || syncStatus === 'error') && <span className="sync-pill" role="status"><CloudOff size={14}/> {syncStatus === 'offline' ? 'Offline · saved on this device' : 'Not synced yet · retrying'}</span>}{!firstRun && <div className="top-actions"><button className="icon-btn" onClick={openAdd} aria-label="Add task"><Plus /></button><button className="icon-btn" onClick={() => navigate('/profile')} aria-label="Settings"><Settings /></button></div>}</header>;
}
