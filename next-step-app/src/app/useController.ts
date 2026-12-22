import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Size, Mode, Resource, LadderItem, Task, EventRow, State, Chunk, Session, Profile } from '../types';
import { defaultBarrier, defaultsFor, hasProfile, profileLine } from '../lib/profile';
import { useAppStore } from '../store/appStore';
import { useSync } from '../sync/useSync';
import { STORE_V4, migrate } from '../store/state';
import { MAX_PINNED, parseTaskList } from '../lib/tasks';
import { completeStep, editStepText, formatClock, goToStep, isSessionDone, newSession, pauseTimer, remainingSec, replacePlan, replaceCurrentStep, resetTimer, smallerMinutes, startTimer, templateSmaller } from '../lib/session';
import { clearStoredState, hasStoredState, initialState, saveState } from '../store/state';
import { makeTask, seedTasks } from '../store/seed';
import { API_URL, DAY, barriers, labels, mins } from '../lib/constants';
import { smallerResponse, chunkResponse, decideResponse, insightResponse, parkResponse, resizeResponse, resourceResponse, stepResponse } from '../lib/schemas';
import { activeStepFor, available, buildChunks, defaultLadder, fitSize, preferred, wordCount } from '../lib/steps';
import { age, dateKey, now } from '../lib/time';
import { csv, isSafeHttpUrl, safeId } from '../lib/utils';

