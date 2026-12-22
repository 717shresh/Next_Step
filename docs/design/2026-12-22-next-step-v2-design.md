# Next Step v2: product design

Status: draft for approval · 22 Dec 2026 · Repo: `Saharshjain78/next-step-ai`

## 1. What we are building

Next Step helps one person **start, pause and resume** a task they keep putting off. You pick a task. The app gives you a first step small enough to begin now. When you get interrupted, it saves exactly where you were. When you come back, it puts you straight back there.

v2 turns the course prototype into a real product. It works properly on phones and laptops, has real accounts that sync across devices, a short onboarding with a profile that actually changes the steps you get, and a reliable core loop.

### Understanding summary
- **What:** a responsive web app (PWA) with optional accounts and sync, onboarding, a short profile, a rebuilt session screen, a Tasks screen, an honest Buddy, a kinder Review, and AI steps personalised by the profile.
- **Why:** to become a product people keep using, not a test build.
- **Who:** anyone with work they put off: students, professionals, freelancers, people with home and life admin.
- **Constraints:** ₹0 running cost (free tiers only), hosted on Vercel, built on this repo.
- **Non-goals (v2):** teams and shared task lists, Jira/Asana/Trello API integrations, app or website blocking, native mobile apps, chat with the AI, paid plans.

### Assumptions
1. Accounts use **Supabase** (free tier: 50k monthly users, 500 MB database). Sign-in is Google or an email code. Guests can use the full app without signing in.
2. On each device, data stored on that device is the source of truth and the cloud is a sync copy. The app works offline.
3. AI stays free: Gemini, then Groq, then built-in templates (this chain already exists).
4. Uploaded files are stored as extracted text only, capped at 200 KB per resource, so no file storage service is needed.
5. Research tools (event log, CSV export, test panel) stay, hidden behind the existing test-panel switch.
6. Scale: hundreds of users, not thousands. The free tiers cover this with room to spare.
7. Performance: usable within 2 s on a phone over 4G, JS bundle under 250 KB gzipped, and every AI wait has a loading state and a fallback.

## 2. Decision log

| # | Decision | Alternatives | Why |
|---|---|---|---|
| D1 | Real product, not a retest build | Course-only scope | User's direction (22 Dec) |
| D2 | Build on `next-step-ai`, merging the team's "after test 1" changes and fixing their 4 bugs | Team repo; fork-then-PR | User chose it; already has free AI and the cache fix |
| D3 | Guest-first; sign-in offered after the first finished session and in Profile, never before the first step | Login wall | A sign-in screen before the first step loses users at the most fragile moment |
| D4 | Supabase Auth: Google plus email 6-digit code | Firebase; Clerk; password accounts | Free, Postgres with row-level security, no passwords to store or reset |
| D5 | One database row per task, newest `updated_at` wins, pull on load and focus | Whole state as one blob; realtime | Per-task rows avoid losing a whole account to one stale device; realtime isn't needed for a single user |
| D6 | Profile is 4 questions plus an optional name; no personality quiz | Personality and persona types | Every question must change something the app does (see §5) |
| D7 | Onboarding: about 60 s upfront, then one-time tips in context | Full upfront tour; interactive coach marks | Gets the user to their first step quickly; tips appear when they're relevant |
| D8 | Sidebar on ≥768 px and a two-pane session screen on ≥1024 px | Wider single column | On a laptop the timer and its actions must stay visible without scrolling |
| D9 | Split `App.tsx` (1,046 lines) into feature modules; add React Router and Zustand | Keep one file | Accounts, routes and layouts can't be added safely to one file of one-line components |
| D10 | The timer stores an end time, not a countdown | Interval countdown (current) | The timer stays correct after reload, across tabs and when the phone sleeps |
| D11 | Buddy = clear roles plus a check-in message you send yourself, and an optional read-only progress link | Buddy accounts with in-app nudges; remove Buddy | Real and honest; needs no messaging backend |
| D12 | Plain labels: Step (not chunk), Pause & save (not Park it), "Time for this session" | Keep the current words | Users mixed these terms up |
| D13 | Vercel daily cron pings Supabase | Nothing | Free Supabase projects pause after 7 days without activity |
| D14 | Vitest for logic, Playwright for 6 flows × 3 screen sizes | Manual testing | Sync and resume are easy to break and costly to get wrong |

## 3. Architecture

