import type { EventRow } from '../types';

export const csv = (rows: EventRow[]) => { const cols = ['participant_code', 'session_id', 'mode', 'event_type', 'task_id', 'time_virtual', 'time_real', 'latency_ms', 'fallback_used', 'validation_failures', 'details']; return [cols, ...rows.map(r => cols.map(c => (r as any)[c] ?? ''))].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n'); };
export const safeId = () => Math.random().toString(36).slice(2, 10);
export const isSafeHttpUrl = (value: string) => {
    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
    }
    catch {
        return false;
    }
};
