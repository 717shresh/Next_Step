import { describe, expect, it, vi } from 'vitest';

import handler from './next-step-ai';

const call = async (body: any, reply: any) => {
    process.env.GROQ_API_KEY = 'test'; process.env.GROQ_MODELS = 'm1';
    let sent: any = null; const prompts: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: any) => { prompts.push(JSON.parse(init.body).messages[1].content); return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply) } }] }), { status: 200 }); }));
    const res: any = { code: 0, setHeader() {}, status(c: number) { this.code = c; return this; }, json(d: any) { sent = d; return this; }, end() { return this; } };
    await handler({ method: 'POST', headers: { origin: 'http://localhost:5173', host: 'x.vercel.app', 'x-forwarded-for': String(Math.random()) }, body } as any, res);
    return { code: res.code, sent, prompt: prompts[0] || '' };
};

describe('AI endpoint: smaller and doneWhen', () => {
    it('accepts a valid smaller split and passes the profile line, not a name', async () => {
        const r = await call({ action: 'smaller', payload: { title: 'Lit review', step: 'Outline 3 headings for section 2', minutes: [2, 4, 4], profile: 'uses it for: study; usually stopped by: it’s too big' } },
            { steps: [{ text: 'Open the section 2 document and your notes', doneWhen: 'Both are open' }, { text: 'Write the first heading and one line under it', doneWhen: 'One heading exists' }, { text: 'Write the other two headings for section two', doneWhen: 'Three headings exist' }] });
        expect(r.code).toBe(200);
        expect(r.sent.steps).toHaveLength(3);
        expect(r.prompt).toContain('About the person');
        expect(r.prompt).toContain('[2,4,4]');
    });
    it('rejects a split with the wrong number of steps', async () => {
        const r = await call({ action: 'smaller', payload: { title: 'T', step: 'Do the thing well', minutes: [2, 5], profile: '' } },
            { steps: [{ text: 'Open the file and look at it', doneWhen: 'Open' }] });
        expect(r.code).not.toBe(200);
    });
    it('chunks include doneWhen and the resource text', async () => {
        const r = await call({ action: 'chunks', payload: { title: 'Read paper', chunks: [{ name: 'Warm-up', minutes: 2 }, { name: 'Focus', minutes: 20 }, { name: 'Wrap-up', minutes: 3 }], energy: 'Medium', source: 'Section 3 covers sampling methods in detail.' } },
            { chunks: [{ text: 'Open the paper at section three now', doneWhen: 'Section 3 is open' }, { text: 'Read section three and note two sampling methods', doneWhen: 'Two methods noted' }, { text: 'Write where to start next time on the paper', doneWhen: 'Note written' }] });
        expect(r.code).toBe(200);
        expect(r.sent.chunks[1].doneWhen).toBe('Two methods noted');
        expect(r.prompt).toContain('sampling methods');
    });
});
