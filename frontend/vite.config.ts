import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

// Local development proxies /api to the Spring Boot backend, so browser requests stay
// same-origin and no CORS change is needed. Production builds call VITE_API_BASE_URL directly.
const devProxyTarget = process.env.DEV_PROXY_TARGET ?? 'http://localhost:8080';

// The backend only accepts sign-ins from the addresses listed in its FRONTEND_URL setting, which defaults to
// http://localhost:5173. The browser sends the address it was opened from, so the dev server must be opened as
// "localhost", not "127.0.0.1". Set DEV_HOST to override (for example when FRONTEND_URL lists another address).
const devHost = process.env.DEV_HOST ?? 'localhost';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    host: devHost,
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: devProxyTarget, changeOrigin: true },
    },
  },
  preview: {
    host: devHost,
    port: 4173,
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router'],
          data: ['@tanstack/react-query', 'react-hook-form', '@hookform/resolvers', 'zod'],
          motion: ['motion'],
          radix: ['radix-ui'],
          dnd: ['@dnd-kit/core', '@dnd-kit/utilities'],
        },
      },
    },
  },
});
