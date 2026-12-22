import type { Chunk, LadderItem, Size, State, Task } from '../types';
import { mins } from './constants';

export const wordCount = (x: string) => x.trim().split(/\s+/).length;
export const READING = /\b(read|reading|study|revise|revision|chapter|literature|lecture|paper|papers|article|textbook|syllabus)\b/i;
export const MAKING = /\b(write|draft|prepare|make|create|design|record|build|present|presentation|slides?|submit|edit|code|plan|email|reply|call|fix|clean)\b/i;
export const isReadingTask = (title: string, project = '') => READING.test(`${title} ${project}`) && !MAKING.test(title);
export const defaultLadder = (title: string, barrier: string, project = ''): LadderItem[] => {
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
export const preferred = (s: State): Size => Math.max(0, Math.min(3, (s.minutes === 10 ? 1 : s.minutes === 25 ? 2 : 3) + (s.energy === 'Low' ? -1 : s.energy === 'High' ? 1 : 0))) as Size;
export const available = (s: State) => s.minutes;
export const fitSize = (size: Size, s: State): Size => {
    let v = size;
    while (v > 0 && mins[v] > available(s))
        v = (v - 1) as Size;
    return v;
};
export const activeStepFor = (t: Task, size: Size) => {
    const found = t.ladder.findIndex((x, i) => !t.completed.includes(x.text) && i === size);
    if (found >= 0)
        return found;
    return Math.max(0, t.ladder.findIndex(x => !t.completed.includes(x.text)));
};
export const buildChunks = (task: Task, total: number, energy: State['energy'], note = '', where = ''): Chunk[] => {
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