```
Browser (React 18 + Vite + Tailwind, PWA)
  ├─ store (Zustand, persisted to localStorage, schema v4 + migration from v3)
  ├─ sync (only when signed in): queue of changed task ids → Supabase upsert; pull on load/focus
  ├─ router: / (Today) /tasks /task/:id /session/:id /buddy /review /profile /welcome /auth/callback /b/:token
  └─ ai client → /api/next-step-ai (existing, + profile context, + "smaller" action)
Vercel
  ├─ static app
  ├─ /api/next-step-ai      (exists: Gemini → Groq → templates, rate limit, origin check)
  ├─ /api/account-delete    (new: service key deletes the user and their rows)
  ├─ /api/buddy/:token      (new: read-only progress snapshot)
  └─ cron /api/keepalive    (new: daily)
Supabase (free): auth.users, public.profiles, public.tasks, public.buddy_links — all with row-level security on user_id = auth.uid()
```

**Code layout**
- `src/types.ts`: shared types.
- `src/store/`: state, actions, migration and selectors.
- `src/sync/`: Supabase client and the sync queue.
- `src/ai/`: AI client and templates.
- `src/features/`: `onboarding`, `today`, `tasks`, `session`, `buddy`, `review`, `profile`, `auth`.
- `src/ui/`: Sheet, Modal, Nav, TimerCard, Tip, Toast.

**Data model changes (local and cloud)**
- `Task.session`: `{ steps: Step[], index, doneIdx: number[], endsAt | remainingSec, minutes, energy, startedAt, pausedAt, note, resourceId }`. This is what makes resume exact. Today, steps live only in component memory, which is why a resume returns to the warm-up step.
- `Task.pinned: boolean` (up to 3 on Today) and `Task.updatedAt`.
- `Profile`: `{ name, useFor[], startStyle, blockers[], energyTime, onboardedAt, tipsSeen[] }`.
- Supabase `tasks`: `id uuid, user_id, data jsonb, updated_at, deleted bool`. Plus `profiles(user_id, data jsonb, updated_at)` and `buddy_links(token, user_id, revoked)`.

## 4. Screens and behaviour

**Layout.** Phone (<768 px): bottom nav with Today, Tasks, Buddy and Review, and a profile avatar at the top right. Tablet and laptop (≥768 px): a left sidebar with the same items plus Profile. Content is capped at 1,100 px.

**Session screen.** On phones, the timer card is pinned to the bottom (with Pause & save, Done with this step, and Make it smaller) and the steps scroll above it. On ≥1024 px it has two panes: the timer and actions on the left (sticky), and steps, notes and resources on the right. Keyboard shortcuts: Space starts or pauses the timer, D marks the step done, P pauses and saves, S makes the step smaller.

**Today.**
1. A **Resume** card at the top: task name, the step you stopped at, your note and resource, and a Continue button.
2. Up to 3 pinned tasks.
3. Energy and "Time for this session", defaulting from the profile and time of day.
4. Start.

"How it works" can be closed and is covered by onboarding.

**Tasks.** The full list, with filters for Active, Paused and Done. Add a task with only a title (due date, notes and resources optional). Edit, pin and delete, with Undo. **Paste a list** turns each line into a task.

**Session.** Steps come from AI or templates. Each step has a "done when…" check and can be edited inline, with autosave and a visible "Saved". Pause & save records the step, how far you got, a note and a resource. Coming back shows a **You stopped here** marker on that step, with the note beside it. Done shows Undo for 5 s. The browser tab title shows the time left. An optional notification fires when the timer ends.

**Buddy.** A role line: "You choose a buddy. They only see what you send." **Send check-in** shares the task, the step and how far you got, through the Web Share API, WhatsApp or a copied message. Signed-in users can create a **progress link** (`/b/:token`) showing first name, current task title and steps done this week. The link can be revoked. The fake Riya preview and the mock switches are removed.

**Review.** Steps finished this week, grouped by task, with no scores. A kind line for quiet weeks. "What is stuck" lists tasks paused for more than 3 days, each with Make it smaller. "Saved vs used" is removed. **Plan a light week** pins 1–3 tasks and sets the default session to 10 minutes; this flow is now tested and working.

**Profile.** Name, the profile answers (editable), AI On/Off, account status, export (JSON), delete account, sign out, and research tools (hidden).

## 5. Onboarding and profile

The flow takes about 60 s and every screen can be skipped:

1. **Welcome:** "Start the task you keep putting off. One small step at a time." Buttons: Get started, or I have an account.
2. **Three cards:** Pick one task → Do a small step → Pause & save, then come back to the exact spot.
3. **Profile (4 taps):**

| Question | Options | What it changes |
|---|---|---|
| What will you use it for? (pick any) | Study · Work · Creative · Home & life | AI context; which templates are used (fixes study-style steps for chores) |
| How do you like to start? | Tiny (2 min) · Small (10 min) · Straight in (25 min) | Default first step size and session length |
| What usually stops you? (pick any) | Don't know where to start · Too big · Low energy · Distracted · Missing info | Default barrier; AI step style; which tip appears first |
| When is your energy best? | Morning · Afternoon · Evening · It varies | Energy defaults by time of day |

