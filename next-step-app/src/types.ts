export type Size = 0 | 1 | 2 | 3;
export type Mode = 'AI-assisted' | 'Rule-based';
export type Resource = {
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
export type LadderItem = {
    text: string;
    minutes: number;
    source?: string;
    ai?: boolean;
};
export type Task = {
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
    /** v4: shown on Today (max 3). */
    pinned: boolean;
    /** v4: last change, used for sync (newest wins). */
    updatedAt: number;
    /** v4: the session in progress, so a resume lands on the exact step. */
    session: Session | null;
    /** v4: soft delete, so a delete can sync instead of reappearing. */
    deleted?: boolean;
};
export type EventRow = {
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
export type State = {
    tasks: Task[];
    events: EventRow[];
    virtualOffset: number;
    energy: 'Low' | 'Medium' | 'High';
    minutes: 10 | 25 | 45;
    buddyName: string;
    nudges: boolean[];
    sharedResources: boolean[];
    mode: Mode;
    participant: string;
    sessionId: string;
    bannerDismissed: string[];
    lastWelcomeDay: string;
    /** The day Today's energy and time were last preset from the profile. */
    defaultsDay?: string;
    patternsHidden: boolean;
    modeChosen?: boolean;
    /** v4 */
    schemaVersion: 4;
    profile: Profile;
    /** Deleted task ids and when they were deleted, so a delete can sync later. */
    tombstones: Record<string, number>;
};
export type Chunk = {
    name: string;
    minutes: number;
    text: string;
    /** A short, checkable finish line, e.g. "Three headings are written". */
    doneWhen?: string;
    ai?: boolean;
};
export type Session = {
    steps: Chunk[];
    /** Index of the current step. */
    index: number;
    /** Indexes of steps marked done in this session. */
    doneIdx: number[];
    /** When the running timer ends (ms since epoch); null when paused. */
    endsAt: number | null;
    /** Seconds left when paused. */
    remainingSec: number;
    minutes: number;
    energy: State['energy'];
    startedAt: number;
    pausedAt?: number;
};
export type Profile = {
    name: string;
    useFor: ('study' | 'work' | 'creative' | 'home')[];
    startStyle: '' | 'tiny' | 'small' | 'straight';
    blockers: string[];
    energyTime: '' | 'morning' | 'afternoon' | 'evening' | 'varies';
    onboardedAt?: number;
    tipsSeen: string[];
};
