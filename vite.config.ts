import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';

// GitHub Pages serves the site under /<repo>/; GITHUB_REPOSITORY is set in Actions.
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];

export default defineConfig({
  base: process.env.VITE_BASE ?? (repo ? `/${repo}/` : '/'),
  plugins: [vue()],
  build: { target: 'es2022', chunkSizeWarningLimit: 800 },
  test: {
    environment: 'node',
    include: ['tests/**/*.spec.ts'],
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
