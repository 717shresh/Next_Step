import { parseTaskList } from '../lib/tasks';
import { Plus, Download, Copy, RotateCcw, Trash2, Mic, X, Upload } from 'lucide-react';
import type { Mode, Resource, Task } from '../types';
import { barriers, labels, mins } from '../lib/constants';
import { defaultLadder, fitSize } from '../lib/steps';
import { age, now } from '../lib/time';
import { safeId } from '../lib/utils';
import { makeTask } from '../store/seed';
import { modal } from '../ui/modal';
import { useCtl } from './context';
import { Tip } from '../ui/Tip';
import { SignInSheet } from '../features/auth/SignIn';

export function Overlays() {
    const { toastAction, setToastAction, setToast, showPaste, setShowPaste, pasteText, setPasteText, pasteTasks, taskCreatedEvents, state, setState, screen, showPark, setShowPark, showAdd, setShowAdd, showResourceAdd, setShowResourceAdd, resourceName, setResourceName, resourceValue, setResourceValue, resourceKind, setResourceKind, showTasks, setShowTasks, showTest, setShowTest, showPlan, setShowPlan, showWelcome, setShowWelcome, welcomeTask, parkNote, setParkNote, parkReason, setParkReason, parkRemind, setParkRemind, parkReopen, setParkReopen, parkSummary, setParkSummary, toast, newTask, setNewTask, ladderDraft, setLadderDraft, ladderTouched, setLadderTouched, busy, setBusy, aiNote, setAiNote, previewResource, setPreviewResource, buddyDraft, setBuddyDraft, carryId, setCarryId, feedbackNote, setFeedbackNote, showFeedback, setShowFeedback, editingBuddyOpen, setEditingBuddyOpen, editTaskId, setEditTaskId, welcomeNew, setWelcomeNew, setPendingPick, vnow, active, sortedTasks, log, updateTask, notify, generateLadder, startTask, addTask, extractFile, addResourceToTask, resourceSteps, savePark, confirmPark, answerFeedback, reopen, clearAllData, loadSamples, exportEvents, copyEvents, derived, navigate } = useCtl();
    return <> {toast && <div className="toast" role="status"><span>{toast}</span>{toastAction && <button className="toast-action" onClick={() => { const a = toastAction; setToastAction(null); setToast(''); a.run(); }}>{toastAction.label}</button>}</div>}{aiNote && <button className="ai-note" onClick={() => setAiNote('')}>{aiNote} <X size={13}/></button>}
 {showPark && modal('Pause & save', <><Tip id="pause">Next time you open this task, it starts at this step with your note on top. Nothing is lost.</Tip><p className="muted">One line is enough. You will see it first when you come back.</p><label>Where did you stop?</label><textarea rows={3} value={parkNote} onChange={e => setParkNote(e.target.value)} placeholder="e.g. Finished the intro, methods section next"/>{((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) && <button className="secondary compact" onClick={() => { const Speech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition; const rec = new Speech(); rec.lang = 'en-US'; rec.onresult = (e: any) => setParkNote(v => (v + ' ' + e.results[0][0].transcript).trim()); rec.start(); }}><Mic size={15}/> Dictate note</button>}<div className="chip-wrap">{['Interrupted', 'Stuck', 'Out of energy', 'Done for today'].map(x => <button className={`chip ${parkReason === x ? 'selected' : ''}`} key={x} onClick={() => setParkReason(x)}>{x}</button>)}</div><label>File, page or link to reopen (optional)</label><input value={parkReopen} onChange={e => setParkReopen(e.target.value)} placeholder="e.g. Smith2019.pdf · page 4"/><label className="check-row"><input type="checkbox" checked={parkRemind} onChange={e => setParkRemind(e.target.checked)}/><span>Remind me when I open this task</span></label><div className="modal-actions"><button className="primary full" onClick={savePark}>Save and close</button><button className="text-link" onClick={() => setShowPark(false)}>Cancel</button></div></>, () => setShowPark(false))}
 {parkSummary && modal('Here’s how we’ll save it', <><div className="park-summary"><label>Done so far</label><textarea rows={2} value={parkSummary.doneSoFar || ''} onChange={e => setParkSummary((v: any) => ({ ...v, doneSoFar: e.target.value }))}/><label>Stopped at</label><textarea rows={2} value={parkSummary.stoppedAt || ''} onChange={e => setParkSummary((v: any) => ({ ...v, stoppedAt: e.target.value }))}/><label>Blockers</label><textarea rows={2} value={parkSummary.blockers || ''} onChange={e => setParkSummary((v: any) => ({ ...v, blockers: e.target.value }))}/><label>Next action</label><textarea rows={2} value={parkSummary.nextAction || ''} onChange={e => setParkSummary((v: any) => ({ ...v, nextAction: e.target.value }))}/><label>Relevant resources</label><p className="fine">{(parkSummary.resources || []).join(' · ') || 'No resources attached.'}</p></div><button className="primary full" onClick={() => confirmPark(parkSummary)}>Looks good · Save and close</button><button className="text-link full" onClick={() => setParkSummary(null)}>Edit original note</button></>, () => setParkSummary(null))}
 {showAdd && modal(editTaskId ? 'Edit task' : 'Add task', <><label>What do you need to do? *</label><input value={newTask.title} onChange={e => {
                setNewTask(v => ({ ...v, title: e.target.value }));
                if (!ladderTouched)
                    setLadderDraft(defaultLadder(e.target.value || 'your task', newTask.barrier));
            }} placeholder="Name the task"/><label>Due date</label><input type="date" value={newTask.dueDate} onChange={e => setNewTask(v => ({ ...v, dueDate: e.target.value }))}/><details className="more-options" open={!!editTaskId}><summary>More options (all optional)</summary><label>Project or section</label><input value={newTask.project} onChange={e => setNewTask(v => ({ ...v, project: e.target.value }))} placeholder="Optional"/><label>Why does it matter?</label><textarea rows={2} value={newTask.why} onChange={e => setNewTask(v => ({ ...v, why: e.target.value }))} placeholder="Optional"/><label>What’s in the way?</label><div className="chip-wrap">{barriers.map(x => <button className={`chip ${newTask.barrier === x ? 'selected' : ''}`} key={x} onClick={() => {
                    setNewTask(v => ({ ...v, barrier: x }));
                    if (!ladderTouched)
                        setLadderDraft(defaultLadder(newTask.title || 'your task', x));
                }}>{x}</button>)}</div><div className="section-row"><h3>Your four step sizes</h3><button className="text-link" onClick={async () => {
                setBusy(true);
                const d = await generateLadder(newTask, defaultLadder(newTask.title, newTask.barrier));
                setLadderDraft(d);
                setLadderTouched(true);
                setBusy(false);
            }}>{busy ? 'Generating…' : 'Regenerate with AI'}</button></div>{ladderDraft.map((x, i) => <div className={`ladder-edit ${mins[i] > state.minutes ? 'size-disabled' : ''}`} key={i}><span>{labels[i]} · {mins[i]} min {mins[i] > state.minutes ? '· Not available with today’s time' : ''}</span><textarea rows={2} disabled={mins[i] > state.minutes} value={x.text} onChange={e => { setLadderTouched(true); setLadderDraft(v => v.map((a, j) => j === i ? { ...a, text: e.target.value } : a)); }}/></div>)}<h3>Attach a resource</h3><label>Resource name</label><input value={newTask.resourceLabel} onChange={e => setNewTask(v => ({ ...v, resourceLabel: e.target.value }))} placeholder="e.g. Research paper"/><div className="segmented"><button className={newTask.resourceType === 'note' ? 'active' : ''} onClick={() => setNewTask(v => ({ ...v, resourceType: 'note' }))}>Paste text</button><button className={newTask.resourceType === 'link' ? 'active' : ''} onClick={() => setNewTask(v => ({ ...v, resourceType: 'link' }))}>Link</button>{newTask.resourceType === 'file' && <button className="active" disabled>File attached</button>}</div><textarea rows={3} value={newTask.resourceValue} onChange={e => setNewTask(v => ({ ...v, resourceValue: e.target.value }))} placeholder={newTask.resourceType === 'link' ? 'https://…' : 'Paste useful notes or source text'}/><label className="upload-label"><Upload size={16}/> Upload .txt, .md or text PDF<input type="file" accept=".txt,.md,.pdf,text/plain,text/markdown,application/pdf" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) {
                    try {
                        const text = await extractFile(f);
                        setNewTask(v => ({ ...v, resourceLabel: f.name, resourceValue: text, resourceType: 'file' }));
                        notify('Resource text extracted.');
                    }
                    catch (err) {
                        notify(err instanceof Error ? err.message : 'Could not read file.');
                    }
                }
            }}/></label></details><button className="primary full" disabled={!newTask.title.trim() || busy} onClick={addTask}>{busy ? 'Preparing steps…' : 'Save task'}</button></>, () => { setShowAdd(false); setEditTaskId(''); setNewTask({ title: '', project: '', why: '', dueDate: '', barrier: '', resourceLabel: '', resourceValue: '', resourceType: 'note' }); setLadderDraft(defaultLadder('your task', '')); setLadderTouched(false); }, 'large-sheet')}
 {showResourceAdd && active && modal('Add a resource', <><label>Resource name</label><input value={resourceName} onChange={e => setResourceName(e.target.value)} placeholder="e.g. Research paper"/><div className="segmented"><button className={resourceKind === 'note' ? 'active' : ''} onClick={() => setResourceKind('note')}>Paste text</button><button className={resourceKind === 'link' ? 'active' : ''} onClick={() => setResourceKind('link')}>Link</button>{resourceKind === 'file' && <button className="active" disabled>File attached</button>}</div><textarea rows={5} value={resourceValue} onChange={e => setResourceValue(e.target.value)} placeholder={resourceKind === 'link' ? 'https://…' : 'Paste source text here'}/><label className="upload-label"><Upload size={16}/> Upload .txt, .md or text PDF<input type="file" accept=".txt,.md,.pdf,text/plain,text/markdown,application/pdf" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) {
                    try {
                        const tx = await extractFile(f);
                        setResourceName(f.name);
                        setResourceValue(tx);
                        setResourceKind('file');
                    }
                    catch (err) {
                        notify(err instanceof Error ? err.message : 'Could not read file');
                    }
                }
            }}/></label><button className="primary full" onClick={async () => {
                try {
                    const r = await addResourceToTask(active);
                    if (r.readable) {
                        const result = await resourceSteps(active, r);
                        if (result.steps?.[0]) {
                            updateTask(active.id, t => ({ ...t, ladder: t.ladder.map((x, i) => i === 0 ? { ...x, ...result.steps[0] } : x), resources: t.resources.map(item => item.id === r.id ? { ...item, used: true } : item) }));
                            notify(result.steps[0].source?.includes('title only') ? 'A simple first step is ready.' : 'A source-linked first step is ready.');
                        }
                    }
                    else
                        notify(resourceKind === 'link' && state.mode === 'Rule-based' ? 'Link saved. Switch to AI-assisted mode to read it for a step.' : 'I couldn’t read this. Paste the text or describe it.');
                    setShowResourceAdd(false);
                }
                catch (err) {
                    notify(err instanceof Error ? err.message : 'Could not add resource');
                }
            }}>Save resource</button></>, () => setShowResourceAdd(false))}
 {showTasks && modal('All tasks', <>{state.tasks.map(t => <div className="task-row" key={t.id}><button className="task-select" onClick={() => { setShowTasks(false); startTask(t, fitSize(t.currentSize, state), 'Opened from all tasks'); }}><b>{t.title}</b><small style={{ textTransform: 'capitalize' }}>{t.status} · {t.completed.length} steps completed</small></button><button className="icon-btn" onClick={() => { setNewTask({ title: t.title, project: t.project, why: t.why, dueDate: t.dueDate, barrier: t.barrier, resourceLabel: '', resourceValue: '', resourceType: 'note' }); setLadderDraft(t.ladder); setLadderTouched(true); setEditTaskId(t.id); setShowTasks(false); setShowAdd(true); }} aria-label={`Edit ${t.title}`}>✎</button></div>)}<button className="primary full" onClick={() => { setEditTaskId(''); setNewTask({ title: '', project: '', why: '', dueDate: '', barrier: '', resourceLabel: '', resourceValue: '', resourceType: 'note' }); setLadderTouched(false); setLadderDraft(defaultLadder('your task', '')); setShowTasks(false); setShowAdd(true); }}><Plus /> Add task</button></>, () => setShowTasks(false))}
 {showWelcome && (() => {
            const t = state.tasks.find(x => x.id === welcomeTask);
            if (!t?.parked)
                return null;
            const days = age(t.parked.parkedAt, state);
            const others = sortedTasks.filter(x => x.id !== t.id && x.status !== 'done for now').slice(0, 3);
            const pick = (x: Task) => { setShowWelcome(false); startTask(x, 0, 'Welcome back pick'); };
            const startNew = () => {
                const title = welcomeNew.trim();
                if (!title)
                    return;
                const nt = makeTask(safeId(), title, defaultLadder(title, ''), now(state));
                setState(s => ({ ...s, tasks: [nt, ...s.tasks], events: [...s.events, ...taskCreatedEvents(s, [nt])] }));
                navigate('/');
                setPendingPick(nt.id);
                setWelcomeNew('');
                setShowWelcome(false);
                log('welcome_back_new_task', nt.id, title);
            };
            return <div className="welcome-screen"><div className="welcome-inner"><div className="eyebrow">NEXT STEP</div><h1>Welcome back</h1><p className="subhead">It has been {days} days. Nothing is overdue.</p><h3>Pick up a task</h3><button className="welcome-task left-off" onClick={() => pick(t)}><span className="welcome-top"><b>{t.title}</b><span className="up-tag">LEFT OFF HERE</span></span><small>You wrote: “{t.parked.note}”</small>{(t.parked.reopenAt || t.resources[0]) && <small>{t.parked.reopenAt || `${t.resources[0].label} · ${t.resources[0].position || 'Saved resource'}`}</small>}</button>{others.map(x => <button className="welcome-task" key={x.id} onClick={() => pick(x)}><b>{x.title}</b></button>)}<p className="fine">After a break we start small, with a shorter first step.</p><h3>Or start something new</h3><div className="new-task-row"><input className="first-input" value={welcomeNew} onChange={e => setWelcomeNew(e.target.value)} placeholder="What do you want to work on?" aria-label="New task name"/><button className="primary" disabled={!welcomeNew.trim()} onClick={startNew}>Start</button></div><button className="text-link" onClick={() => setShowWelcome(false)}>Not now, go to Today</button></div></div>;
        })()}
 {showTest && modal('Research Test Panel', <><p className="muted">Private research controls. Long-press the logo for one second to open this panel.</p><div className="test-controls"><button className="secondary" onClick={() => setState(s => ({ ...s, virtualOffset: s.virtualOffset + 1 }))}>+1 day</button><button className="secondary" onClick={() => setState(s => ({ ...s, virtualOffset: s.virtualOffset + 3 }))}>+3 days</button><button className="secondary" onClick={() => setState(s => ({ ...s, virtualOffset: s.virtualOffset + 7 }))}>+7 days</button><button className="secondary" onClick={() => setState(s => ({ ...s, virtualOffset: 0, lastWelcomeDay: '' }))}><RotateCcw size={15}/> Reset time</button></div><p className="fine">Virtual date: {new Date(vnow).toLocaleString()}</p><label>Participant code</label><input value={state.participant} onChange={e => setState(s => ({ ...s, participant: e.target.value }))} placeholder="e.g. P01"/><label>Session ID</label><div className="inline-field"><input value={state.sessionId} onChange={e => setState(s => ({ ...s, sessionId: e.target.value }))}/><button className="secondary compact" onClick={() => setState(s => ({ ...s, sessionId: `NS-${safeId().toUpperCase()}` }))}>New</button></div><label>Mode</label><div className="segmented"><button className={state.mode === 'AI-assisted' ? 'active' : ''} onClick={() => setState(s => ({ ...s, mode: 'AI-assisted', modeChosen: true }))}>AI-assisted</button><button className={state.mode === 'Rule-based' ? 'active' : ''} onClick={() => setState(s => ({ ...s, mode: 'Rule-based', modeChosen: true }))}>Rule-based</button></div><div className="test-controls"><button className="secondary" onClick={loadSamples}>Load sample tasks</button><button className="secondary" onClick={clearAllData}><Trash2 size={15}/> Clear all data</button></div><div className="section-row"><h3>Event log ({state.events.length})</h3><div className="inline-actions"><button className="secondary compact" onClick={copyEvents}><Copy size={14}/> Copy CSV</button><button className="secondary compact" onClick={exportEvents}><Download size={14}/> Download CSV</button></div></div><div className="event-table">{state.events.slice(-80).reverse().map((e, i) => <div className="event-entry" key={`${e.time_real}-${i}`}><b>{e.event_type}</b><small>{e.task_id || '—'} · {new Date(e.time_virtual).toLocaleString()} · {e.mode}</small><small>{e.details}</small>{e.latency_ms !== undefined && <small>{e.latency_ms}ms · fallback: {String(!!e.fallback_used)}</small>}</div>)}</div><h3>Derived measures by mode</h3><div className="table-wrap"><table><thead><tr><th>Mode</th><th>Sessions</th><th>Starts</th><th>Avg initiation ms</th><th>Resumes</th><th>Avg parked→resume ms</th><th>Adjustments</th><th>Ignored nudges</th></tr></thead><tbody>{derived.map(d => <tr key={d.mode}><td>{d.mode}</td><td>{d.sessions}</td><td>{d.initiations}</td><td>{d.avgStart}</td><td>{d.resumes}</td><td>{d.avgResume}</td><td>{d.adjustments}</td><td>{d.ignored}</td></tr>)}</tbody></table></div><h3>Idea map</h3><ol className="idea-list"><li>Time-and-energy picker — Today</li><li>Too big / Too small and 2-minute starter — Today, Step</li><li>Welcome back card — Return flow</li><li>Gentle return — Welcome back</li><li>Remember where you stopped — Park it, Reopen</li><li>Saved resources linked to the step — Step view</li><li>Park it — Step view</li><li>Study buddy and early nudges — Buddy</li><li>Turn a saved tutorial into a first step — Resources</li></ol></>, () => setShowTest(false), 'large-sheet')}
 {showPlan && modal('Plan a light next week', <><p className="muted">Choose one task to carry forward. Keep the plan light.</p><select value={carryId} onChange={e => setCarryId(e.target.value)}>{state.tasks.filter(t => t.status !== 'done for now').map(t => <option value={t.id} key={t.id}>{t.title}</option>)}</select><button className="primary full" onClick={() => {
                const t = state.tasks.find(x => x.id === carryId);
                if (t) {
                    updateTask(t.id, x => ({ ...x, currentSize: 0, status: 'not started' }));
                    log('planned_next_week', t.id, 'One light task selected');
                }
                setShowPlan(false);
                notify('A light plan is ready.');
            }}>Confirm light plan</button></>, () => setShowPlan(false))}
 {previewResource && modal(previewResource.label, <><p>{previewResource.position || 'Saved resource'}</p><div className="resource-preview">{previewResource.text || 'This resource is saved with the task. Add text or a link if you want to read it here.'}</div><button className="primary full" onClick={async () => {
                if (active) {
                    const result = await resourceSteps(active, previewResource);
                    if (result.steps?.[0]) {
                        updateTask(active.id, t => ({ ...t, ladder: t.ladder.map((x, i) => i === 0 ? { ...x, ...result.steps[0], source: result.steps[0].source || `Based on the title only: ${previewResource.label}` } : x), resources: t.resources.map(r => r.id === previewResource.id ? { ...r, used: true } : r) }));
                        notify(result.steps[0].source?.includes('title only') ? 'A simple first step is ready.' : 'A source-linked first step is ready.');
                    }
                }
                setPreviewResource(null);
            }}>Use as first step</button></>, () => setPreviewResource(null))}
 {showFeedback && modal('Did this make the task feel easier?', <><p className="muted">A quick answer helps us understand the step sizes.</p><div className="feedback-options">{['Yes', 'A bit', 'Not really'].map(x => <button className="secondary full" key={x} onClick={() => answerFeedback(x)}>{x}</button>)}</div><label>Anything you learned? (optional)</label><input value={feedbackNote} onChange={e => setFeedbackNote(e.target.value)} placeholder="One line is enough"/><button className="text-link" onClick={() => {
                answerFeedback('Not answered');
            }}>Skip</button></>, () => setShowFeedback(false))}
 {editingBuddyOpen && modal('Change study buddy', <><label>Buddy name</label><input value={buddyDraft} onChange={e => setBuddyDraft(e.target.value)}/><button className="primary full" onClick={() => { setState(s => ({ ...s, buddyName: buddyDraft.trim() || 'Riya' })); setEditingBuddyOpen(false); }}>Save</button></>, () => setEditingBuddyOpen(false))}
 
 {showPaste && modal('Paste a list', <><p className="muted">Paste from your notes, Jira, Trello or a chat. Each line becomes a task; bullets and checkboxes are removed.</p><textarea rows={8} value={pasteText} onChange={e => setPasteText(e.target.value)} placeholder={'Book the venue\n- Email the client\n[ ] Read chapter 4'} aria-label="Tasks, one per line"/><p className="fine">{parseTaskList(pasteText).length} task{parseTaskList(pasteText).length === 1 ? '' : 's'} found.</p><button className="primary full" disabled={!parseTaskList(pasteText).length} onClick={pasteTasks}>Add these tasks</button></>, () => setShowPaste(false))}
<SignInSheet />
</>;
}
