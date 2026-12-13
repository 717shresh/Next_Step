# Next Step

A mobile-first task initiation and momentum-support prototype. Built with React, TypeScript, Vite and Tailwind CSS. All app data is stored in the browser's `localStorage`; there is no backend, account system or external database.

## Run locally

Requirements: Node.js 18+ and npm.

```bash
npm install
cd prototype
npm run dev
```

Open the local URL printed by Vite.

## Build for deployment

```bash
npm run build
npm run preview
```

The production build is written to `dist/`.

## GitHub

1. Create a new GitHub repository.
2. Extract this ZIP.
3. Upload the contents of this folder (including `src`, `public`, `package.json` and configuration files) to the repository root.
4. Commit and push.
5. To deploy, use GitHub Pages with an appropriate Vite Pages workflow, or deploy the repository through Vercel/Netlify. The service worker is registered only in production builds.

## Included functionality

- Today, Step, Park it, Welcome back, Study buddy and Weekly review views.
- Energy and available-time step sizing, with Too big / Too small adjustments.
- 2-minute timer, task resources, step completion and one-time ease feedback.
- Park notes and return-to-task flow.
- Buddy name, mock visibility preview, nudge preferences and shared reading-list checkboxes.
- Weekly activity summary and task-size reduction.
- Hidden demo panel: long-press the logo for one second; advance virtual time by 1, 3 or 7 days; inspect and download the event log as CSV.
- Local persistence and installable PWA shell with a basic offline cache.

## Notes / prototype boundaries

- Resource Open/Resume controls are local prototype actions; they do not access real files or external tutorials.
- Buddy sharing and nudges are mock UI only. Nothing is sent to another person and no push notifications are configured.
- PWA offline support caches the app shell and same-origin assets after a successful visit. The Google Fonts import needs a network connection unless the font is already cached by the browser.
- Browser localStorage is device/browser-specific. Clearing site data resets the prototype.
- The starter tasks are seeded on first run. To restore the initial demo data, clear `next-step-state` from localStorage in browser devtools.

## Project structure

```text
next-step/
├── public/
│   ├── favicon.webp
│   ├── manifest.webmanifest
│   ├── next-step-logo.webp
│   └── sw.js
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   └── styles.css
├── index.html
├── package.json
└── vite.config.ts
```
