import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

// Deletes the signed-in person's account. Their task and profile rows go with it
// (the tables use ON DELETE CASCADE). Needs SUPABASE_SERVICE_ROLE_KEY, which stays on the server.
const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const sameSite = (req: VercelRequest) => {
    const origin = String(req.headers.origin || '');
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
    if (!origin)
        return true; // same-origin fetches may omit Origin; the bearer token is still required
    try {
        const u = new URL(origin);
        return u.host === host || (process.env.VERCEL_ENV !== 'production' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1'));
    }
    catch {
        return false;
    }
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'Method not allowed' });
    }
    if (!sameSite(req))
        return res.status(403).json({ error: 'Not allowed from this site.' });
    if (!url || !serviceKey)
        return res.status(503).json({ error: 'Account deletion is not set up on the server yet' });
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    if (!token)
        return res.status(401).json({ error: 'Please sign in again' });
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    // The token proves who is asking; only that person's account is deleted.
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user)
        return res.status(401).json({ error: 'Please sign in again' });
    const { error: delErr } = await admin.auth.admin.deleteUser(data.user.id);
    if (delErr)
        return res.status(500).json({ error: 'The account could not be deleted. Please try again' });
    return res.status(200).json({ deleted: true });
}
