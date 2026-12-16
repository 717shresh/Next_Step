
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  // GitHub Pages uses a repository subpath.
  // Local development and Vercel use the root path.
  base: process.env.GITHUB_PAGES === 'true'
    ? '/Next_Step/'
    : '/',

  define: {
    'import.meta.env.VERCEL_ENV': JSON.stringify(
      process.env.VERCEL_ENV || ''
    ),
  },

  server: {
    port: 5173,
  },

  // Vite's default output adds a content hash to every file name
  // (e.g. assets/index-3f9a1c.js), so a new deploy always gets new URLs
  // and browsers/service workers can never serve a stale bundle.
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
