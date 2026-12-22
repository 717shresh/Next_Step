import { z } from 'zod';

export const stepResponse = z.object({ steps: z.array(z.object({ text: z.string().min(5).max(150), minutes: z.number().int().positive(), evidence: z.string().optional() })).length(4) });
export const resizeResponse = z.object({ step: z.object({ text: z.string().min(5).max(150), minutes: z.number().int() }) });
export const decideResponse = z.object({ taskId: z.string(), step: z.string().min(5), minutes: z.number().positive(), reason: z.string().min(5) });
export const parkResponse = z.object({ doneSoFar: z.string(), stoppedAt: z.string(), blockers: z.string(), resources: z.array(z.string()), nextAction: z.string() });
export const welcomeResponse = z.object({ step: z.string().min(5), minutes: z.number().positive() });
export const resourceResponse = z.object({ steps: z.array(z.object({ text: z.string().min(5), evidence: z.string().min(3) })) });
export const insightResponse = z.object({ text: z.string().min(5) });
export const chunkResponse = z.object({ chunks: z.array(z.object({ text: z.string().min(5).max(150), doneWhen: z.string().max(120).optional() })).min(3).max(9) });
export const smallerResponse = z.object({ steps: z.array(z.object({ text: z.string().min(5).max(150), doneWhen: z.string().max(120).optional() })).min(2).max(3) });
