
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  // GitHub Pages uses a repository subpath.
  // Local development and Vercel use the root path.
  base: process.env.GITHUB_PAGES === 'true'
    ? '/next-step/'
    : '/',

  define: {
    'import.meta.env.VERCEL_ENV': JSON.stringify(
      process.env.VERCEL_ENV || ''
    ),
  },

  server: {
    port: 5173,
  },

  build: {
    outDir: 'dist',
    emptyOutDir: true,

    rollupOptions: {
      output: {
        entryFileNames: 'assets/app.js',
        chunkFileNames: 'assets/[name].js',

        assetFileNames: (assetInfo) =>
          assetInfo.name?.endsWith('.css')
            ? 'assets/app.css'
            : 'assets/[name][extname]',
      },
    },
  },
});
