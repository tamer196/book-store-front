import { defineConfig } from 'vitest/config';

// Loading jsdom is slow on a cold disk and the default 6 parallel workers then miss the worker start-up timeout.
export default defineConfig({
  test: {
    maxWorkers: 2,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
