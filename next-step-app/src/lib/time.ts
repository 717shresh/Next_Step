import type { State } from '../types';
import { DAY } from './constants';

export const now = (s: State) => Date.now() + s.virtualOffset * DAY;
export const age = (t: number, s: State) => Math.max(0, Math.floor((now(s) - t) / DAY));
export const dateKey = (t: number) => new Date(t).toDateString();

/** "just now", "12 min ago", "3 h ago", "yesterday", "4 days ago". */
export const ago = (t: number, at: number) => {
    const m = Math.max(0, Math.floor((at - t) / 60000));
    if (m < 1)
        return 'just now';
    if (m < 60)
        return `${m} min ago`;
    const h = Math.floor(m / 60);
    if (h < 24)
        return `${h} h ago`;
    const d = Math.floor(h / 24);
    return d === 1 ? 'yesterday' : `${d} days ago`;
};
