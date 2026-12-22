import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

// Free Supabase projects pause after a week without activity. A daily Vercel cron calls this
// to run one tiny query. Vercel sends "Authorization: Bearer $CRON_SECRET" when CRON_SECRET is set.
export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Cache-Control', 'no-store');
    const secret = process.env.CRON_SECRET;
    if (secret && req.headers.authorization !== `Bearer ${secret}`)
        return res.status(401).json({ ok: false });
    const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key)
        return res.status(200).json({ ok: true, skipped: 'Supabase not configured' });
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await db.from('profiles').select('user_id', { head: true, count: 'exact' }).limit(1);
    return res.status(error ? 500 : 200).json({ ok: !error });
}
