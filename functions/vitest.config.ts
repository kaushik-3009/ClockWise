import { defineConfig } from 'vitest/config';

// Own config so the web app's (jsdom + setup files) isn't picked up from the parent folder.
export default defineConfig({ test: { environment: 'node', include: ['src/**/*.test.ts'] } });
