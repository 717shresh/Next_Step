# Next Step

A mobile-first prototype that helps people start, pause, and resume important tasks. It is intentionally not a full planner or task manager.

**Tagline:** Turn big tasks into one small next step, and pick up right where you left off.

## Stack

- React 18 + TypeScript + Vite
- Tailwind CSS + custom responsive styles
- Browser `localStorage` for tasks, settings, and research events
- Optional Vercel Node serverless function at `api/next-step-ai.ts`
- Optional AI via free Google Gemini / Groq tiers (keys stay server-side)
- PWA manifest + service worker

There is no login, database, third-party account system, or multi-user sync. Each browser/device has its own local data. Buddy sharing and nudges are prototype-only; no messages are sent to another person.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`). The frontend and all rule-based flows work without an API key. When running Vite directly, AI requests fall back because Vite does not serve the Vercel `/api` function.

### Run the Vercel function locally (optional)

Install the Vercel CLI and use its local runtime:

```bash
npm install
npx vercel dev
```

Create a local `.env.local` file (do not commit it) with:

```env
GEMINI_API_KEY=your_free_gemini_key
GROQ_API_KEY=your_free_groq_key
```

The serverless function uses these keys only on the server. Never add the key to a `VITE_` variable or commit it to GitHub.

## Build locally

```bash
npm run typecheck
npm run build
npm run preview
```

The static production bundle is written to `dist/`. The Vercel function is deployed separately from `api/` by Vercel.

## Deploy to Vercel

1. Push the contents of this folder to the root of a GitHub repository.
2. Sign in at [Vercel](https://vercel.com/) with GitHub and choose **Add New → Project**.
3. Import the repository. Use these settings:
   - Framework preset: **Vite**
   - Root directory: `./`
   - Install command: `npm install`
   - Build command: `npm run build`
   - Output directory: `dist`
4. (For AI steps, free) In **Project → Settings → Environment Variables**, add one or both:
   - `GEMINI_API_KEY` — free key from [Google AI Studio](https://aistudio.google.com/apikey) (no card)
   - `GROQ_API_KEY` — free key from [Groq Console](https://console.groq.com/keys) (no card), used as backup
5. Deploy (or redeploy after adding keys).

### How the free AI works

The API tries each configured model in order: Gemini `gemini-3.1-flash-lite`, then `gemini-3.5-flash-lite`, then Groq `openai/gpt-oss-20b` and `qwen/qwen3.8-27b`. Each has its own free quota. A model that is rate-limited, down, slow (over 7 s), or returns output that fails validation is skipped and the next one is tried; rate-limited models are skipped for a minute or more. Identical requests within an hour are served from a cache and use no quota. If every model fails, the app uses its built-in steps, so it keeps working.

Free-tier notes: Google may use free-tier Gemini prompts to improve its products, and Groq's free plan allows about 10 requests a minute and 100 a day per model. Change the model lists with `GEMINI_MODELS` / `GROQ_MODELS` if Google or Groq rename models. `OPENAI_API_KEY` (with optional `OPENAI_BASE_URL`) still works as an extra provider.

### AI safety settings (optional)

- `RATE_LIMIT_PER_MINUTE` / `RATE_LIMIT_PER_DAY` — per-IP limits on the AI endpoint (defaults 20 / 300). They are kept in memory per serverless instance, so they stop casual abuse but are not a hard global cap; set a spending limit in your OpenAI account as well.
- `ALLOWED_ORIGINS` — extra sites allowed to call the API from a browser (default `https://717shresh.github.io`). The deployment's own domain is always allowed; requests from anywhere else get HTTP 403.
- `GET /api/next-step-ai` returns `{"ai": true|false}` so the app can show whether AI is connected. It never reveals the key.

Deploy to Vercel so the app and the AI endpoint share one domain. If you host the frontend somewhere else (for example GitHub Pages, which needs a public repo on a free account), build it with `VITE_API_BASE` set to your Vercel URL and add that site to `ALLOWED_ORIGINS`.

### Updates and caching

Built files have content hashes in their names and the service worker fetches pages from the network first, so a new deploy reaches users on their next visit without a hard refresh.

