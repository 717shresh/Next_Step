import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
const env = (import.meta as any).env;
if (env.PROD && env.VERCEL_ENV === 'production' && window.self === window.top && 'serviceWorker' in navigator) {
    // When a new service worker takes over (after a deploy), reload once so the
    // user sees the new version straight away instead of needing a hard refresh.
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || reloaded)
            return;
        reloaded = true;
        window.location.reload();
    });
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(reg => reg.update()).catch(() => { }));
}
