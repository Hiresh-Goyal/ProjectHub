import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Tests run in a "production-like" env where the API base URL must be absolute.
    env: { VITE_API_BASE_URL: 'https://api.test/api/v1' },
  },
});