No database, storage bucket, or other infrastructure is needed. Vercel automatically deploys later commits pushed to the connected production branch. The PWA service worker registers only on a top-level Vercel **production** deployment, not in local preview, Vercel preview deployments, or an iframe.

## Included functionality

### Core loop

- Today greeting, Yesterday's Note, energy and available-time selectors.
- One suggested task at a time; other tasks are behind **All tasks**.
- Time/energy sizing, **Too big**, **Too small**, **Decide for me**, and **Pick another task**.
- Three-part session: 2-minute starter, selected focus step, and 2-minute wrap-up.
- Quiet countdown timer with pause/done controls.
- Step resources with Open/Resume, preview, and **Use as first step**.
- Park it sheet with note, reason, reminder preference, and reopen location.
- One-time ease feedback and optional learning note per task.
- Welcome back after two or more virtual days, with a shorter return step.

### Tasks and support

- Add/edit task, project, why, due date, barrier, four editable step sizes, and resources.
- Six sample tasks and an option to start empty.
- Study buddy name and next-step-only preview, nudge preferences, and shared reading-list checkboxes (mock only).
- In-app idle, deadline-progress, and saved-resource nudges. Nothing interrupts the Step view. Repeatedly snoozed idle nudges change to a barrier check-in.
- Weekly review, completed steps, stuck tasks, saved-versus-used resources, patterns card, and a one-task light-week plan.

### Optional AI layer

- AI-assisted and Rule-based modes; AI-assisted is the default.
- Task decomposition, resizing, Decide for me, smart Park it summary, context-aware Welcome back, resource-grounded steps, and aggregate behavioural insight wording.
- Zod validation on client responses and server-side validation before returning results.
- 8-second client timeout, one retry, 10-call/minute client limit, and identical-request cache.
- Deterministic fallback when the key is absent, the browser is offline, the request times out, or validation fails.
- Resource links are fetched server-side with redirect checks, public-address checks, content-type restrictions, and response-size limits. Uploaded `.txt`, `.md`, and text-based PDF files are extracted in the browser; scanned PDFs may not yield text.
- AI receives only the information required for the selected action. Task text is sent to the AI provider only in AI-assisted mode. Avoid entering sensitive information.

### Research Test Panel

Long-press the logo for one second to open the hidden panel.

- Virtual clock: +1, +3, +7 days, and reset.
- Load sample tasks or clear local data.
- Participant code, session ID, and AI-assisted/Rule-based mode.
- Event log with virtual and real timestamps, mode, latency, fallback and validation fields.
- Copy CSV and download CSV.
- Derived measures by mode and an idea map.

### PWA

- Web manifest, 192/512 icons, maskable icon, favicon, and Apple touch icon.
- Service worker caches the app shell and same-origin assets after a published production visit.
- Tasks and research history remain available offline through localStorage. AI actions fall back to rule-based behaviour offline.
- Install action in Settings. On iPhone, use **Share → Add to Home Screen**.

## Data and privacy notes

- All tasks, settings, and event logs are stored in the current browser's `localStorage` under `next-step-complete-v2`.
- Clearing browser site data removes this prototype's local data.
- Buddy is a visual prototype only. There is no real sharing, messaging, push notification, login, or cross-device sync.
- In AI-assisted mode, the selected task context or readable resource text may be sent to the configured OpenAI API through the Vercel function. The API key is never sent to the browser.
- The resource reader does not bypass logins or access scanned-image text. If content cannot be read, the UI should use a clearly labelled title-only fallback rather than invent source details.

## Project structure

```text
next-step/
├── api/
│   └── next-step-ai.ts       # Secure optional Vercel serverless AI endpoint
├── public/
│   ├── apple-touch-icon.png
│   ├── favicon.png
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── icon-maskable.png
│   ├── manifest.webmanifest
│   ├── next-step-logo.webp
│   └── sw.js
├── src/
│   ├── App.tsx               # Typed application state and screens
│   ├── main.tsx              # React entry + production PWA registration
│   └── styles.css            # Responsive design system
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig*.json
├── vercel.json
└── vite.config.ts
```

## Prototype boundaries

This is a research prototype, not a production task-management service. No multi-user sync, real buddy messaging, calendar integration, push notifications, payments, or account system are included. Review the AI mode's privacy note and obtain participant consent before a research session that sends task text to an AI provider.
