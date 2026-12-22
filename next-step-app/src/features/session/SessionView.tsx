import { useEffect } from 'react';
import { Check, ChevronLeft, FileText, Pause, Play, Plus, RotateCcw, Scissors, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useCtl } from '../../app/context';
import { Tip } from '../../ui/Tip';
import { sessionTip } from '../../lib/profile';
import { formatClock } from '../../lib/session';
import { ago } from '../../lib/time';

const isTyping = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

export function SessionView() {
    const { state, session, sessionDone, setShowPark, setShowResourceAdd, setResourceName, setResourceValue, setResourceKind, setParkNote, timer, setTimer, timerOn, setTimerOn, chunks, chunkIdx, editingChunk, progressNote, setProgressNote, chunksLoading, active, log, notify, completeChunk, markFinished, saveProgressNote, openResource, planTotal, curChunk, leaveSession, makeSmaller, editStep, openStepEditor, closeStepEditor } = useCtl();

    const openPause = () => {
        if (!active)
            return;
        setParkNote(progressNote.trim() || active.parked?.note || '');
        setShowPark(true);
    };
    const toggleTimer = () => {
        if (!active || timer === 0)
            return;
        if (!timerOn)
            log('timer_started', active.id);
        setTimerOn(v => !v);
    };

    // Keyboard shortcuts: Space start/pause, D done, P pause & save, S make it smaller.
    useEffect(() => {
        const h = (e: KeyboardEvent) => {
            if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target) || document.querySelector('.overlay'))
                return;
            const k = e.key.toLowerCase();
            if (k === ' ') { e.preventDefault(); toggleTimer(); }
            else if (k === 'd') completeChunk();
            else if (k === 'p') openPause();
            else if (k === 's') makeSmaller();
        };
        window.addEventListener('keydown', h);
        return () => window.removeEventListener('keydown', h);
    });

    // On phones and tablets the timer is docked at the bottom: bring the current step into view.
    useEffect(() => {
        if (window.innerWidth >= 1024)
            return;
        const id = window.setTimeout(() => document.querySelector('.chunk.now')?.scrollIntoView({ block: 'center' }), 150);
        return () => clearTimeout(id);
    }, [active?.id]);

    if (!active || !curChunk || !session)
        return null;
    const stoppedHere = !!session.pausedAt;
    const isLast = chunks.every((_, i) => i === chunkIdx || session.doneIdx.includes(i));
    const doneLabel = sessionDone ? 'Save and close this session' : isLast ? 'Done: finish this session' : 'Done with this step';

    return <div className="session">
        <div className="step-nav">
            <button className="text-link" onClick={leaveSession}><ChevronLeft size={17}/> Today</button>
            <span className="eyebrow session-meta">{planTotal} MIN SESSION · {state.energy.toUpperCase()} ENERGY</span>
        </div>
        <h1 className="step-title">{active.title}</h1>
        {active.project && <p className="muted">{active.project}</p>}

        <div className="session-grid">
            <aside className="session-dock" aria-label="Timer and actions">
                <div className="dock-timer">
                    <div className="dock-info">
                        <div className="eyebrow">STEP {chunkIdx + 1} OF {chunks.length} · {curChunk.name.toUpperCase()} · {curChunk.minutes} MIN</div>
                        <b className="dock-step">{curChunk.text}</b>
                    </div>
                    <div className="timer-face" role="timer" aria-live="off">{formatClock(timer)}</div>
                    <button className="primary timer-toggle" onClick={toggleTimer} disabled={timer === 0} aria-label={timerOn ? 'Pause timer' : 'Start timer'}>{timerOn ? <Pause size={17}/> : <Play size={17}/>}<span>{timerOn ? 'Pause' : 'Start'}</span></button>
                </div>
                <p className="muted timer-note">{timer === 0 ? 'Time’s up. Nice work.' : timerOn ? 'Timer running. It keeps going if you reload.' : 'A quiet timer. No sound.'}</p>
                <div className="dock-actions">
                    <button className="secondary" onClick={openPause}>Pause &amp; save</button>
                    <button className={timer === 0 || sessionDone ? 'primary' : 'primary soft'} onClick={completeChunk}><Check size={17}/> {doneLabel}</button>
                </div>
                <div className="dock-links">
                    {!timerOn && timer !== curChunk.minutes * 60 && <button className="text-link" onClick={() => setTimer(0)}><RotateCcw size={14}/> Reset</button>}
                    {curChunk.minutes > 2 && !sessionDone && <button className="text-link" onClick={makeSmaller}><Scissors size={14}/> Make it smaller</button>}
                    {(isLast || sessionDone) && <button className="text-link" onClick={markFinished}>The whole task is finished</button>}
                </div>
                <p className="fine shortcut-hint">Keys: Space start/pause · D done · P pause &amp; save · S smaller</p>
            </aside>

            <div className="session-main">
                <Tip id="session"><b>Your first session.</b> {sessionTip(state.profile)} Pause &amp; save keeps your place when you need to stop.</Tip>
                {active.parked && !stoppedHere && <div className="resume-card"><div className="eyebrow">RESUME FROM HERE</div><b>{active.parked.note}</b>{active.parked.nextAction && active.parked.nextAction !== active.parked.note && <p>Next: {active.parked.nextAction}</p>}{active.parked.doneSoFar && <p>Done so far: {active.parked.doneSoFar}</p>}{active.parked.reopenAt && <p>Reopen: {active.parked.reopenAt}</p>}</div>}

                <div className="section-row"><h3>Your steps</h3>{chunksLoading && <small className="ai-status">Writing steps for this task…</small>}</div>
                <ol className="chunk-list">{chunks.map((c, i) => {
                    const done = session.doneIdx.includes(i);
                    const now = i === chunkIdx && !done;
                    return <li key={i} className={`chunk ${done ? 'done' : now ? 'now' : ''} ${now && stoppedHere ? 'stopped' : ''}`}>
                        <span className="chunk-mark">{done ? '✓' : i + 1}</span>
                        <div className="grow">
                            {now && stoppedHere && <div className="stopped-tag">You stopped here · {ago(session.pausedAt!, Date.now())}</div>}
                            {editingChunk === i ? <>
                                <small className="edit-heading">Editing step {i + 1} · {c.name} · {c.minutes} min</small>
                                <textarea rows={2} value={c.text} autoFocus onChange={e => editStep(i, e.target.value)} onBlur={closeStepEditor} aria-label={`Step ${i + 1} text`}/>
                                <div className="chunk-edit-actions"><small className="saved-flag">Saved</small><button className="text-link" onMouseDown={e => e.preventDefault()} onClick={closeStepEditor}>Done</button></div>
                            </> : <b>{c.text}</b>}
                            {now && editingChunk !== i && c.doneWhen && <div className="done-when"><Check size={13} aria-hidden="true"/> Done when: {c.doneWhen}</div>}
                            {editingChunk !== i && <small>{c.name} · {c.minutes} min{c.ai ? ' · written by AI' : ''}</small>}
                            {now && stoppedHere && active.parked && <div className="stopped-note">“{active.parked.note}”{active.parked.reopenAt && <span> · Reopen: {active.parked.reopenAt}</span>}</div>}
                        </div>
                        {!done && editingChunk !== i && <button className="text-link chunk-edit" onClick={() => openStepEditor(i)} aria-label={`Edit step ${i + 1}`}>Edit</button>}
                    </li>;
                })}</ol>

                <section className="progress-notes"><h3>Progress notes</h3><p className="fine">What you read, finished, or should do next. It stays with the task.</p><textarea rows={3} value={progressNote} onChange={e => setProgressNote(e.target.value)} placeholder="e.g. Read pages 4–6; next, summarise the methods section."/><button className="secondary compact" onClick={saveProgressNote} disabled={!progressNote.trim()}>Save progress note</button>{active.learnings.length > 0 && <div className="saved-note"><b>Latest saved note</b><p>{active.learnings[active.learnings.length - 1]}</p></div>}</section>

                <h3>Resources</h3><p className="fine">Readings, links or pasted notes you need for this task.</p>
                {active.resources.length ? active.resources.map(r => <div className="resource-row" key={r.id}><FileText /><div className="grow"><b>{r.label}</b><small>{r.position || r.type}</small></div><button className="secondary compact" onClick={() => openResource(r)}>{r.type === 'link' ? 'Open' : 'View'}</button></div>) : <p className="muted">No resources attached yet.</p>}
                <button className="text-link" onClick={() => { setResourceName(''); setResourceValue(''); setResourceKind('note'); setShowResourceAdd(true); }}><Plus size={15}/> Add a resource</button>
                {curChunk.ai && <div className="ai-feedback"><span>Were these steps helpful?</span><button aria-label="Helpful" onClick={() => { log('feedback_helpful', active.id, 'Helpful'); notify('Thanks for the feedback.'); }}><ThumbsUp size={16}/></button><button aria-label="Not helpful" onClick={() => { log('feedback_helpful', active.id, 'Not helpful'); notify('Thanks. We’ll use this to improve the steps.'); }}><ThumbsDown size={16}/></button></div>}
            </div>
        </div>
    </div>;
}
