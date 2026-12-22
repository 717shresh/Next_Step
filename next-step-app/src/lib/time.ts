import type { State } from '../types';
import { DAY } from './constants';

export const now = (s: State) => Date.now() + s.virtualOffset * DAY;
export const age = (t: number, s: State) => Math.max(0, Math.floor((now(s) - t) / DAY));
export const dateKey = (t: number) => new Date(t).toDateString();
