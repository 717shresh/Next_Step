import type { Task } from '../types';

/** Turn pasted text (from notes, Jira, Trello, a chat) into task titles: one per line, bullets and checkboxes removed. */
export const parseTaskList = (text: string): string[] => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of text.split(/\r?\n/)) {
        const title = raw.replace(/^\s*(?:[-*•–]\s*)?(?:\[[ xX]?\]\s*)?(?:\d+[.)]\s+)?/, '').replace(/\s+/g, ' ').trim().slice(0, 150);
        const key = title.toLowerCase();
        if (title.length < 2 || seen.has(key))
            continue;
        seen.add(key);
        out.push(title);
        if (out.length >= 50)
            break;
    }
    return out;
};

export const MAX_PINNED = 3;

export const statusLabel = (s: Task['status']) => ({ 'not started': 'Not started', 'in progress': 'In progress', parked: 'Paused', 'done for now': 'Done' } as const)[s];