// All app state and actions. Screens read what they need through useCtl().
export function useController() {
    const state = useAppStore(x => x.state);
    const setState = useAppStore(x => x.setState);
    const [firstRun, setFirstRun] = useState(() => !hasStoredState());
    const navigate = useNavigate();
    const location = useLocation();
    const screen: 'home' | 'step' = location.pathname.startsWith('/session') ? 'step' : 'home';
    const setScreen = (v: 'home' | 'step') => { if (v === 'home' && location.pathname !== '/') navigate('/'); };
    const [activeIndex, setActiveIndex] = useState(0);
    const [showPark, setShowPark] = useState(false);
    const [showAdd, setShowAdd] = useState(false);
    const [showResourceAdd, setShowResourceAdd] = useState(false);
    const [resourceName, setResourceName] = useState('');
    const [resourceValue, setResourceValue] = useState('');
    const [resourceKind, setResourceKind] = useState<'note' | 'link' | 'file'>('note');
    const [showTasks, setShowTasks] = useState(false);
    const [showTest, setShowTest] = useState(false);
    const [showPlan, setShowPlan] = useState(false);
    const [showWelcome, setShowWelcome] = useState(false);
    const [welcomeTask, setWelcomeTask] = useState('');
    const [welcomeSize, setWelcomeSize] = useState<Size>(1);
    const [parkNote, setParkNote] = useState('');
    const [parkReason, setParkReason] = useState('Interrupted');
    const [parkRemind, setParkRemind] = useState(true);
    const [parkReopen, setParkReopen] = useState('');
    const [parkSummary, setParkSummary] = useState<any>(null);
    const [toast, setToast] = useState('');
    const [toastAction, setToastAction] = useState<{ label: string; run: () => void } | null>(null);
    const toastTimer = useRef<number | undefined>(undefined);
    const [tick, setTick] = useState(() => Date.now());
    const [deferInstall, setDeferInstall] = useState<any>(null);
    const [newTask, setNewTask] = useState({ title: '', project: '', why: '', dueDate: '', barrier: '', resourceLabel: '', resourceValue: '', resourceType: 'note' as 'note' | 'link' | 'file' });
    const [ladderDraft, setLadderDraft] = useState<LadderItem[]>(defaultLadder('your task', ''));
    const [ladderTouched, setLadderTouched] = useState(false);
    const [busy, setBusy] = useState(false);
    const [aiNote, setAiNote] = useState('');
    const [previewResource, setPreviewResource] = useState<Resource | null>(null);
    const [buddyDraft, setBuddyDraft] = useState('');
    const [carryId, setCarryId] = useState('');
    const [insightText, setInsightText] = useState('');
    const [patternBusy, setPatternBusy] = useState(false);
    const [feedbackNote, setFeedbackNote] = useState('');
    const [showFeedback, setShowFeedback] = useState(false);
    const [editingBuddyOpen, setEditingBuddyOpen] = useState(false);
    const [editTaskId, setEditTaskId] = useState('');
    const [firstTasks, setFirstTasks] = useState(['', '', '']);
    const [editingChunk, setEditingChunk] = useState(-1);
    const [chunkDraft, setChunkDraft] = useState('');
    const [progressNote, setProgressNote] = useState('');
    const [welcomeNew, setWelcomeNew] = useState('');
    const [pendingPick, setPendingPick] = useState('');
    const planCtx = useRef({ id: '', note: '', where: '' });
    const hold = useRef<number | undefined>(undefined);
    const aiTimes = useRef<number[]>([]);
    const aiCache = useRef<Map<string, any>>(new Map());
    const [aiStatus, setAiStatus] = useState<'checking' | 'ready' | 'unavailable'>('checking');
    const [chunksLoading, setChunksLoading] = useState(false);
    const [generating, setGenerating] = useState<string[]>([]);
    useEffect(() => {
        let cancelled = false;
        const ctl = new AbortController();
        const t = window.setTimeout(() => ctl.abort(), 5000);
        fetch(API_URL, { method: 'GET', signal: ctl.signal }).then(r => r.ok ? r.json() : { ai: false }).then(d => { if (!cancelled) setAiStatus(d?.ai ? 'ready' : 'unavailable'); }).catch(() => { if (!cancelled) setAiStatus('unavailable'); }).finally(() => clearTimeout(t));
        return () => { cancelled = true; ctl.abort(); };
    }, []);
    useEffect(() => {
        if (!firstRun)
            saveState(state);
    }, [state, firstRun]);
    // Once a day, preset Today's energy and session length from the profile and the time of day.
    useEffect(() => {
        const today = dateKey(Date.now());
        if (firstRun || !hasProfile(state.profile) || state.defaultsDay === today)
            return;
        const d = defaultsFor(state.profile, new Date().getHours());
        setState(s => ({ ...s, ...d, defaultsDay: today }));
    }, [firstRun, state.defaultsDay]);
    useEffect(() => { const h = (e: Event) => { e.preventDefault(); setDeferInstall(e); }; window.addEventListener('beforeinstallprompt', h); return () => window.removeEventListener('beforeinstallprompt', h); }, []);
    const vnow = now(state);
    const activeId = screen === 'step' ? decodeURIComponent(location.pathname.split('/')[2] || '') : '';
    const setActiveId = (_id: string) => { };
    const active = state.tasks.find(t => t.id === activeId);
    const session = active?.session ?? null;
    const chunks = session?.steps ?? [];
    const chunkIdx = session?.index ?? 0;
    const timerOn = !!session?.endsAt;
    const timer = session ? remainingSec(session, tick) : 0;
    const sessionDone = !!session && isSessionDone(session);
    const updateSession = (id: string, fn: (x: Session) => Session) => setState(s => ({ ...s, tasks: s.tasks.map(t => t.id === id && t.session ? { ...t, session: fn(t.session) } : t) }));
    const setTimerOn = (v: boolean | ((on: boolean) => boolean)) => {
        if (!active?.session)
            return;
        const on = typeof v === 'function' ? v(timerOn) : v;
        updateSession(active.id, x => on ? startTimer(x) : pauseTimer(x));
    };
    const setTimer = (_sec: number) => { if (active?.session) updateSession(active.id, resetTimer); };
    // Re-render every half second while a timer runs; the time itself comes from endsAt.
    useEffect(() => {
        if (!timerOn)
            return;
        setTick(Date.now());
        const id = window.setInterval(() => setTick(Date.now()), 500);
        return () => clearInterval(id);
    }, [timerOn]);
    useEffect(() => {
        if (active && timerOn && timer === 0)
            updateSession(active.id, x => ({ ...pauseTimer(x), remainingSec: 0 }));
    }, [timer, timerOn, active?.id]);
    // Show the time left in the browser tab.
    useEffect(() => {
        document.title = active && timerOn ? `${formatClock(timer)} · ${active.title}` : 'Next Step';
    }, [active?.title, timerOn, timer]);
    // Keep several open tabs in step: another tab saved, so load what it saved.
    useEffect(() => {
        const h = (e: StorageEvent) => {
            if (e.key === STORE_V4 && e.newValue) {
                try {
                    useAppStore.setState({ state: migrate(JSON.parse(e.newValue)) });
                }
                catch { }
            }
        };
        window.addEventListener('storage', h);
        return () => window.removeEventListener('storage', h);
    }, []);
    const sortedTasks = useMemo(() => [...state.tasks].sort((a, b) => {
        if (a.pinned !== b.pinned)
            return a.pinned ? -1 : 1;
        const ap = a.status === 'parked' ? 0 : 1, bp = b.status === 'parked' ? 0 : 1;
        if (ap !== bp)
            return ap - bp;
        const ad = a.dueDate ? new Date(a.dueDate).getTime() : Infinity, bd = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
        if (ad !== bd)
            return ad - bd;
        return a.createdAt - b.createdAt;
    }), [state.tasks]);
    const [pickIndex, setPickIndex] = useState(0);
    const availableTasks = sortedTasks.filter(t => t.status !== 'done for now');
    const suggested = availableTasks[pickIndex % Math.max(1, availableTasks.length)] || availableTasks[0];
    const suggestedSize = fitSize(preferred(state), state);
    const suggestedIndex = suggested ? activeStepFor(suggested, suggestedSize) : 0;
    useEffect(() => {
        if (!pendingPick)
            return;
        const i = availableTasks.findIndex(t => t.id === pendingPick);
        if (i >= 0) {
            setPickIndex(i);
            setPendingPick('');
        }
    }, [pendingPick, state.tasks]);
    const log = useCallback((event_type: string, task_id = '', details = '', extra: Partial<EventRow> = {}) => setState(s => ({ ...s, events: [...s.events.slice(-4999), { participant_code: s.participant, session_id: s.sessionId, mode: s.mode, event_type, task_id, time_virtual: new Date(now(s)).toISOString(), time_real: new Date().toISOString(), details, ...extra }] })), []);
    const updateTask = (id: string, fn: (t: Task) => Task) => setState(s => ({ ...s, tasks: s.tasks.map(t => t.id === id ? fn(t) : t) }));
    const notify = (m: string, action: { label: string; run: () => void } | null = null) => {
        setToast(m);
        setToastAction(action);
        clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => { setToast(''); setToastAction(null); }, action ? 5000 : 2400);
    };
    const ruleStep = (task: Task, size: Size) => task.ladder[size]?.text || task.ladder[0].text;
    const aiCall = async (action: string, payload: any) => {
        if (state.mode !== 'AI-assisted')
            throw new Error('Rule-based mode');
        if (!navigator.onLine)
            throw new Error('Offline');
        if (aiStatus === 'unavailable')
            throw new Error('AI is not available on this server');
        const time = Date.now();
        aiTimes.current = aiTimes.current.filter(t => time - t < 60000);
        if (aiTimes.current.length >= 10)
            throw new Error('AI request limit reached');
        const key = JSON.stringify({ action, payload });
        if (aiCache.current.has(key))
            return aiCache.current.get(key);
        aiTimes.current.push(time);
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 20000);
        try {
            let res: Response | undefined;
            for (let attempt = 0; attempt < 2; attempt++) {
                try {
                    res = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, payload }), signal: controller.signal });
                    // The server already tries several free models, so only retry when the network itself failed.
                    break;
                }
                catch (e) {
                    if (attempt === 1)
                        throw e;
                }
            }
            if (!res?.ok)
                throw new Error((await res?.json().catch(() => ({ error: 'AI service unavailable' })))?.error || 'AI service unavailable');
            const data = await res.json();
            aiCache.current.set(key, data);
            return data;
        }
        finally {
            clearTimeout(timeout);
        }
    };
    const recordAi = (feature: string, start: number, fallback: boolean, detail: string, validation = '') => log('ai_call', active?.id || '', `${feature}: ${detail}`, { latency_ms: Date.now() - start, fallback_used: fallback, validation_failures: validation });
    const callWithFallback = async <T,>(feature: string, action: string, payload: any, fallback: () => T, validate: (v: any) => T): Promise<T> => {
        if (state.mode === 'Rule-based')
            return fallback();
        const started = Date.now();
        try {
            const raw = await aiCall(action, payload);
            const out = validate(raw);
            recordAi(feature, started, false, 'AI response accepted');
            return out;
        }
        catch (e) {
            recordAi(feature, started, true, e instanceof Error ? e.message : 'Fallback used', e instanceof Error && /valid|schema|evidence|source step/i.test(e.message) ? e.message : '');
            setAiNote(navigator.onLine ? 'Using a simple step for now.' : 'Offline: using simple steps.');
            return fallback();
        }
    };
    const validateLadder = (v: any): LadderItem[] => {
        const parsed = stepResponse.safeParse(v);
        if (!parsed.success)
            throw new Error('Step validation failed');
        const ordered = [...parsed.data.steps].sort((a, b) => a.minutes - b.minutes);
        if (ordered.some((x, i) => x.minutes !== mins[i] || wordCount(x.text) < 5 || wordCount(x.text) > 16) || new Set(ordered.map(x => x.text.toLowerCase())).size !== 4)
            throw new Error('Step ladder did not pass validation');
        return ordered.map((x, i) => ({ text: x.text, minutes: mins[i], ai: true }));
    };
    // Write task-specific steps once, when the task is created, and save them on the task.
    const generateLadder = async (task: Pick<Task, 'title' | 'project' | 'why' | 'barrier' | 'dueDate'>, fallback: LadderItem[]) =>
        callWithFallback<LadderItem[]>('decompose', 'decompose', { title: task.title, project: task.project, why: task.why, barrier: task.barrier, dueDate: task.dueDate, energy: state.energy, time: state.minutes, profile: profileLine(state.profile) }, () => fallback, validateLadder);
    const fillLaddersInBackground = async (tasks: Task[]) => {
        if (state.mode !== 'AI-assisted' || aiStatus === 'unavailable')
            return;
        setGenerating(g => [...g, ...tasks.map(t => t.id)]);
        await Promise.all(tasks.map(async t => {
            const ladder = await generateLadder(t, t.ladder);
            if (ladder !== t.ladder && ladder.some(x => x.ai))
                updateTask(t.id, x => x.completed.length ? x : { ...x, ladder });
            setGenerating(g => g.filter(id => id !== t.id));
        }));
    };
    const upgradeChunks = async (task: Task, plan: Chunk[]) => {
        if (state.mode !== 'AI-assisted' || aiStatus === 'unavailable')
            return;
        if (task.ladder.slice(1).every(x => x.ai) && plan.length <= 5)
            return;
        setChunksLoading(true);
        const source = task.resources.find(r => r.text && r.text.trim().length > 30)?.text?.slice(0, 2000) || '';
        const out = await callWithFallback<{ text: string; doneWhen?: string }[] | null>('chunks', 'chunks', { title: task.title, project: task.project, why: task.why, barrier: task.barrier, energy: state.energy, time: plan.reduce((a, c) => a + c.minutes, 0), chunks: plan.map(c => ({ name: c.name, minutes: c.minutes })), profile: profileLine(state.profile), source }, () => null, v => {
            const parsed = chunkResponse.safeParse(v);
            if (!parsed.success || parsed.data.chunks.length !== plan.length)
                throw new Error('Invalid chunk plan');
            return parsed.data.chunks;
        });
        if (planCtx.current.id === task.id)
            setChunksLoading(false);
        if (out)
            updateSession(task.id, x => x.steps.length === out.length && x.steps.every((c, i) => c.minutes === plan[i]?.minutes) ? { ...x, steps: x.steps.map((c, i) => c.ai === false || x.doneIdx.includes(i) ? c : ({ ...c, text: out[i].text, doneWhen: out[i].doneWhen || c.doneWhen, ai: true })) } : x);
    };
    const startTask = (task: Task, index: number, reason = '', opts: { minutes?: State['minutes']; energy?: State['energy'] } = {}) => {
        const minutesNow = opts.minutes ?? state.minutes, energyNow = opts.energy ?? state.energy;
        const resumed = task.status === 'parked' && !!task.parked;
        const t = now(state);
        const gapDays = resumed && task.parked ? age(task.parked.parkedAt, state) : 0;
        const planMinutes = gapDays >= 7 ? Math.min(minutesNow, 10) : minutesNow;
        const resumeNote = resumed && task.parked ? task.parked.note : '';
        const resumeWhere = resumed ? (task.parked?.reopenAt || task.resources[0]?.label || '') : '';
        planCtx.current = { id: task.id, note: resumeNote, where: resumeWhere };
        const saved = task.session && !isSessionDone(task.session) ? task.session : null;
        const plan = saved ? saved.steps : buildChunks(task, planMinutes, energyNow, resumeNote, resumeWhere);
        const sessionToUse = saved ? pauseTimer(saved) : newSession(plan, planMinutes, energyNow);
        // Only one timer runs at a time: pause any other task's session.
        setState(s => ({ ...s, tasks: s.tasks.map(x => x.id === task.id
            ? { ...x, status: 'in progress', session: sessionToUse, currentSize: fitSize(index as Size, state), lastActiveAt: t, firstStartedAt: x.firstStartedAt || t, sessionStep: 0, history: [...x.history, { at: t, action: resumed ? 'resumed' : 'step_started', step: x.ladder[Math.max(0, index)]?.text }] }
            : x.session?.endsAt ? { ...x, session: pauseTimer(x.session) } : x) }));
        setActiveIndex(0);
        navigate(`/session/${task.id}`);
        setChunksLoading(false);
        setEditingChunk(-1);
        setShowWelcome(false);
        if (!saved)
            upgradeChunks(task, plan);
        setParkNote(task.parked?.note || '');
        setParkReason(task.parked?.reason || 'Interrupted');
        setParkRemind(task.parked?.remind ?? true);
        setParkReopen(task.parked?.reopenAt || task.resources[0]?.position || '');
        setProgressNote(task.parked?.doneSoFar || task.parked?.note || '');
        log(resumed ? 'resume' : 'step_started', task.id, reason);
        if (!task.firstStartedAt)
            log('task_initiation', task.id, `Created to first start: ${Math.max(0, t - task.createdAt)}ms`);
        if (resumed)
            log('resumed', task.id, reason);
    };
    const changeSize = async (delta: -1 | 1, task = active || suggested, idx = active ? activeIndex : suggestedIndex) => {
        if (!task)
            return;
        const current = task.ladder[idx];
        if (delta < 0 && idx <= 0) {
            notify('This is already the smallest step.');
            return;
        }
        if (delta > 0 && idx >= 3) {
            notify('This is already the largest step.');
            return;
        }
        const target = Math.max(0, Math.min(3, (idx + delta))) as Size;
        if (delta === 1 && mins[target] > available(state)) {
            notify('This is the biggest step that fits your time.');
            return;
        }
        if (state.mode === 'Rule-based') {
            updateTask(task.id, t => ({ ...t, currentSize: target }));
            log('step_adjusted', task.id, delta < 0 ? 'Too big' : 'Too small');
            notify(`Using the ${labels[target].toLowerCase()} step.`);
            return;
        }
        const fallback = () => ({ ...current, text: delta < 0 ? (target === 0 ? `Open the materials for “${task.title}” and write one line.` : `Do one smaller part of: ${task.title}`) : (target === 3 ? `Work on the main part of “${task.title}” for 45 minutes.` : `Continue “${task.title}” with one more concrete action.`), minutes: mins[target] });
        const replacement = await callWithFallback('resize', 'resize', { task: { title: task.title, objective: task.why || task.title, current: current.text, currentMinutes: current.minutes, targetMinutes: mins[target], direction: delta < 0 ? 'smaller' : 'larger', energy: state.energy, time: state.minutes } }, fallback, v => {
            const parsed = resizeResponse.safeParse(v);
            if (!parsed.success || parsed.data.step.minutes !== mins[target])
                throw new Error('Invalid resized step');
            return parsed.data.step;
        });
        updateTask(task.id, t => ({ ...t, ladder: t.ladder.map((x, i) => i === idx ? { ...x, ...replacement, ai: state.mode === 'AI-assisted' } : x), currentSize: target }));
        log('step_adjusted', task.id, delta < 0 ? 'Too big' : 'Too small');
        notify(delta < 0 ? 'Made the step smaller.' : 'Made the step bigger.');
    };
    const anotherWay = async (task: Task, idx: number) => {
        const result = await callWithFallback('resize', 'decompose', { title: task.title, why: task.why, barrier: task.barrier, energy: state.energy, time: state.minutes }, () => ({ steps: task.ladder.map(x => ({ text: x.text, minutes: x.minutes })) }), v => {
            const parsed = stepResponse.safeParse(v);
            if (!parsed.success)
                throw new Error('Invalid alternate steps');
            return parsed.data;
        });
        const replacement = result.steps.find(x => x.minutes === mins[idx]);
        if (replacement) {
            updateTask(task.id, t => ({ ...t, ladder: t.ladder.map((x, i) => i === idx ? { ...x, text: replacement.text, ai: state.mode === 'AI-assisted' } : x) }));
            notify('Here’s another way to approach this step.');
        }
    };
    const openSuggested = () => {
        if (suggested) {
            log('step_suggested', suggested.id, `Suggested ${labels[suggestedSize]} step`);
            startTask(suggested, suggestedIndex, 'Suggested from your time and energy');
        }
    };
    const decideForMe = async () => {
        const candidates = sortedTasks.filter(t => t.status !== 'done for now');
        if (!candidates.length)
            return;
        const fallback = () => { const t = candidates[0]; return { taskId: t.id, step: ruleStep(t, fitSize(preferred(state), state)), minutes: mins[fitSize(preferred(state), state)], reason: t.status === 'parked' ? 'Because you left a note here and can pick up from it.' : t.dueDate ? `Because it is due ${new Date(t.dueDate).toLocaleDateString()} and fits your time.` : 'Because it is the oldest task waiting for a first step.' }; };
        const result = await callWithFallback('decide', 'decide', { tasks: candidates.map(t => ({ id: t.id, title: t.title, dueDate: t.dueDate, lastActiveAt: t.lastActiveAt, stepsDone: t.completed.length, parked: t.status === 'parked', preferredSize: t.currentSize })), time: state.minutes, preferredMinutes: mins[fitSize(preferred(state), state)], energy: state.energy }, fallback, v => {
            const parsed = decideResponse.safeParse(v);
            if (!parsed.success || !candidates.some(t => t.id === parsed.data.taskId) || parsed.data.minutes !== mins[fitSize(preferred(state), state)] || parsed.data.minutes > state.minutes)
                throw new Error('Invalid task choice');
            return parsed.data;
        });
        const task = candidates.find(t => t.id === result.taskId)!;
        updateTask(task.id, t => ({ ...t, ladder: t.ladder.map((x, i) => i === activeStepFor(t, fitSize(preferred(state), state)) ? { ...x, text: result.step, ai: state.mode === 'AI-assisted' } : x) }));
        notify(result.reason);
        startTask({ ...task, ladder: task.ladder.map((x, i) => i === activeStepFor(task, fitSize(preferred(state), state)) ? { ...x, text: result.step } : x) }, activeStepFor(task, fitSize(preferred(state), state)), result.reason);
    };
    const addTask = async () => {
        if (!newTask.title.trim())
            return;
        if (newTask.resourceType === 'link' && (newTask.resourceLabel.trim() || newTask.resourceValue.trim()) && !isSafeHttpUrl(newTask.resourceValue.trim())) {
            notify('Enter a full HTTP or HTTPS link.');
            return;
        }
        setBusy(true);
        setAiNote('');
        let ladder = ladderDraft;
        if (!ladderTouched) {
            ladder = await generateLadder(newTask, ladderDraft);
        }
        let resourceText = newTask.resourceType === 'link' ? '' : newTask.resourceValue;
        let resourceReadable = newTask.resourceType !== 'link' && resourceText.trim().length > 30;
        let resourceGenerated: {
            text: string;
            evidence: string;
        }[] = [];
        if (newTask.resourceType === 'link' && newTask.resourceValue.trim() && state.mode === 'AI-assisted') {
            const started = Date.now();
            try {
                const fetched = await aiCall('resource_steps', { title: newTask.title, resourceLabel: newTask.resourceLabel || newTask.resourceValue, url: newTask.resourceValue });
                resourceText = fetched.sourceText || '';
                resourceReadable = resourceText.length > 30;
                const parsedResource = resourceResponse.safeParse(fetched);
                resourceGenerated = parsedResource.success ? parsedResource.data.steps : [];
                log('ai_call', '', `resource_fetch: ${resourceReadable ? 'source read' : 'no readable source'}`, { latency_ms: Date.now() - started, fallback_used: !resourceReadable });
                if (!ladderTouched && resourceGenerated[0]?.text) {
                    ladder = ladder.map((x, i) => i === 0 ? { ...x, text: resourceGenerated[0].text, source: `Based on: ${newTask.resourceLabel || newTask.resourceValue} · “${resourceGenerated[0].evidence}”`, ai: true } : x);
                }
            }
            catch (e) {
                log('ai_call', '', `resource_fetch: ${e instanceof Error ? e.message : 'could not read'}`, { latency_ms: Date.now() - started, fallback_used: true });
                setAiNote('I couldn’t read this. Paste the text or describe it.');
            }
        }
        const resourceLabel = newTask.resourceLabel.trim() || (newTask.resourceType === 'link' ? newTask.resourceValue : resourceText.trim() ? 'Pasted notes' : '');
        const resources: Resource[] = resourceLabel ? [{ id: safeId(), label: resourceLabel, type: newTask.resourceType === 'link' ? 'link' : newTask.resourceType === 'file' ? 'file' : 'note', url: newTask.resourceType === 'link' ? newTask.resourceValue : undefined, text: resourceText, readable: resourceReadable, createdAt: now(state), generatedSteps: resourceGenerated }] : [];
        if (!ladderTouched && resourceReadable && resources[0] && !resourceGenerated.length) {
            const grounded = await callWithFallback('resource_steps', 'resource_steps', { title: newTask.title, resourceLabel: resources[0].label, sourceText: resourceText }, () => ({ steps: [{ text: `Read the first relevant paragraph in ${resources[0].label} and note one point.`, evidence: '', source: `Based on the title only: ${resources[0].label}` }] }), v => {
                const parsed = resourceResponse.safeParse(v);
                if (!parsed.success)
                    throw new Error('No source steps');
                const found = parsed.data.steps.find(x => resourceText.toLowerCase().includes(x.evidence.toLowerCase()));
                if (!found)
                    throw new Error('No verifiable evidence phrase');
                return { steps: [{ text: found.text, evidence: found.evidence, source: `Based on: ${resources[0].label} · “${found.evidence}”` }] };
            });
            if (grounded.steps[0])
                ladder = ladder.map((x, i) => i === 0 ? { ...x, text: grounded.steps[0].text, source: grounded.steps[0].source, ai: state.mode === 'AI-assisted' } : x);
        }
        if (resourceLabel && !resourceReadable) {
            setAiNote(newTask.resourceType === 'link' && state.mode === 'Rule-based' ? 'Link saved. Switch to AI-assisted mode to read its text for a step.' : 'I couldn’t read this. Paste the text or describe it.');
            ladder = ladder.map((x, i) => i === 0 ? { ...x, source: `Based on the title only: ${resourceLabel}` } : x);
        }
        const t = makeTask(safeId(), newTask.title.trim(), ladder, now(state), { project: newTask.project, why: newTask.why, dueDate: newTask.dueDate, barrier: newTask.barrier, resources });
        if (editTaskId) {
            updateTask(editTaskId, x => ({ ...x, title: t.title, project: t.project, why: t.why, dueDate: t.dueDate, barrier: t.barrier, ladder: t.ladder, resources: resources.length ? resources : x.resources }));
            log('step_edited', editTaskId, 'Task and step ladder edited');
            setEditTaskId('');
        }
        else {
            setState(s => ({ ...s, tasks: [t, ...s.tasks] }));
            log('task_created', t.id, t.title);
        }
        setShowAdd(false);
        setFirstRun(false);
        setNewTask({ title: '', project: '', why: '', dueDate: '', barrier: '', resourceLabel: '', resourceValue: '', resourceType: 'note' });
        setLadderDraft(defaultLadder('your task', ''));
        setLadderTouched(false);
        setBusy(false);
        notify('Your task is ready.');
    };
    const extractFile = async (file: File) => {
        if (file.size > 2 * 1024 * 1024)
            throw new Error('Please use a file smaller than 2 MB.');
        if (file.name.toLowerCase().endsWith('.txt') || file.name.toLowerCase().endsWith('.md'))
            return await file.text();
        if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
            const pdfjs = await import('pdfjs-dist');
            pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${(pdfjs as any).version}/pdf.worker.min.mjs`;
            const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
            let text = '';
            for (let i = 1; i <= Math.min(pdf.numPages, 40); i++) {
                const page = await pdf.getPage(i);
                const content = await page.getTextContent();
                text += (content.items as any[]).map(x => x.str || '').join(' ') + '\n';
            }
            return text.slice(0, 50000);
        }
        throw new Error('Choose a .txt, .md or text-based PDF file.');
    };
    const addResourceToTask = async (task: Task, file?: File) => {
        if (resourceKind === 'link' && !isSafeHttpUrl(resourceValue.trim()))
            throw new Error('Enter a full HTTP or HTTPS link.');
        let textContent = '';
        let label = '';
        let type: 'link' | 'note' | 'file' = 'note';
        let url = '';
        let rGenerated: {
            text: string;
            evidence: string;
        }[] = [];
        if (file) {
            textContent = await extractFile(file);
            label = file.name;
            type = 'file';
        }
        else if (resourceKind === 'file') {
            textContent = resourceValue;
            label = resourceName || 'Uploaded file';
            type = 'file';
        }
        else if (resourceKind === 'link' && state.mode === 'AI-assisted') {
            url = resourceValue;
            label = resourceName || url;
            type = 'link';
            const started = Date.now();
            try {
                const data = await aiCall('resource_steps', { title: task.title, resourceLabel: label, url });
                textContent = data.sourceText || '';
                rGenerated = data.steps || [];
                log('ai_call', task.id, 'resource_fetch: source read', { latency_ms: Date.now() - started, fallback_used: !textContent });
            }
            catch (e) {
                textContent = '';
                log('ai_call', task.id, `resource_fetch: ${e instanceof Error ? e.message : 'could not read'}`, { latency_ms: Date.now() - started, fallback_used: true });
            }
        }
        else if (resourceKind === 'link') {
            url = resourceValue;
            label = resourceName || url;
            type = 'link';
        }
        else {
            textContent = resourceValue;
            label = resourceName || 'Pasted notes';
            type = 'note';
        }
        const readable = textContent.trim().length > 30;
        const r: Resource = { id: safeId(), label, type, url: url || undefined, text: textContent, readable, createdAt: now(state), generatedSteps: rGenerated };
        updateTask(task.id, t => ({ ...t, resources: [...t.resources, r] }));
        return r;
    };
    const resourceSteps = async (task: Task, res: Resource) => {
        if (res.generatedSteps?.length) {
            const parsedGenerated = resourceResponse.safeParse({ steps: res.generatedSteps });
            const valid = parsedGenerated.success ? parsedGenerated.data.steps.filter(x => res.text?.toLowerCase().includes(x.evidence.toLowerCase())) : [];
            if (valid.length)
                return { steps: valid.map(x => ({ text: x.text, minutes: 2, source: `Based on: ${res.label} · “${x.evidence}”`, ai: true })) };
        }
        const fallback = () => ({ steps: task.ladder.map(x => ({ ...x, source: 'Based on the title only' })) });
        const result = await callWithFallback('resource_steps', 'resource_steps', { title: task.title, resourceLabel: res.label, sourceText: res.text || '', url: res.url }, fallback, v => {
            const parsed = resourceResponse.safeParse(v);
            if (!parsed.success)
                throw new Error('No resource steps');
            const verified = parsed.data.steps.filter((x: any) => (res.text || '').toLowerCase().includes(x.evidence.toLowerCase()));
            return { steps: verified.length ? verified.map((x: any) => ({ text: x.text, minutes: 2, source: `Based on: ${res.label} · “${x.evidence}”`, ai: true })) : fallback().steps };
        });
        return result;
    };
    const savePark = async () => {
        if (!active)
            return;
        const note = parkNote.trim() || progressNote.trim() || active.parked?.note || 'Paused here. You can pick this up when you return.';
        let summary: any = { doneSoFar: '', stoppedAt: note, blockers: parkReason, resources: active.resources.map(r => r.label), nextAction: '' };
        if (state.mode === 'AI-assisted' && note) {
            summary = await callWithFallback('park_summary', 'park_summary', { title: active.title, note, reason: parkReason, resources: active.resources.map(r => r.label) }, () => summary, v => {
                const parsed = parkResponse.safeParse(v);
                if (!parsed.success || parsed.data.resources.some(x => !active.resources.some(r => r.label === x)))
                    throw new Error('Invalid park summary');
                return parsed.data;
            });
        }
        confirmPark({ ...summary, _note: note, _taskId: active.id });
    };
    const confirmPark = (summary: any) => {
        if (!active)
            return;
        const note = summary._note || parkNote || 'Paused here.';
        updateTask(active.id, t => ({ ...t, status: 'parked', lastActiveAt: now(state), parked: { note, reason: parkReason, remind: parkRemind, parkedAt: now(state), reopenAt: parkReopen.trim() || undefined, doneSoFar: summary.doneSoFar, stoppedAt: summary.stoppedAt, blockers: summary.blockers, nextAction: summary.nextAction }, resources: parkReopen.trim() && t.resources.length ? t.resources.map((r, i) => i === 0 ? { ...r, position: parkReopen.trim() } : r) : t.resources, history: [...t.history, { at: now(state), action: 'parked' }] }));
        updateTask(active.id, t => ({ ...t, session: t.session && !isSessionDone(t.session) ? { ...pauseTimer(t.session), pausedAt: Date.now() } : null }));
        log('parked', active.id, parkReason);
        setScreen('home');
        setShowPark(false);
        setParkNote('');
        setParkReopen('');
        setParkSummary(null);
        notify('Saved. You’ll see this first when you come back.');
    };
    const goChunk = (i: number) => {
        if (!active)
            return;
        updateSession(active.id, x => goToStep(x, i));
        setEditingChunk(-1);
    };
    const completeChunk = () => {
        const c = chunks[chunkIdx];
        if (!active || !c || !session)
            return;
        if (sessionDone) {
            setParkNote(progressNote.trim() || active.parked?.note || '');
            setParkReason('Done for today');
            setShowPark(true);
            return;
        }
        const before = active;
        const wasLast = isSessionDone(completeStep(session));
        updateTask(active.id, t => ({ ...t, session: t.session ? completeStep(t.session) : t.session, completed: [...t.completed, c.text], status: 'in progress', lastActiveAt: now(state), history: [...t.history, { at: now(state), action: 'step_confirmed', step: c.text }], saved: t.saved || active.resources.length > 0 }));
        log('step_confirmed', active.id, c.text);
        setEditingChunk(-1);
        const undo = () => {
            setState(s => ({ ...s, tasks: s.tasks.map(t => t.id === before.id ? before : t) }));
            setShowFeedback(false);
            setShowPark(false);
            log('step_undone', before.id, c.text);
            notify('Step marked as not done.');
        };
        if (wasLast) {
            setParkNote(progressNote.trim() || active.parked?.note || '');
            setParkReason('Done for today');
            setShowPark(true);
            notify('All steps done. That’s enough for now.', { label: 'Undo', run: undo });
        }
        else {
            notify('Step done.', { label: 'Undo', run: undo });
            if (chunkIdx === 0 && !active.feedbackAsked)
                setShowFeedback(true);
        }
    };
    // Steps now advance as soon as they are done, so answering feedback has nothing left to do.
    const advanceSession = () => { };
    const leaveSession = () => {
        if (active?.session)
            updateSession(active.id, x => ({ ...pauseTimer(x), pausedAt: Date.now() }));
        navigate('/');
    };
    const markFinished = () => {
        if (!active)
            return;
        updateTask(active.id, t => ({ ...t, status: 'done for now', parked: null, session: null, lastActiveAt: now(state), history: [...t.history, { at: now(state), action: 'task_finished' }] }));
        log('task_finished', active.id, active.title);
        setScreen('home');
        notify('Marked as finished.');
    };
    const resizePlan = (delta: -1 | 1) => {
        if (!active || !session)
            return;
        const total = chunks.reduce((a, c) => a + c.minutes, 0);
        const options = [10, 25, 45];
        const target = delta < 0 ? [...options].reverse().find(o => o < total) : options.find(o => o > total);
        if (!target) {
            notify(delta < 0 ? 'This is already the shortest session.' : 'This is already the longest session.');
            return;
        }
        const plan = buildChunks(active, target, state.energy, planCtx.current.note, planCtx.current.where);
        setState(s => ({ ...s, minutes: target as 10 | 25 | 45 }));
        updateSession(active.id, x => replacePlan(x, plan, target));
        setEditingChunk(-1);
        log('step_adjusted', active.id, delta < 0 ? 'Too big' : 'Too small');
        notify(`Session is now ${target} minutes.`);
        upgradeChunks(active, plan);
    };
    const makeSmaller = async () => {
        if (!active || !session)
            return;
        const cur = session.steps[session.index];
        const parts = cur && templateSmaller(cur);
        if (!cur || !parts) {
            notify('This step is already as small as it gets.');
            return;
        }
        const at = session.index, taskId = active.id;
        updateSession(taskId, x => replaceCurrentStep(x, parts));
        log('step_adjusted', taskId, 'Too big');
        notify(`Split into ${parts.length} smaller steps.`);
        if (state.mode !== 'AI-assisted' || aiStatus === 'unavailable')
            return;
        const ms = smallerMinutes(cur.minutes)!;
        const better = await callWithFallback<{ text: string; doneWhen?: string }[] | null>('smaller', 'smaller', { title: active.title, step: cur.text, minutes: ms, profile: profileLine(state.profile) }, () => null, v => {
            const parsed = smallerResponse.safeParse(v);
            if (!parsed.success || parsed.data.steps.length !== ms.length)
                throw new Error('Invalid smaller steps');
            return parsed.data.steps;
        });
        setAiNote('');
        // Only replace the template texts if the person hasn't changed them meanwhile.
        if (better)
            updateSession(taskId, x => parts.every((p, i) => x.steps[at + i]?.text === p.text) ? { ...x, steps: x.steps.map((c, j) => j >= at && j < at + parts.length ? { ...c, text: better[j - at].text, doneWhen: better[j - at].doneWhen || c.doneWhen, ai: true } : c) } : x);
    };
    // Step edits save as you type.
    const editStep = (i: number, text: string) => {
        if (active)
            updateSession(active.id, x => editStepText(x, i, text));
    };
    const openStepEditor = (i: number) => {
        setChunkDraft(chunks[i]?.text || '');
        setEditingChunk(i);
    };
    const closeStepEditor = () => {
        if (!active || editingChunk < 0)
            return;
        const text = chunks[editingChunk]?.text.trim() || '';
        if (!text)
            editStep(editingChunk, chunkDraft);
        else if (text !== chunkDraft)
            log('step_edited', active.id, 'Step edited');
        setEditingChunk(-1);
    };
    const saveChunkEdit = closeStepEditor;
    const [showPaste, setShowPaste] = useState(false);
    const [pasteText, setPasteText] = useState('');
    const togglePin = (id: string) => {
        const t = state.tasks.find(x => x.id === id);
        if (!t)
            return;
        if (!t.pinned && state.tasks.filter(x => x.pinned).length >= MAX_PINNED) {
            notify(`You can pin up to ${MAX_PINNED} tasks. Unpin one first.`);
            return;
        }
        updateTask(id, x => ({ ...x, pinned: !x.pinned }));
        log(t.pinned ? 'task_unpinned' : 'task_pinned', id);
    };
    const deleteTask = (id: string) => {
        const at = state.tasks.findIndex(x => x.id === id);
        const t = state.tasks[at];
        if (!t)
            return;
        setState(s => {
            const { [id]: _gone, ...rest } = s.tombstones;
            return { ...s, tasks: s.tasks.filter(x => x.id !== id), tombstones: { ...rest, [id]: Date.now() } };
        });
        log('task_deleted', id, t.title);
        notify('Task deleted.', { label: 'Undo', run: () => {
                setState(s => {
                    const { [id]: _gone, ...rest } = s.tombstones;
                    const tasks = [...s.tasks];
                    tasks.splice(Math.min(at, tasks.length), 0, t);
                    return { ...s, tasks, tombstones: rest };
                });
                log('task_restored', id, t.title);
                notify('Task restored.');
            } });
    };
    const openEdit = (t: Task) => {
        setNewTask({ title: t.title, project: t.project, why: t.why, dueDate: t.dueDate, barrier: t.barrier, resourceLabel: '', resourceValue: '', resourceType: 'note' });
        setLadderDraft(t.ladder);
        setLadderTouched(true);
        setEditTaskId(t.id);
        setShowAdd(true);
    };
    const pasteTasks = () => {
        const titles = parseTaskList(pasteText);
        if (!titles.length)
            return;
        const t0 = now(state);
        const barrier = defaultBarrier(state.profile);
        const tasks = titles.map((title, i) => makeTask(safeId(), title, defaultLadder(title, barrier), t0 + i, { barrier }));
        setState(s => ({ ...s, tasks: [...tasks, ...s.tasks], events: [...s.events, ...taskCreatedEvents(s, tasks)] }));
        setPasteText('');
        setShowPaste(false);
        notify(`Added ${tasks.length} task${tasks.length === 1 ? '' : 's'}.`);
        fillLaddersInBackground(tasks);
    };
    const saveProgressNote = () => {
        if (!active || !progressNote.trim())
            return;
        const note = progressNote.trim();
        updateTask(active.id, t => ({ ...t, learnings: [...t.learnings.filter(x => x !== note), note], lastActiveAt: now(state), history: [...t.history, { at: now(state), action: 'progress_note_saved', step: note }] }));
        log('progress_note_saved', active.id, note);
        notify('Progress note saved with this task.');
    };
    const answerFeedback = (answer: string) => {
        if (!active)
            return;
        updateTask(active.id, t => ({ ...t, feedbackAsked: true, feedback: answer, learnings: feedbackNote.trim() ? [...t.learnings, feedbackNote.trim()] : t.learnings, history: [...t.history, { at: now(state), action: 'easier_response', step: answer }] }));
        setFeedbackNote('');
        log('easier_response', active.id, answer);
        setShowFeedback(false);
        advanceSession();
    };
    const reopen = (task: Task, size: Size) => { updateTask(task.id, t => ({ ...t, parked: t.parked ? { ...t.parked } : null })); startTask(task, size, 'Welcome back return'); };
    const oldParked = state.tasks.filter(t => t.status === 'parked' && t.parked && t.parked.remind).sort((a, b) => a.parked!.parkedAt - b.parked!.parkedAt).find(t => age(t.parked!.parkedAt, state) >= 2 && state.lastWelcomeDay !== dateKey(vnow));
    useEffect(() => {
        if (!firstRun && oldParked && screen === 'home' && location.pathname === '/' && !showWelcome) {
            const days = age(oldParked.parked!.parkedAt, state);
            let size: Size = days >= 7 || state.energy === 'Low' ? 0 : 1;
            setWelcomeTask(oldParked.id);
            setWelcomeSize(size);
            setShowWelcome(true);
            setState(s => ({ ...s, lastWelcomeDay: dateKey(now(s)) }));
            log('welcome_back_shown', oldParked.id, `${days} days away`);
        }
    }, [oldParked?.id, screen, location.pathname, showWelcome, firstRun]);
    const untouched = state.nudges[1] ? state.tasks.find(t => t.status !== 'done for now' && t.status !== 'parked' && age(t.lastActiveAt, state) >= 2 && !state.bannerDismissed.includes(t.id)) : undefined;
    const earlyNudge = state.nudges[0] ? state.tasks.map(t => {
        if (!t.dueDate || t.status === 'done for now')
            return null;
        const due = new Date(`${t.dueDate}T23:59:59`).getTime();
        const span = due - t.createdAt;
        const ratio = span > 0 ? (vnow - t.createdAt) / span : 0;
        const milestone = [75, 50, 25].find(m => ratio >= m / 100 && !state.events.some(e => e.task_id === t.id && e.details === `Early nudge ${m}%`));
        return milestone ? { task: t, milestone } : null;
    }).find(Boolean) : undefined;
    const followUp = state.nudges[2] ? state.tasks.find(t => t.resources.some(r => !r.used && age(r.createdAt || t.createdAt, state) >= 3) && !state.events.some(e => e.task_id === t.id && e.event_type === 'resource_followup_shown')) : undefined;
    useEffect(() => {
        if (untouched && !state.events.some(e => e.event_type === 'nudge_shown' && e.task_id === untouched.id && now(state) - new Date(e.time_virtual).getTime() < 2 * DAY))
            log('nudge_shown', untouched.id, 'Two days without activity');
        else if (earlyNudge)
            log('nudge_shown', earlyNudge.task.id, `Early nudge ${earlyNudge.milestone}%`);
        else if (followUp) {
            log('resource_followup_shown', followUp.id, 'Three days after saving a resource');
            log('nudge_shown', followUp.id, 'Resource follow-up after three days');
        }
    }, [untouched?.id, earlyNudge?.task.id, earlyNudge?.milestone, followUp?.id]);
    const nudge = (action: 'Do 2 minutes' | 'Later' | 'Stop reminding me') => {
        if (!untouched)
            return;
        if (action === 'Later')
            setState(s => ({ ...s, tasks: s.tasks.map(t => t.id === untouched.id ? { ...t, ignoredNudges: t.ignoredNudges + 1, lastActiveAt: now(s) } : t) }));
        if (action === 'Stop reminding me')
            setState(s => ({ ...s, bannerDismissed: [...s.bannerDismissed, untouched.id], tasks: s.tasks.map(t => t.id === untouched.id ? { ...t, ignoredNudges: t.ignoredNudges + 1 } : t) }));
        log(action === 'Do 2 minutes' ? 'nudge_acted_on' : action === 'Later' ? 'nudge_snoozed' : 'nudge_dismissed', untouched.id, action);
        if (action === 'Do 2 minutes')
            startTask(untouched, 0, 'Gentle reminder');
    };
    const earlyAction = (action: 'Do 2 minutes' | 'Later' | 'Stop reminding me') => {
        if (!earlyNudge)
            return;
        const t = earlyNudge.task;
        log(action === 'Do 2 minutes' ? 'nudge_acted_on' : action === 'Later' ? 'nudge_snoozed' : 'nudge_dismissed', t.id, `Early nudge ${earlyNudge.milestone}% · ${action}`);
        if (action === 'Do 2 minutes')
            startTask(t, 0, 'Early deadline nudge');
    };
    const clearAllData = () => {
        if (confirm('Clear all tasks, settings and research events from this browser?')) {
            const fresh = initialState();
            fresh.tasks = [];
            fresh.events = [];
            setState(fresh);
            setFirstRun(false);
            setShowTest(false);
            setScreen('home');
            clearStoredState();
        }
    };
    const loadSamples = () => { const tasks = seedTasks(); setState(s => ({ ...s, tasks, events: [...s.events, ...tasks.map(t => ({ participant_code: s.participant, session_id: s.sessionId, mode: s.mode, event_type: 'task_created', task_id: t.id, time_virtual: new Date(now(s)).toISOString(), time_real: new Date().toISOString(), details: t.title }))] })); notify('Sample tasks loaded.'); };
    const exportEvents = () => { const blob = new Blob([csv(state.events)], { type: 'text/csv' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'next-step-research-events.csv'; a.click(); URL.revokeObjectURL(url); };
    const copyEvents = () => navigator.clipboard?.writeText(csv(state.events));
    const derived = useMemo(() => { const modes: Mode[] = ['AI-assisted', 'Rule-based']; return modes.map(mode => { const rows = state.events.filter(e => e.mode === mode); const first = rows.filter(e => e.event_type === 'task_initiation'); const resume = rows.filter(e => e.event_type === 'resume'); const resumeDurations = resume.map(r => { const prior = rows.filter(e => e.event_type === 'parked' && e.task_id === r.task_id && new Date(e.time_virtual).getTime() < new Date(r.time_virtual).getTime()).sort((a, b) => new Date(a.time_virtual).getTime() - new Date(b.time_virtual).getTime()); return prior.length ? new Date(r.time_virtual).getTime() - new Date(prior[prior.length - 1].time_virtual).getTime() : null; }).filter((x): x is number => x !== null); return { mode, sessions: new Set(rows.map(e => e.session_id)).size, initiations: first.length, avgStart: first.length ? Math.round(first.reduce((a, e) => a + Number(e.details.match(/(\d+)ms/)?.[1] || 0), 0) / first.length) : 0, resumes: resume.length, avgResume: resumeDurations.length ? Math.round(resumeDurations.reduce((a, b) => a + b, 0) / resumeDurations.length) : 0, adjustments: rows.filter(e => e.event_type === 'step_adjusted').length, ignored: rows.filter(e => e.event_type === 'nudge_snoozed' || e.event_type === 'nudge_dismissed').length }; }); }, [state.events]);
    const patterns = useMemo(() => { const finished = state.events.filter(e => e.event_type === 'step_confirmed'); const bySize = state.tasks.flatMap(t => t.history.filter(h => h.action === 'step_confirmed').map(h => t.ladder.findIndex(x => x.text === h.step))).filter(i => i >= 0); const sizeCounts = [0, 1, 2, 3].map(size => ({ size, count: bySize.filter(x => x === size).length })).sort((a, b) => b.count - a.count); const size = bySize.length ? mins[sizeCounts[0].size] : 0; const barriers = state.tasks.map(t => t.barrier).filter(Boolean); const common = barriers.sort((a, b) => barriers.filter(x => x === b).length - barriers.filter(x => x === a).length)[0] || 'Not enough data'; const periods = finished.map(e => { const h = new Date(e.time_virtual).getHours(); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'; }); const timeOfDay = periods.sort((a, b) => periods.filter(x => x === b).length - periods.filter(x => x === a).length)[0] || 'not enough data'; return { count: new Set(finished.map(e => e.session_id)).size, size, common, timeOfDay }; }, [state.events, state.tasks]);
    const generatePatterns = async () => {
        if (patterns.count < 5)
            return;
        setPatternBusy(true);
        const fallback = `Based on ${patterns.count} sessions, the most often completed step size was about ${patterns.size} minutes. Based on ${patterns.count} sessions, completions happened most often in the ${patterns.timeOfDay}, and the most common recorded barrier was ${patterns.common}.`;
        const out = await callWithFallback('insights_text', 'insights_text', { sessions: patterns.count, mostCommonBarrier: patterns.common, timeOfDay: patterns.timeOfDay, mostCommonFinishedStepMinutes: patterns.size, finishedSteps: state.events.filter(e => e.event_type === 'step_confirmed').length, stepSizeMinutes: patterns.size }, () => ({ text: fallback }), v => {
            const parsed = insightResponse.safeParse(v);
            if (!parsed.success || !parsed.data.text.includes(`Based on ${patterns.count} sessions`))
                throw new Error('Invalid insight');
            return parsed.data;
        });
        setInsightText(out.text);
        setPatternBusy(false);
    };
    const openResource = (r: Resource) => {
        if (r.type === 'link' && r.url) {
            if (!isSafeHttpUrl(r.url)) {
                notify('This link cannot be opened.');
                return;
            }
            window.open(r.url, '_blank', 'noopener,noreferrer');
            updateTask(active?.id || '', t => ({ ...t, resources: t.resources.map(x => x.id === r.id ? { ...x, used: true } : x) }));
        }
        else {
            if (active)
                updateTask(active.id, t => ({ ...t, resources: t.resources.map(x => x.id === r.id ? { ...x, used: true } : x) }));
            setPreviewResource(r);
        }
    };
    const holdStart = () => { hold.current = window.setTimeout(() => setShowTest(true), 1000); };
    const holdEnd = () => {
        if (hold.current)
            clearTimeout(hold.current);
    };
    const install = async () => {
        if (deferInstall) {
            await deferInstall.prompt();
            setDeferInstall(null);
        }
        else
            notify('On iPhone: Share, then Add to Home Screen. On Android: use the browser menu and choose Install app.');
    };
    const openAdd = () => { setEditTaskId(''); setNewTask({ title: '', project: '', why: '', dueDate: '', barrier: defaultBarrier(state.profile), resourceLabel: '', resourceValue: '', resourceType: 'note' }); setLadderTouched(false); setLadderDraft(defaultLadder('your task', '')); setShowAdd(true); };
    const taskCreatedEvents = (s: State, tasks: Task[]) => tasks.map(t => ({ participant_code: s.participant, session_id: s.sessionId, mode: s.mode, event_type: 'task_created', task_id: t.id, time_virtual: new Date(now(s)).toISOString(), time_real: new Date().toISOString(), details: t.title }));
    const startWithTasks = () => {
        const titles = firstTasks.map(x => x.trim()).filter(Boolean);
        if (!titles.length)
            return;
        const t0 = Date.now();
        const barrier = defaultBarrier(state.profile);
        const tasks = titles.map((title, i) => makeTask(safeId(), title, defaultLadder(title, barrier), t0 + i, { barrier }));
        setState(s => ({ ...s, tasks, events: [...s.events, ...taskCreatedEvents(s, tasks)] }));
        setFirstRun(false);
        fillLaddersInBackground(tasks);
    };
    const saveProfile = (patch: Partial<Profile>) => setState(s => ({ ...s, profile: { ...s.profile, ...patch } }));
    const tipSeen = (id: string) => state.profile.tipsSeen.includes(id);
    const dismissTip = (id: string) => setState(s => s.profile.tipsSeen.includes(id) ? s : ({ ...s, profile: { ...s.profile, tipsSeen: [...s.profile.tipsSeen, id] } }));
    /** End of onboarding: save the profile, preset Today, and (if a task was named) go straight into a session. */
    const finishOnboarding = (profile: Profile, title: string) => {
        const p: Profile = { ...profile, onboardedAt: Date.now() };
        const d = defaultsFor(p, new Date().getHours());
        const barrier = defaultBarrier(p);
        const name = title.trim();
        const task = name ? makeTask(safeId(), name, defaultLadder(name, barrier), Date.now(), { barrier }) : null;
        setState(s => ({ ...s, ...d, defaultsDay: dateKey(Date.now()), profile: p, tasks: task ? [task] : [], events: task ? [...s.events, ...taskCreatedEvents(s, [task])] : s.events }));
        setFirstRun(false);
        log('onboarding_done', task?.id || '', profileLine(p) || 'skipped profile');
        if (task)
            startTask(task, 0, 'first task', d);
    };
    const startWithSamples = () => {
        const tasks = seedTasks();
        setState(s => ({ ...s, tasks, lastWelcomeDay: dateKey(now(s)), events: [...s.events, ...taskCreatedEvents(s, tasks)] }));
        setFirstRun(false);
    };
    const startOver = () => {
        if (!confirm('Clear your tasks and start over? This cannot be undone.'))
            return;
        clearStoredState();
        const fresh = initialState();
        fresh.tasks = [];
        fresh.events = [];
        setState(fresh);
        setFirstTasks(['', '', '']);
        setScreen('home');
        setShowTest(false);
        setFirstRun(true);
    };
    const sync = useSync({ firstRun, setFirstRun, notify: m => notify(m) });
    const planTotal = chunks.reduce((a, c) => a + c.minutes, 0);
    const curChunk = chunks[chunkIdx];
    const shorterPlan = [45, 25, 10].find(o => o < planTotal);
    const longerPlan = [10, 25, 45].find(o => o > planTotal);
    useEffect(() => {
        if (screen === 'step' && (!active || !active.session))
            navigate('/', { replace: true });
    }, [screen, active?.id, !!active?.session]);
    return { ...sync, saveProfile, tipSeen, dismissTip, finishOnboarding, showPaste, setShowPaste, pasteText, setPasteText, togglePin, deleteTask, openEdit, pasteTasks, session, sessionDone, toastAction, setToastAction, leaveSession, makeSmaller, editStep, openStepEditor, closeStepEditor, updateSession, chunks, chunkIdx, timer, timerOn, setTimer, setTimerOn, state, setState, firstRun, setFirstRun, screen, setScreen, activeId, setActiveId, activeIndex, setActiveIndex, showPark, setShowPark, showAdd, setShowAdd, showResourceAdd, setShowResourceAdd, resourceName, setResourceName, resourceValue, setResourceValue, resourceKind, setResourceKind, showTasks, setShowTasks, showTest, setShowTest, showPlan, setShowPlan, showWelcome, setShowWelcome, welcomeTask, setWelcomeTask, welcomeSize, setWelcomeSize, parkNote, setParkNote, parkReason, setParkReason, parkRemind, setParkRemind, parkReopen, setParkReopen, parkSummary, setParkSummary, toast, setToast, deferInstall, setDeferInstall, newTask, setNewTask, ladderDraft, setLadderDraft, ladderTouched, setLadderTouched, busy, setBusy, aiNote, setAiNote, previewResource, setPreviewResource, buddyDraft, setBuddyDraft, carryId, setCarryId, insightText, setInsightText, patternBusy, setPatternBusy, feedbackNote, setFeedbackNote, showFeedback, setShowFeedback, editingBuddyOpen, setEditingBuddyOpen, editTaskId, setEditTaskId, firstTasks, setFirstTasks, editingChunk, setEditingChunk, chunkDraft, setChunkDraft, progressNote, setProgressNote, welcomeNew, setWelcomeNew, pendingPick, setPendingPick, aiStatus, setAiStatus, chunksLoading, setChunksLoading, generating, setGenerating, pickIndex, setPickIndex, planCtx, hold, aiTimes, aiCache, vnow, active, sortedTasks, availableTasks, suggested, suggestedSize, suggestedIndex, log, updateTask, notify, ruleStep, aiCall, recordAi, callWithFallback, validateLadder, generateLadder, fillLaddersInBackground, upgradeChunks, startTask, changeSize, anotherWay, openSuggested, decideForMe, addTask, extractFile, addResourceToTask, resourceSteps, savePark, confirmPark, goChunk, completeChunk, advanceSession, markFinished, resizePlan, saveChunkEdit, saveProgressNote, answerFeedback, reopen, oldParked, untouched, earlyNudge, followUp, nudge, earlyAction, clearAllData, loadSamples, exportEvents, copyEvents, derived, patterns, generatePatterns, openResource, holdStart, holdEnd, install, openAdd, taskCreatedEvents, startWithTasks, startWithSamples, startOver, planTotal, curChunk, shorterPlan, longerPlan, navigate, location };
}
export type Controller = ReturnType<typeof useController>;
