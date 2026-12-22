import { describe, expect, it } from 'vitest';
import { parseTaskList } from './tasks';

describe('parseTaskList', () => {
    it('removes bullets, numbers and checkboxes, and skips blanks and repeats', () => {
        const text = '- Book the venue\n* Email the client\n\n1. Read chapter 4\n2) Draft slides\n[ ] Pay rent\n[x] Call mum\n• book the venue\n   ';
        expect(parseTaskList(text)).toEqual(['Book the venue', 'Email the client', 'Read chapter 4', 'Draft slides', 'Pay rent', 'Call mum']);
    });
    it('keeps numbers that are part of the title', () => {
        expect(parseTaskList('2026 budget review')).toEqual(['2026 budget review']);
    });
    it('caps very long lists and lines', () => {
        expect(parseTaskList(Array.from({ length: 80 }, (_, i) => `Task ${i}`).join('\n'))).toHaveLength(50);
        expect(parseTaskList('x'.repeat(400))[0]).toHaveLength(150);
    });
});