4. **First task:** a title only, then Start. You're in a session in under a minute.
5. **After the first finished session:** "Save your progress across devices?", with Google or email, or Not now.
6. **One-time tips** at the right moment: the first Pause & save, the first resume, the first time on Buddy, and the first time on Review.

The AI receives only a short profile line, such as "uses: work, home; starts tiny; blocked by: too big". It never receives the name.

## 6. AI changes
- Requests add the profile line and the selected resource text (up to 2,000 characters). Each step returns a `doneWhen` check.
- New `smaller` action: split the current step into 2–3 steps of ≤5 min. Without AI, a template does the split.
- New templates for home and life tasks, plus an academic fix: "slides for thesis" now uses creating steps, not reading steps.
- Existing guards stay: Zod validation, a 7 s timeout per call and 16 s in total, the 1-hour cache and rate limits.

## 7. Sync, errors and edge cases
- **First sign-in with local tasks:** upload all of them. If the account already has tasks, merge by id and the newer `updatedAt` wins. Nothing is deleted.
- **Offline:** changes are queued, sent again when back online with backoff, and a small "Offline · saved on this device" indicator shows meanwhile.
- **Two devices edit the same task:** the newer edit wins for the whole task. This is acceptable for one person.
- **Auth callback fails:** stay a guest, show the error, and keep local data.
- **Supabase not configured** (no environment variables): sign-in is hidden and the app works fully as guest-only.
- **AI fails:** templates are used, with a "Using built-in steps" line.
- **Timer across tabs:** the end time is shared through storage events, so the last change wins.
- **Old data (v3):** migrated to v4, and in-progress tasks get a session rebuilt from their steps.
- **Delete account:** a server function with the service key deletes the rows and the auth user, after a typed confirmation.

## 8. Testing
- **Vitest:** v3→v4 migration, session save and restore, the sync merge rules, step building and splitting, and profile→defaults mapping.
- **Playwright** at 375, 768 and 1280 px:
  1. Onboarding to the first step.
  2. Pause & save, reload, then resume at the exact step.
  3. Make it smaller.
  4. Paste a list.
  5. Light week plan.
  6. Buddy check-in.
- **Manual:** real Google and email sign-in, sync between two browsers, the row-level security check (user B can't read user A's tasks), and a Lighthouse score of 90+ for performance and accessibility on mobile.

## 9. Build order
**Phase 0: foundations**
1. Merge the zip changes and fix its 4 bugs.
2. Add React Router, Zustand and Vitest.
3. Split `App.tsx` into modules with no behaviour change.
4. Add the v4 schema and migration.
5. Add design tokens and the responsive shell (sidebar and bottom nav).

**Phase 1: core loop**
6. Persisted session and the end-time timer.
7. Session screen layout (pinned bar, two panes) and keyboard shortcuts.
8. "You stopped here" marker and the Resume card.
9. Label renames.
10. Done with Undo.
11. Inline step editing with autosave.
12. Tasks screen, pinning and Paste a list.

**Phase 2: onboarding and profile**
13. Welcome, cards, profile and first task.
14. Profile screen.
15. One-time tips.
16. AI: profile context, `doneWhen`, `smaller`, and the new templates.

**Phase 3: accounts and sync**
17. Supabase client and auth UI (Google and email code).
18. Tables and row-level security in SQL migration files.
19. Sync queue, first-sign-in merge and offline indicator.
20. Export and account deletion.
21. Keep-alive cron.

**Phase 4: Buddy, Review and polish**
22. Buddy check-in and progress link.
23. Review rework and the light-week flow.
24. End-of-timer notification and tab title.
25. Accessibility pass.
26. Playwright suite.
27. Lighthouse checks.
28. Deploy.

**Only you can do these** (accounts in your name; I'll give exact click-by-click steps):
- Create a free Supabase project.
- Create a Google OAuth client in Google Cloud.
- Import the repo into Vercel with Root Directory set to `next-step-app`.
- Paste these into Vercel environment variables: `GROQ_API_KEY`, `GEMINI_API_KEY` (optional), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.

## 10. Risks
- **The free Supabase project pauses:** handled by the keep-alive cron (D13). If it does pause, the app still works as guest-only on each device.
- **Google OAuth consent screen:** until the app is verified, Google shows an "unverified app" warning. The email code works without it.
- **Free AI limits:** templates always work. Heavy use may hit Groq and Gemini daily caps.
- **Sync bugs could lose data:** tasks are never hard-deleted (`deleted` flag) and Vitest covers the merge rules.
- **The big refactor in Phase 0 could break things:** step 3 changes no behaviour and is checked against the current flows before anything new is added.
