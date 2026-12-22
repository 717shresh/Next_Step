import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Home, Users, CalendarDays, Plus, ChevronLeft, Play, Pause, Check, Download, Copy, Settings, RotateCcw, Trash2, FileText, Mic, ThumbsUp, ThumbsDown, X, ArrowRight, Upload } from 'lucide-react';
import { z } from 'zod';
type Size = 0 | 1 | 2 | 3;
type Tab = 'Today' | 'Buddy' | 'Review' | 'Settings';
type Mode = 'AI-assisted' | 'Rule-based';
type Resource = {
    id: string;
    label: string;
    type: 'link' | 'note' | 'file';
    url?: string;
    position?: string;
    text?: string;
    used?: boolean;
    readable?: boolean;
    createdAt?: number;
    generatedSteps?: {
        text: string;
        evidence: string;
    }[];
};
type LadderItem = {
    text: string;
    minutes: number;
    source?: string;
    ai?: boolean;
};
type Task = {
    id: string;
    title: string;
    project: string;
    why: string;
    dueDate: string;
    barrier: string;
    ladder: LadderItem[];
    currentSize: Size;
    status: 'not started' | 'in progress' | 'parked' | 'done for now';
    resources: Resource[];
    parked: {
        note: string;
        reason: string;
        remind: boolean;
        parkedAt: number;
        reopenAt?: string;
        doneSoFar?: string;
        stoppedAt?: string;
        blockers?: string;
        nextAction?: string;
    } | null;
    createdAt: number;
    lastActiveAt: number;
    history: {
        at: number;
        action: string;
        step?: string;
    }[];
    learnings: string[];
    completed: string[];
    feedback?: string;
    feedbackAsked?: boolean;
    firstStartedAt?: number;
    ignoredNudges: number;
    saved: boolean;
    sessionStep: number;
};
type EventRow = {
    participant_code: string;
    session_id: string;
    mode: Mode;
    event_type: string;
    task_id: string;
    time_virtual: string;
    time_real: string;
    latency_ms?: number;
    fallback_used?: boolean;
    validation_failures?: string;
    details: string;
};
type State = {
    tasks: Task[];
    events: EventRow[];
    virtualOffset: number;
    energy: 'Low' | 'Medium' | 'High';
    minutes: 10 | 25 | 45;
    buddyName: string;
    nudges: boolean[];
    sharedResources: boolean[];
    tab: Tab;
    mode: Mode;
    participant: string;
    sessionId: string;
    bannerDismissed: string[];
    lastWelcomeDay: string;
    patternsHidden: boolean;
    modeChosen?: boolean;
};
const DAY = 86400000, STORE = 'next-step-complete-v3';
const API_URL = `${(import.meta.env.VITE_API_BASE || '').replace(/\/$/, '')}/api/next-step-ai`;
const wordCount = (x: string) => x.trim().split(/\s+/).length;
const logoUrl = `${import.meta.env.BASE_URL}next-step-logo.webp`;
const headerLogoUrl = `${import.meta.env.BASE_URL}next-step-logo-header.webp`;
const labels = ['Tiny', 'Small', 'Medium', 'Large'];
const mins = [2, 10, 25, 45] as const;
type Chunk = {
    name: string;
    minutes: number;
    text: string;
    ai?: boolean;
};
const barriers = ['Don’t know where to start', 'It’s too big', 'Missing information', 'Low energy', 'Distracted', 'Something more urgent came up'];
const READING = /\b(read|reading|study|revise|revision|chapter|literature|lecture|paper|papers|article|textbook|syllabus)\b/i;
const MAKING = /\b(write|draft|prepare|make|create|design|record|build|present|presentation|slides?|submit|edit|code|plan|email|reply|call|fix|clean)\b/i;
export const isReadingTask = (title: string, project = '') => READING.test(`${title} ${project}`) && !MAKING.test(title);
const defaultLadder = (title: string, barrier: string, project = ''): LadderItem[] => {
    const reading = isReadingTask(title, project);
    const first = barrier === 'Low energy' ? 'Open what you need and look at it for 2 minutes. A light day is fine.' : barrier === 'Distracted' ? 'Close one thing, open only what you need, and look at it for 2 minutes.' : barrier === 'Something more urgent came up' ? 'Write a one-line note on where you would begin, then park it.' : reading ? `Open the reading for “${title}” and read one heading or paragraph.` : `Open what you need for “${title}” and write one line.`;
    const second = barrier === 'Don’t know where to start' ? 'Write one line describing what the first small piece looks like when done.' : barrier === 'Missing information' ? 'Write down what you are missing and who could tell you.' : reading ? `Read one short section for “${title}” and write 3 key points.` : `Write down the first three things you would do for “${title}”.`;
    return [
        { text: first, minutes: 2 },
        { text: second, minutes: 10 },
        { text: reading ? `Summarise one section of “${title}” in short notes.` : `Work on one clearly defined part of “${title}”.`, minutes: 25 },
        { text: reading ? `Read, summarise and connect one section of “${title}” to your work.` : `Keep going on the main part of “${title}”.`, minutes: 45 }
    ];
};
const makeTask = (id: string, title: string, ladder: LadderItem[], created: number, opts: Partial<Task> = {}): Task => ({ id, title, project: '', why: '', dueDate: '', barrier: '', ladder, currentSize: 1, status: 'not started', resources: [], parked: null, createdAt: created, lastActiveAt: created, history: [], learnings: [], completed: [], ignoredNudges: 0, saved: false, sessionStep: 0, ...opts });
const seedTasks = (): Task[] => {
    const n = Date.now();
    return [
        makeTask('literature', 'Literature review · Section 2', [{ text: 'Open the file and write one line', minutes: 2 }, { text: 'Reread the last paragraph and add one sentence', minutes: 10 }, { text: 'Outline 3 headings for section 2 of the literature review', minutes: 25 }, { text: 'Draft the first paragraph under each heading', minutes: 45 }], n - 4 * DAY, { project: 'Section 2 · Literature review', resources: [{ id: 'r1', label: 'Smith2019.pdf', type: 'file', position: 'Stopped at page 4', readable: false }, { id: 'r2', label: 'Note-taking tutorial', type: 'note', position: 'Stopped at minute 12', text: 'Saved tutorial notes. Resume at minute 12.' }], parked: { note: 'Finished the intro, methods section next.', reason: 'Interrupted', remind: true, parkedAt: n - 4 * DAY }, status: 'parked', saved: true, dueDate: new Date(n + 3 * DAY).toISOString().slice(0, 10) }),
        makeTask('chapter', 'Study chapter 3 for the entrance exam', [{ text: 'Open the chapter and read only the headings', minutes: 2 }, { text: 'Read the summary and write 3 key terms', minutes: 10 }, { text: 'Study one section for 25 minutes', minutes: 25 }, { text: 'Finish the chapter and answer 10 practice questions', minutes: 45 }], n - 3 * DAY, { dueDate: new Date(n + 5 * DAY).toISOString().slice(0, 10) }),
        makeTask('client', 'Reply to the client about changes', [{ text: 'Write just the greeting and first line', minutes: 2 }, { text: 'Jot three bullets of what you need to say', minutes: 10 }, { text: 'Draft the email from a starter template', minutes: 25 }, { text: 'Draft, read once and send', minutes: 45 }], n - 2 * DAY, { barrier: 'Missing information', dueDate: new Date(n + 2 * DAY).toISOString().slice(0, 10) }),
        makeTask('vendors', 'Compare the vendor proposals', [{ text: 'Open the first proposal and note its headline', minutes: 2 }, { text: 'Skim three proposals and note each price', minutes: 10 }, { text: 'Build a four-column comparison table', minutes: 25 }, { text: 'Write the first draft of the recommendation', minutes: 45 }], n - DAY, { resources: [{ id: 'r3', label: 'Vendor proposals', type: 'note', text: 'Three proposals are ready to compare.' }] }),
        makeTask('video', 'Record a short intro video', [{ text: 'Write one sentence you’d say, without recording', minutes: 2 }, { text: 'Record 10 seconds without posting', minutes: 10 }, { text: 'Record 60 seconds and watch it once', minutes: 25 }, { text: 'Record, edit and schedule it', minutes: 45 }], n - 5 * DAY),
        makeTask('colour', 'Learn colour grading (saved tutorial)', [{ text: 'Watch the first 5 minutes and note one thing', minutes: 2 }, { text: 'Try one technique on one clip', minutes: 10 }, { text: 'Work through a full lesson', minutes: 25 }, { text: 'Grade a short project', minutes: 45 }], n - 6 * DAY, { resources: [{ id: 'r4', label: 'Saved colour grading tutorial', type: 'note', position: 'Start at the first 5 minutes', text: 'Saved tutorial reference.' }], saved: true })
    ];
};
const initial = (): State => ({ tasks: seedTasks(), events: [], virtualOffset: 0, energy: 'Medium', minutes: 25, buddyName: 'Riya', nudges: [true, true, true], sharedResources: [true, false], tab: 'Today', mode: 'AI-assisted', participant: '', sessionId: `NS-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, bannerDismissed: [], lastWelcomeDay: '', patternsHidden: false, });
const readState = (): State => {
    try {
        const raw = localStorage.getItem(STORE);
        if (raw) {
            const v = JSON.parse(raw);
            return { ...initial(), ...v, mode: v.modeChosen ? v.mode : 'AI-assisted', tasks: Array.isArray(v.tasks) ? v.tasks : seedTasks(), events: Array.isArray(v.events) ? v.events : [] };
        }
    }
    catch { }
    return initial();
};
const now = (s: State) => Date.now() + s.virtualOffset * DAY;
const age = (t: number, s: State) => Math.max(0, Math.floor((now(s) - t) / DAY));
const dateKey = (t: number) => new Date(t).toDateString();
const preferred = (s: State): Size => Math.max(0, Math.min(3, (s.minutes === 10 ? 1 : s.minutes === 25 ? 2 : 3) + (s.energy === 'Low' ? -1 : s.energy === 'High' ? 1 : 0))) as Size;
const available = (s: State) => s.minutes;
const fitSize = (size: Size, s: State): Size => {
    let v = size;
    while (v > 0 && mins[v] > available(s))
        v = (v - 1) as Size;
    return v;
};
const activeStepFor = (t: Task, size: Size) => {
    const found = t.ladder.findIndex((x, i) => !t.completed.includes(x.text) && i === size);
    if (found >= 0)
        return found;
    return Math.max(0, t.ladder.findIndex(x => !t.completed.includes(x.text)));
};
const csv = (rows: EventRow[]) => { const cols = ['participant_code', 'session_id', 'mode', 'event_type', 'task_id', 'time_virtual', 'time_real', 'latency_ms', 'fallback_used', 'validation_failures', 'details']; return [cols, ...rows.map(r => cols.map(c => (r as any)[c] ?? ''))].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n'); };
const buildChunks = (task: Task, total: number, energy: State['energy'], note = '', where = ''): Chunk[] => {
    const warm = 2, wrap = total <= 10 ? 2 : 3;
    const rest = Math.max(1, total - warm - wrap);
    const maxLen = energy === 'Low' ? 8 : energy === 'High' ? 15 : 12;
    const n = Math.max(1, Math.ceil(rest / maxLen));
    const base = Math.floor(rest / n), extra = rest - base * n;
    const focusTexts = [task.ladder[1]?.text, task.ladder[2]?.text, task.ladder[3]?.text];
    const warmText = note ? `Open ${where || 'your work'} and read your note: “${note}”` : task.ladder[0]?.text || `Open what you need for “${task.title}” and write one line.`;
    const out: Chunk[] = [{ name: 'Warm-up', minutes: warm, text: warmText }];
    for (let i = 0; i < n; i++)
        out.push({ name: n === 1 ? 'Focus' : `Focus ${i + 1}`, minutes: base + (i < extra ? 1 : 0), text: focusTexts[i] || `Keep going on “${task.title}”. Pick up where the last chunk ended.` });
    out.push({ name: 'Wrap-up', minutes: wrap, text: 'Write one line on where you will start next time.' });
    return out;
};
const safeId = () => Math.random().toString(36).slice(2, 10);
const isSafeHttpUrl = (value: string) => {
    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
    }
    catch {
        return false;
    }
};
const stepResponse = z.object({ steps: z.array(z.object({ text: z.string().min(5).max(150), minutes: z.number().int().positive(), evidence: z.string().optional() })).length(4) });
const resizeResponse = z.object({ step: z.object({ text: z.string().min(5).max(150), minutes: z.number().int() }) });
const decideResponse = z.object({ taskId: z.string(), step: z.string().min(5), minutes: z.number().positive(), reason: z.string().min(5) });
const parkResponse = z.object({ doneSoFar: z.string(), stoppedAt: z.string(), blockers: z.string(), resources: z.array(z.string()), nextAction: z.string() });
const welcomeResponse = z.object({ step: z.string().min(5), minutes: z.number().positive() });
const resourceResponse = z.object({ steps: z.array(z.object({ text: z.string().min(5), evidence: z.string().min(3) })) });
const insightResponse = z.object({ text: z.string().min(5) });
const chunkResponse = z.object({ chunks: z.array(z.object({ text: z.string().min(5).max(150) })).min(3).max(9) });
export default function App() {
    const [state, setState] = useState<State>(readState);
    const [firstRun, setFirstRun] = useState(() => !localStorage.getItem(STORE));
    const [screen, setScreen] = useState<'home' | 'step'>('home');
    const [activeId, setActiveId] = useState('');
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
    const [timer, setTimer] = useState(120);
    const [timerOn, setTimerOn] = useState(false);
    const [toast, setToast] = useState('');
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
    const [chunks, setChunks] = useState<Chunk[]>([]);
    const [chunkIdx, setChunkIdx] = useState(0);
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
            localStorage.setItem(STORE, JSON.stringify(state));
    }, [state, firstRun]);
    useEffect(() => {
        if (!timerOn)
            return;
        const id = window.setInterval(() => setTimer(v => Math.max(0, v - 1)), 1000);
        return () => clearInterval(id);
    }, [timerOn]);
    useEffect(() => {
        if (timer === 0)
            setTimerOn(false);
    }, [timer]);
    useEffect(() => { const h = (e: Event) => { e.preventDefault(); setDeferInstall(e); }; window.addEventListener('beforeinstallprompt', h); return () => window.removeEventListener('beforeinstallprompt', h); }, []);
    const vnow = now(state);
    const active = state.tasks.find(t => t.id === activeId);
    const sortedTasks = useMemo(() => [...state.tasks].sort((a, b) => {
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
    const notify = (m: string) => { setToast(m); window.setTimeout(() => setToast(''), 2400); };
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
        callWithFallback<LadderItem[]>('decompose', 'decompose', { title: task.title, project: task.project, why: task.why, barrier: task.barrier, dueDate: task.dueDate, energy: state.energy, time: state.minutes }, () => fallback, validateLadder);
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
        const out = await callWithFallback<string[] | null>('chunks', 'chunks', { title: task.title, project: task.project, why: task.why, barrier: task.barrier, energy: state.energy, time: plan.reduce((a, c) => a + c.minutes, 0), chunks: plan.map(c => ({ name: c.name, minutes: c.minutes })) }, () => null, v => {
            const parsed = chunkResponse.safeParse(v);
            if (!parsed.success || parsed.data.chunks.length !== plan.length)
                throw new Error('Invalid chunk plan');
            return parsed.data.chunks.map(c => c.text);
        });
        if (planCtx.current.id === task.id)
            setChunksLoading(false);
        if (out && planCtx.current.id === task.id)
            setChunks(cur => cur.length === out.length ? cur.map((c, i) => c.ai === false ? c : ({ ...c, text: out[i], ai: true })) : cur);
    };
    const startTask = (task: Task, index: number, reason = '') => {
        const resumed = task.status === 'parked' && !!task.parked;
        const t = now(state);
        updateTask(task.id, x => ({ ...x, status: 'in progress', currentSize: fitSize(index as Size, state), lastActiveAt: t, firstStartedAt: x.firstStartedAt || t, sessionStep: 0, history: [...x.history, { at: t, action: resumed ? 'resumed' : 'step_started', step: x.ladder[Math.max(0, index)]?.text }] }));
        setActiveId(task.id);
        setActiveIndex(0);
        setScreen('step');
        setState(s => ({ ...s, tab: 'Today' }));
        const gapDays = resumed && task.parked ? age(task.parked.parkedAt, state) : 0;
        const planMinutes = gapDays >= 7 ? Math.min(state.minutes, 10) : state.minutes;
        const resumeNote = resumed && task.parked ? task.parked.note : '';
        const resumeWhere = resumed ? (task.parked?.reopenAt || task.resources[0]?.label || '') : '';
        planCtx.current = { id: task.id, note: resumeNote, where: resumeWhere };
        const plan = buildChunks(task, planMinutes, state.energy, resumeNote, resumeWhere);
        setChunks(plan);
        setChunksLoading(false);
        setChunkIdx(0);
        setEditingChunk(-1);
        setTimer(plan[0].minutes * 60);
        setTimerOn(false);
        setShowWelcome(false);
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
        log('parked', active.id, parkReason);
        setScreen('home');
        setActiveId('');
        setShowPark(false);
        setTimerOn(false);
        setParkNote('');
        setParkReopen('');
        setParkSummary(null);
        notify('Saved. You’ll see this first when you come back.');
    };
    const goChunk = (i: number) => {
        setChunkIdx(i);
        setTimer((chunks[i]?.minutes || 2) * 60);
        setTimerOn(false);
        setEditingChunk(-1);
    };
    const completeChunk = () => {
        const c = chunks[chunkIdx];
        if (!active || !c)
            return;
        updateTask(active.id, t => ({ ...t, completed: [...t.completed, c.text], status: 'in progress', lastActiveAt: now(state), history: [...t.history, { at: now(state), action: 'step_confirmed', step: c.text }], saved: t.saved || active.resources.length > 0 }));
        log('step_confirmed', active.id, c.text);
        setTimerOn(false);
        if (chunkIdx >= chunks.length - 1) {
            setParkNote(progressNote.trim() || active.parked?.note || '');
            setParkReason('Done for today');
            setShowPark(true);
            notify('That’s enough for now.');
        }
        else if (chunkIdx === 0 && !active.feedbackAsked)
            setShowFeedback(true);
        else
            goChunk(chunkIdx + 1);
    };
    const advanceSession = () => {
        if (chunkIdx < chunks.length - 1)
            goChunk(chunkIdx + 1);
    };
    const markFinished = () => {
        if (!active)
            return;
        updateTask(active.id, t => ({ ...t, status: 'done for now', parked: null, lastActiveAt: now(state), history: [...t.history, { at: now(state), action: 'task_finished' }] }));
        log('task_finished', active.id, active.title);
        setScreen('home');
        setActiveId('');
        setTimerOn(false);
        notify('Marked as finished.');
    };
    const resizePlan = (delta: -1 | 1) => {
        if (!active || !chunks.length)
            return;
        const total = chunks.reduce((a, c) => a + c.minutes, 0);
        const options = [10, 25, 45];
        const target = delta < 0 ? [...options].reverse().find(o => o < total) : options.find(o => o > total);
        if (!target) {
            notify(delta < 0 ? 'This is already the smallest plan.' : 'This is already the longest plan.');
            return;
        }
        const plan = buildChunks(active, target, state.energy, planCtx.current.note, planCtx.current.where);
        const idx = Math.min(chunkIdx, plan.length - 1);
        setState(s => ({ ...s, minutes: target as 10 | 25 | 45 }));
        setChunks(plan);
        setChunkIdx(idx);
        setTimer(plan[idx].minutes * 60);
        setTimerOn(false);
        setEditingChunk(-1);
        log('step_adjusted', active.id, delta < 0 ? 'Too big' : 'Too small');
        notify(`Plan is now ${target} minutes.`);
        upgradeChunks(active, plan);
    };
    const saveChunkEdit = () => {
        if (!active || editingChunk < 0)
            return;
        setChunks(cs => cs.map((c, i) => i === editingChunk ? { ...c, text: chunkDraft.trim() || c.text, ai: false } : c));
        setEditingChunk(-1);
        log('step_edited', active.id, 'Chunk edited');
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
        if (!firstRun && oldParked && screen === 'home' && state.tab === 'Today' && !showWelcome) {
            const days = age(oldParked.parked!.parkedAt, state);
            let size: Size = days >= 7 || state.energy === 'Low' ? 0 : 1;
            setWelcomeTask(oldParked.id);
            setWelcomeSize(size);
            setShowWelcome(true);
            setState(s => ({ ...s, lastWelcomeDay: dateKey(now(s)) }));
            log('welcome_back_shown', oldParked.id, `${days} days away`);
        }
    }, [oldParked?.id, screen, state.tab, showWelcome, firstRun]);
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
            const fresh = initial();
            fresh.tasks = [];
            fresh.events = [];
            setState(fresh);
            setFirstRun(false);
            setShowTest(false);
            setScreen('home');
            setActiveId('');
            localStorage.removeItem(STORE);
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
    const openAdd = () => { setEditTaskId(''); setNewTask({ title: '', project: '', why: '', dueDate: '', barrier: '', resourceLabel: '', resourceValue: '', resourceType: 'note' }); setLadderTouched(false); setLadderDraft(defaultLadder('your task', '')); setShowAdd(true); };
    const taskCreatedEvents = (s: State, tasks: Task[]) => tasks.map(t => ({ participant_code: s.participant, session_id: s.sessionId, mode: s.mode, event_type: 'task_created', task_id: t.id, time_virtual: new Date(now(s)).toISOString(), time_real: new Date().toISOString(), details: t.title }));
    const startWithTasks = () => {
        const titles = firstTasks.map(x => x.trim()).filter(Boolean);
        if (!titles.length)
            return;
        const t0 = Date.now();
        const tasks = titles.map((title, i) => makeTask(safeId(), title, defaultLadder(title, ''), t0 + i));
        setState(s => ({ ...s, tasks, events: [...s.events, ...taskCreatedEvents(s, tasks)] }));
        setFirstRun(false);
        fillLaddersInBackground(tasks);
    };
    const startWithSamples = () => {
        const tasks = seedTasks();
        setState(s => ({ ...s, tasks, lastWelcomeDay: dateKey(now(s)), events: [...s.events, ...taskCreatedEvents(s, tasks)] }));
        setFirstRun(false);
    };
    const startOver = () => {
        if (!confirm('Clear your tasks and start over? This cannot be undone.'))
            return;
        localStorage.removeItem(STORE);
        const fresh = initial();
        fresh.tasks = [];
        fresh.events = [];
        setState(fresh);
        setFirstTasks(['', '', '']);
        setScreen('home');
        setActiveId('');
        setShowTest(false);
        setFirstRun(true);
    };
    const topBar = <header className="topbar"><button className="brand" onPointerDown={holdStart} onPointerUp={holdEnd} onPointerLeave={holdEnd} aria-label="Next Step logo"><img src={headerLogoUrl} alt="Next Step"/></button>{!firstRun && <div className="top-actions"><button className="icon-btn" onClick={() => { setEditTaskId(''); setNewTask({ title: '', project: '', why: '', dueDate: '', barrier: '', resourceLabel: '', resourceValue: '', resourceType: 'note' }); setLadderTouched(false); setShowAdd(true); setLadderDraft(defaultLadder('your task', '')); }} aria-label="Add task"><Plus /></button><button className="icon-btn" onClick={() => setState(s => ({ ...s, tab: 'Settings' }))} aria-label="Settings"><Settings /></button></div>}</header>;
    const modal = (title: string, body: any, close: () => void, cls = '') => <div className="overlay" onMouseDown={e => {
            if (e.target === e.currentTarget)
                close();
        }}><section className={`sheet ${cls}`}><div className="sheet-head"><h2>{title}</h2><button className="icon-btn" onClick={close} aria-label="Close"><X /></button></div>{body}</section></div>;
    const todayView = <><div className="dayline">{new Date(vnow).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div><h1>Good {new Date(vnow).getHours() < 12 ? 'morning' : new Date(vnow).getHours() < 17 ? 'afternoon' : 'evening'}.</h1>
 {!state.bannerDismissed.includes('how-it-works') && <div className="getting-started"><div className="section-row"><b>How Next Step works</b><button className="text-link" onClick={() => setState(s => ({ ...s, bannerDismissed: [...s.bannerDismissed, 'how-it-works'] }))} aria-label="Hide how Next Step works">Hide</button></div><p>Choose your time and energy, then start one manageable chunk. Add task details with <b>+</b>; attach readings or links inside a task; use <b>Park it</b> to save notes and the exact place to resume.</p></div>}
 {state.tasks.find(t => t.status === 'parked' && t.parked && t.parked.remind && age(t.parked.parkedAt, state) < 2) && (() => { const t = state.tasks.find(t => t.status === 'parked' && t.parked && t.parked.remind && age(t.parked.parkedAt, state) < 2)!; return <div className="note-card"><div className="eyebrow">YESTERDAY’S NOTE</div><p>“{t.parked?.note}”</p><button className="secondary" onClick={() => startTask(t, activeStepFor(t, 0), 'Reopened yesterday’s note')}>Reopen {t.parked?.reopenAt || t.resources[0]?.label || 'task'} {t.resources[0]?.position && !t.parked?.reopenAt ? `· ${t.resources[0].position}` : ''}</button></div>; })()}
 {(untouched || (!untouched && earlyNudge) || (!untouched && !earlyNudge && followUp)) && <div className="nudge-banner"><div><b>{untouched ? (untouched.ignoredNudges >= 3 ? 'What’s getting in the way?' : 'A gentle nudge') : earlyNudge ? 'A small deadline check-in' : 'A saved resource to revisit'}</b><p>{untouched ? (untouched.ignoredNudges >= 3 ? 'Choose what is making this step difficult.' : 'This task has been waiting for a little while. A tiny start is enough.') : earlyNudge ? `You’re around ${earlyNudge.milestone}% of the way to the deadline for ${earlyNudge.task.title}.` : `You saved a resource for ${followUp?.title}. Would now be a useful time to look at it?`}</p></div>{untouched && untouched.ignoredNudges >= 3 ? <div className="chip-wrap">{barriers.map(b => <button className="chip" key={b} onClick={() => { updateTask(untouched.id, t => ({ ...t, barrier: b, ignoredNudges: 0, lastActiveAt: now(state) })); notify('Thanks. We’ll make the next step fit this barrier.'); }}>{b}</button>)}</div> : <div className="nudge-actions"><button className="primary small" onClick={() => untouched ? nudge('Do 2 minutes') : earlyNudge ? earlyAction('Do 2 minutes') : followUp && startTask(followUp, 0, 'Resource follow-up')}>Do 2 minutes</button><button onClick={() => untouched ? nudge('Later') : earlyNudge ? earlyAction('Later') : followUp && log('nudge_snoozed', followUp.id, 'Resource follow-up')}>Later</button><button onClick={() => untouched ? nudge('Stop reminding me') : earlyNudge ? earlyAction('Stop reminding me') : followUp && log('nudge_dismissed', followUp.id, 'Resource follow-up')}>Stop reminding me</button></div>}</div>}
 <section className="choice-block"><label>How is your energy?</label><div className="chips">{(['Low', 'Medium', 'High'] as const).map(x => <button className={state.energy === x ? 'selected' : ''} onClick={() => setState(s => ({ ...s, energy: x }))} key={x}>{x}</button>)}</div><label>How much time do you have?</label><div className="chips">{([10, 25, 45] as const).map(x => <button className={state.minutes === x ? 'selected' : ''} onClick={() => setState(s => ({ ...s, minutes: x }))} key={x}>{x} min</button>)}</div></section>
 {suggested && <section className="lock-block"><button className="primary full lock-button" onClick={openSuggested}>Start this next step</button><p className="lock-help">We pick one task and split it into small chunks that fit your time. You can pause and save your place at any time.</p></section>}
 {!suggested && <section className="step-card"><h2>{state.tasks.length ? 'Everything here is done for now.' : 'Add your first big task'}</h2><p className="muted">{state.tasks.length ? 'Add another task whenever you are ready.' : 'Name one thing you keep putting off. We will make the first step small.'}</p><button className="primary full" onClick={openAdd}>Add a task</button></section>}
 {availableTasks.length > 0 && (() => { const pos = Math.max(0, availableTasks.findIndex(x => x.id === suggested?.id)); const shown = availableTasks.slice(0, Math.max(3, pos + 1)); return <><h3 className="top-title">{shown.length > 3 ? 'Your tasks' : 'Your top three'}</h3><div className="top-list">{shown.map((t, i) => <button key={t.id} className={`top-task ${t.id === suggested?.id ? 'up-next' : ''}`} onClick={() => setPickIndex(i)}><span className="top-num">{i + 1}</span><span className="grow top-name">{t.title}</span>{t.id === suggested?.id && <span className="up-tag">UP NEXT</span>}</button>)}</div></>; })()}
<div className="section-row"><button className="text-link" onClick={() => setShowTasks(true)}>All tasks ({state.tasks.length}) <ArrowRight size={15}/></button><button className="text-link" onClick={openAdd}><Plus size={15}/> Add a task</button></div></>;
    const planTotal = chunks.reduce((a, c) => a + c.minutes, 0);
    const curChunk = chunks[chunkIdx];
    const shorterPlan = [45, 25, 10].find(o => o < planTotal);
    const longerPlan = [10, 25, 45].find(o => o > planTotal);
    const planView = active && curChunk && <><div className="step-nav"><button className="text-link" onClick={() => { setScreen('home'); setTimerOn(false); }}><ChevronLeft size={17}/> Today</button><button className="secondary" onClick={() => { setParkNote(progressNote.trim() || active.parked?.note || ''); setShowPark(true); }}>Park it</button></div><div className="eyebrow">LOCKED IN · {planTotal} MIN · {state.energy.toUpperCase()} ENERGY</div><h1 className="step-title">{active.title}</h1>{active.project && <p className="muted">{active.project}</p>}<div className="timer-card"><div className="eyebrow">NOW · {curChunk.name.toUpperCase()} · {curChunk.minutes} MIN</div><div className="timer-face">{String(Math.floor(timer / 60)).padStart(2, '0')}:{String(timer % 60).padStart(2, '0')}</div><p className="muted">{timer === 0 ? 'Time’s up. Nice work.' : 'A quiet timer. No sound.'}</p><div className="timer-actions"><button className="primary" onClick={() => {
            setTimerOn(v => !v);
            if (!timerOn)
                log('timer_started', active.id);
        }} disabled={timer === 0}>{timerOn ? <Pause size={17}/> : <Play size={17}/>} {timerOn ? 'Pause' : 'Start timer'}</button>{!timerOn && <button className="secondary" onClick={() => { setTimer(curChunk.minutes * 60); setTimerOn(false); }}>Reset</button>}</div></div>
 <button className={`${timer === 0 ? 'primary' : 'secondary'} full done-button`} onClick={completeChunk}><Check size={17}/> {chunkIdx < chunks.length - 1 ? 'Done with this chunk' : 'Finish: save where I stopped'}</button>{chunkIdx === chunks.length - 1 && <button className="text-link full" onClick={markFinished}>This task is finished</button>}
 {active.parked && <div className="resume-card"><div className="eyebrow">RESUME FROM HERE</div><b>{active.parked.note}</b>{active.parked.nextAction && active.parked.nextAction !== active.parked.note && <p>Next: {active.parked.nextAction}</p>}{active.parked.doneSoFar && <p>Done so far: {active.parked.doneSoFar}</p>}{active.parked.reopenAt && <p>Reopen: {active.parked.reopenAt}</p>}</div>}
 <div className="section-row"><h3>Your chunks</h3>{chunksLoading && <small className="ai-status">Writing steps for this task…</small>}</div><ol className="chunk-list">{chunks.map((c, i) => <li key={i} className={`chunk ${i < chunkIdx ? 'done' : i === chunkIdx ? 'now' : ''}`}><span className="chunk-mark">{i < chunkIdx ? '✓' : i + 1}</span><div className="grow">{editingChunk === i ? <><textarea rows={2} value={chunkDraft} onChange={e => setChunkDraft(e.target.value)} aria-label="Edit this chunk"/><div className="chunk-edit-actions"><button className="primary compact-btn" onClick={saveChunkEdit}>Save</button><button className="text-link" onClick={() => setEditingChunk(-1)}>Cancel</button></div></> : <b>{c.text}</b>}<small>{c.name} · {c.minutes} min{c.ai ? ' · written by AI' : ''}</small></div>{i >= chunkIdx && editingChunk !== i && <button className="text-link chunk-edit" onClick={() => { setEditingChunk(i); setChunkDraft(c.text); }} aria-label={`Edit chunk ${i + 1}`}>Edit</button>}</li>)}</ol>
 <section className="progress-notes"><h3>Progress notes</h3><p className="fine">Record what you read, completed, or should do next. This stays with the task.</p><textarea rows={3} value={progressNote} onChange={e => setProgressNote(e.target.value)} placeholder="e.g. Read pages 4–6; next, summarise the methods section."/><button className="secondary compact" onClick={saveProgressNote} disabled={!progressNote.trim()}>Save progress note</button>{active.learnings.length > 0 && <div className="saved-note"><b>Latest saved note</b><p>{active.learnings[active.learnings.length - 1]}</p></div>}</section>
 <h3>Resources</h3><p className="fine">Add a reading, link or pasted notes to keep everything needed to resume in one place.</p>{active.resources.length ? active.resources.map(r => <div className="resource-row" key={r.id}><FileText /><div className="grow"><b>{r.label}</b><small>{r.position || r.type}</small></div><button className="secondary compact" onClick={() => openResource(r)}>{r.type === 'link' ? 'Open' : 'Resume'}</button></div>) : <p className="muted">No resources attached yet.</p>}<button className="text-link" onClick={() => { setResourceName(''); setResourceValue(''); setResourceKind('note'); setShowResourceAdd(true); }}><Plus size={15}/> Add a resource</button>{curChunk.ai && <div className="ai-feedback"><span>Were these chunks helpful?</span><button onClick={() => { log('feedback_helpful', active.id, 'Helpful'); notify('Thanks for the feedback.'); }}><ThumbsUp size={16}/></button><button onClick={() => { log('feedback_helpful', active.id, 'Not helpful'); notify('Thanks. We’ll use this to improve the chunks.'); }}><ThumbsDown size={16}/></button></div>}</>;
    const buddyView = <><p className="eyebrow">YOUR SUPPORT, ON YOUR TERMS</p><h1>Study buddy</h1><div className="buddy-row"><div className="avatar">{state.buddyName.slice(0, 1).toUpperCase()}</div><div className="grow"><b>{state.buddyName}</b><small>Sees only your next step</small></div><button className="secondary compact" onClick={() => { setBuddyDraft(state.buddyName); setEditingBuddyOpen(true); }}>Change</button></div><div className="dashed-panel"><div className="eyebrow">WHAT {state.buddyName.toUpperCase()} SEES</div><b>Next step: {suggested?.ladder[suggestedIndex]?.text || 'A small step when you are ready.'}</b><p className="muted">{suggested?.dueDate ? `Due ${new Date(suggested.dueDate).toLocaleDateString()}` : 'Only the next step is visible.'} · untouched for {suggested ? age(suggested.lastActiveAt, state) : 0} days</p></div><h3>Nudges</h3>{['Early nudges at 25%, 50% and 75% of the way to a deadline', `Gentle ping to ${state.buddyName} if a step sits untouched for 2 days`, 'Follow-up 3 days after I save something'].map((x, i) => <label className="check-row" key={x}><input type="checkbox" checked={state.nudges[i]} onChange={e => setState(s => ({ ...s, nudges: s.nudges.map((v, j) => j === i ? e.target.checked : v) }))}/><span>{x}</span></label>)}<h3>Shared reading list</h3>{['Smith 2019 · abstract', 'Note-taking tutorial · first 5 minutes', ...state.tasks.flatMap(t => t.resources.map(r => r.label)).slice(0, 5)].map((x, i) => <label className="check-row" key={`${x}-${i}`}><input type="checkbox" checked={state.sharedResources[i] ?? false} onChange={e => setState(s => ({ ...s, sharedResources: Array.from({ length: Math.max(s.sharedResources.length, i + 1) }, (_, j) => j === i ? e.target.checked : (s.sharedResources[j] ?? false)) }))}/><span>{x}</span></label>)}<p className="fine">Mock only. Nothing is sent to another person.</p></>;
    const reviewView = <><p className="eyebrow">THIS WEEK</p><h1>Weekly review</h1><h3>What moved</h3>{state.events.filter(e => e.event_type === 'step_confirmed' && vnow - new Date(e.time_virtual).getTime() <= 7 * DAY).slice(-8).reverse().map((e, i) => <div className="review-line" key={`${e.time_real}-${i}`}><Check size={16}/><div><b>{e.details}</b><small>{state.tasks.find(t => t.id === e.task_id)?.title || 'Task'}</small></div></div>)}{!state.events.some(e => e.event_type === 'step_confirmed' && vnow - new Date(e.time_virtual).getTime() <= 7 * DAY) && <p className="muted">Your completed steps will appear here.</p>}<h3>What is stuck</h3>{state.tasks.filter(t => t.status !== 'done for now' && age(t.lastActiveAt, state) >= 4).slice(0, 2).map(t => <div className="stuck-card" key={t.id}><div><b>{t.title}</b><small>Untouched for {age(t.lastActiveAt, state)} days</small></div><button className="secondary compact" onClick={() => { const idx = activeStepFor(t, t.currentSize); const next = Math.max(0, idx - 1) as Size; updateTask(t.id, x => ({ ...x, currentSize: next, ladder: x.ladder.map((st, i) => i === idx ? { ...st, minutes: mins[next], text: `Take a smaller first action for: ${x.title}` } : st) })); notify('Made the next step smaller.'); }}>Make it smaller</button></div>)}<h3>Saved vs used</h3><div className="bar-track"><div style={{ width: `${state.tasks.reduce((n, t) => n + t.resources.filter(r => r.used).length, 0) / Math.max(1, state.tasks.reduce((n, t) => n + t.resources.length, 0)) * 100}%` }}/></div><p className="muted">{state.tasks.reduce((n, t) => n + t.resources.filter(r => r.used).length, 0)} of {state.tasks.reduce((n, t) => n + t.resources.length, 0)} saved items used. Pick one for next week.</p><div className="dashed-panel">Active on {new Set(state.events.filter(e => (e.event_type === 'step_started' || e.event_type === 'resume' || e.event_type === 'step_confirmed') && vnow - new Date(e.time_virtual).getTime() <= 7 * DAY).map(e => dateKey(new Date(e.time_virtual).getTime()))).size} of 7 days. Days away pause your streak and never reset it. No scores, just a picture of the week.</div><button className="primary full" onClick={() => { setCarryId(state.tasks.find(t => t.status !== 'done for now')?.id || ''); setShowPlan(true); }}>Plan a light next week</button>{!state.patternsHidden && <section className="patterns-card"><div className="section-row"><h3>Patterns</h3><button className="text-link" onClick={() => setState(s => ({ ...s, patternsHidden: true }))}>Hide</button></div>{patterns.count < 5 ? <p className="muted">Not enough data yet.</p> : <><p>{insightText || `Based on ${patterns.count} sessions. Your recorded steps and barriers will appear here.`}</p><button className="secondary compact" disabled={patternBusy} onClick={generatePatterns}>{patternBusy ? 'Thinking…' : 'Summarise patterns'}</button><small>Based on {patterns.count} sessions.</small></>}</section>}</>;
    const settingsView = <><p className="eyebrow">PREFERENCES</p><h1>Settings</h1><div className="settings-card"><h3>AI step writing</h3><p className="muted">When on, Next Step writes steps that fit each task instead of generic templates. Task titles and notes are sent to a free AI service (Google Gemini or Groq), which may use them to improve its products. Avoid sensitive details.</p><div className="segmented"><button className={state.mode === 'AI-assisted' ? 'active' : ''} onClick={() => setState(s => ({ ...s, mode: 'AI-assisted', modeChosen: true }))}>On</button><button className={state.mode === 'Rule-based' ? 'active' : ''} onClick={() => setState(s => ({ ...s, mode: 'Rule-based', modeChosen: true }))}>Off</button></div><small className="ai-status">{state.mode === 'Rule-based' ? 'Off: using simple built-in steps.' : aiStatus === 'checking' ? 'Checking the AI service…' : aiStatus === 'ready' ? 'AI is connected.' : 'AI isn’t available right now, so simple built-in steps are used. Your tasks still work normally.'}</small>{state.mode === 'AI-assisted' && aiStatus === 'ready' && state.tasks.some(t => !t.ladder.some(x => x.ai) && !t.completed.length) && <button className="secondary" disabled={generating.length > 0} onClick={() => fillLaddersInBackground(state.tasks.filter(t => !t.ladder.some(x => x.ai) && !t.completed.length))}>{generating.length ? 'Writing steps…' : 'Rewrite steps for my tasks with AI'}</button>}</div><div className="settings-card"><h3>Start over</h3><p className="muted">Clears your tasks from this browser and returns to the first screen. There is no account to manage.</p><button className="secondary" onClick={startOver}>Reset everything</button></div><div className="settings-card"><h3>Install app</h3><p className="muted">Add Next Step to your device for a focused, app-like experience.</p><button className="secondary" onClick={install}>Install app</button><small>iPhone: Share, then Add to Home Screen.</small></div><p className="fine">Task history stays in this browser’s local storage. No account is required.</p></>;
    return <main className="app-shell">{screen === 'home' && topBar}<div className={`app-content ${screen === 'step' ? 'step-screen' : ''}`}>
 {firstRun && screen === 'home' ? <section className="first-run"><img src={logoUrl} alt="Next Step"/><h1>Start difficult work, one small action at a time.</h1><p>Next Step helps you begin or return to tasks that feel hard. Add a task below; we’ll suggest a short, manageable action instead of trying to finish everything at once.</p><div className="onboarding-steps"><span>1. Name a task</span><span>2. Choose a small chunk</span><span>3. Save a note when you pause</span></div><h2>What are your top three big tasks?</h2><p className="fine">The ones you keep putting off. You can add readings, links and notes after you start.</p>{[0, 1, 2].map(i => <input key={i} className="first-input" value={firstTasks[i]} onChange={e => setFirstTasks(v => v.map((x, j) => j === i ? e.target.value : x))} placeholder={['e.g. Finish the literature review', 'e.g. Study for the entrance exam', 'e.g. Reply to the client'][i]} aria-label={`Big task ${i + 1}`}/>)}<button className="primary full" disabled={!firstTasks.some(x => x.trim())} onClick={startWithTasks}>Create tasks and choose a next step</button><button className="text-link" onClick={startWithSamples}>Or explore with sample tasks</button></section> : screen === 'step' ? planView : state.tab === 'Today' ? todayView : state.tab === 'Buddy' ? buddyView : state.tab === 'Review' ? reviewView : settingsView}
 </div>
 {screen === 'home' && !firstRun && <nav className="bottom-nav"><button className={state.tab === 'Today' ? 'active' : ''} onClick={() => setState(s => ({ ...s, tab: 'Today' }))}><Home /><span>Today</span></button><button className={state.tab === 'Buddy' ? 'active' : ''} onClick={() => setState(s => ({ ...s, tab: 'Buddy' }))}><Users /><span>Buddy</span></button><button className={state.tab === 'Review' ? 'active' : ''} onClick={() => setState(s => ({ ...s, tab: 'Review' }))}><CalendarDays /><span>Review</span></button></nav>}
 {toast && <div className="toast" role="status">{toast}</div>}{aiNote && <button className="ai-note" onClick={() => setAiNote('')}>{aiNote} <X size={13}/></button>}
 {showPark && modal('Park it', <><p className="muted">One line is enough. You will see it first when you come back.</p><label>Where did you stop?</label><textarea rows={3} value={parkNote} onChange={e => setParkNote(e.target.value)} placeholder="e.g. Finished the intro, methods section next"/>{((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) && <button className="secondary compact" onClick={() => { const Speech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition; const rec = new Speech(); rec.lang = 'en-US'; rec.onresult = (e: any) => setParkNote(v => (v + ' ' + e.results[0][0].transcript).trim()); rec.start(); }}><Mic size={15}/> Dictate note</button>}<div className="chip-wrap">{['Interrupted', 'Stuck', 'Out of energy', 'Done for today'].map(x => <button className={`chip ${parkReason === x ? 'selected' : ''}`} key={x} onClick={() => setParkReason(x)}>{x}</button>)}</div><label>File, page or link to reopen (optional)</label><input value={parkReopen} onChange={e => setParkReopen(e.target.value)} placeholder="e.g. Smith2019.pdf · page 4"/><label className="check-row"><input type="checkbox" checked={parkRemind} onChange={e => setParkRemind(e.target.checked)}/><span>Remind me when I open this task</span></label><div className="modal-actions"><button className="primary full" onClick={savePark}>Save and close</button><button className="text-link" onClick={() => setShowPark(false)}>Cancel</button></div></>, () => setShowPark(false))}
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
                setState(s => ({ ...s, tasks: [nt, ...s.tasks], events: [...s.events, ...taskCreatedEvents(s, [nt])], tab: 'Today' }));
                setPendingPick(nt.id);
                setWelcomeNew('');
                setShowWelcome(false);
                log('welcome_back_new_task', nt.id, title);
            };
            return <div className="welcome-screen"><div className="welcome-inner"><div className="eyebrow">NEXT STEP</div><h1>Welcome back</h1><p className="subhead">It has been {days} days. Nothing is overdue.</p><h3>Pick up a task</h3><button className="welcome-task left-off" onClick={() => pick(t)}><span className="welcome-top"><b>{t.title}</b><span className="up-tag">LEFT OFF HERE</span></span><small>You wrote: “{t.parked.note}”</small>{(t.parked.reopenAt || t.resources[0]) && <small>{t.parked.reopenAt || `${t.resources[0].label} · ${t.resources[0].position || 'Saved resource'}`}</small>}</button>{others.map(x => <button className="welcome-task" key={x.id} onClick={() => pick(x)}><b>{x.title}</b></button>)}<p className="fine">After a break we start small, with a shorter first chunk.</p><h3>Or start something new</h3><div className="new-task-row"><input className="first-input" value={welcomeNew} onChange={e => setWelcomeNew(e.target.value)} placeholder="What do you want to work on?" aria-label="New task name"/><button className="primary" disabled={!welcomeNew.trim()} onClick={startNew}>Start</button></div><button className="text-link" onClick={() => setShowWelcome(false)}>Not now, go to Today</button></div></div>;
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
 </main>;
}
