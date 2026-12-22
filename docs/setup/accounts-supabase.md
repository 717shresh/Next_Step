# Switching on accounts and sync (Supabase, free)

Sign-in options: Google, email + password (with "Forgot password?"), and a no-password email code.

Without these steps the app works fully as guest-only and hides every sign-in button.
Takes about 20 minutes. You do every step yourself; never paste keys into a chat.

## 1. Create the project
1. Go to supabase.com → sign in → **New project**. Name: `next-step`. Pick the region closest to your users. Save the database password somewhere safe (the app doesn't need it).
2. Wait until the project is ready.

## 2. Create the tables
1. Left menu → **SQL Editor** → **New query**.
2. Paste the whole of `next-step-app/supabase/migrations/001_init.sql` → **Run**. It should say "Success. No rows returned".
3. Left menu → **Table Editor**: you should see `tasks` and `profiles`, each with an "RLS enabled" badge.

## 3. Email sign-in with a code
1. **Authentication → Sign In / Providers → Email**: make sure Email is enabled. Leave "Confirm email" on.
2. **Authentication → Emails → Templates → Magic Link**: replace the message body with something like:
   ```html
   <h2>Your Next Step code</h2>
   <p>Enter this code in the app: <strong>{{ .Token }}</strong></p>
   <p>Or <a href="{{ .ConfirmationURL }}">tap here to sign in</a>.</p>
   ```
   Do the same for the **Confirm signup** template (first-time sign-ins use it). The **Reset Password** template can stay as it is (it sends a link).
4. **Authentication → Sign In / Providers → Email**: set the minimum password length to 8.
3. Note: Supabase's built-in email only sends a few emails per hour. That's fine for a demo. For real use, add a free SMTP sender (for example Resend) under **Authentication → Emails → SMTP Settings**.

## 4. Google sign-in (optional but recommended)
1. console.cloud.google.com → create a project → **APIs & Services → OAuth consent screen** → External → app name "Next Step", your support email → save.
2. **Credentials → Create credentials → OAuth client ID → Web application**.
   - Authorized JavaScript origins: `https://YOUR-SITE.vercel.app`
   - Authorized redirect URIs: `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback` (copy the exact one shown on Supabase's Google provider page)
3. Copy the Client ID and Client secret into Supabase → **Authentication → Sign In / Providers → Google** → enable → save.

## 5. Allowed addresses
**Authentication → URL Configuration**:
- Site URL: `https://YOUR-SITE.vercel.app`
- Redirect URLs: add `https://YOUR-SITE.vercel.app/auth/callback` and `http://localhost:5173/auth/callback`

## 6. Keys into Vercel
Supabase → **Project Settings → API Keys** (or **Data API** for the URL).
Vercel → your project → **Settings → Environment Variables**, add:

| Name | Value | Notes |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://YOUR-PROJECT-REF.supabase.co` | public |
| `VITE_SUPABASE_ANON_KEY` | the **publishable** key (`sb_publishable_…`) or legacy `anon` key | public by design; row-level security protects data |
| `SUPABASE_SERVICE_ROLE_KEY` | the **secret** key (`sb_secret_…`) or legacy `service_role` key | **secret**: mark as Sensitive. Used only by the delete-account and keep-alive functions |
| `CRON_SECRET` | any long random string | lets only Vercel's daily cron call the keep-alive |

Then **Deployments → … → Redeploy** (the `VITE_` values are baked in at build time).

For local testing, put the two `VITE_` values in `next-step-app/.env.local` (already ignored by git).

## 7. Check it works
1. Open the site, finish one step, tap **Sign in** on the "Save your progress across devices?" card, sign in with email. Profile → Account should say "Synced just now".
2. Open the site in another browser or your phone, choose **I already have an account**, sign in: your tasks appear.
3. Privacy check: sign in as a second email in a private window. It must show none of the first account's tasks.
4. Free projects pause after a week with no activity; the daily cron (`/api/keep-alive`, set in `vercel.json`) prevents that. Vercel → Settings → Cron Jobs should list it.
