import { defineConfig } from 'vitest/config';
import { getCucumberConfig } from '@amiceli/vitest-cucumber/config';

export default defineConfig({
  test: {
    ...getCucumberConfig({
      features: ['e2e/features/**/*.feature'],
      stepDefinitions: ['e2e/step-definitions/**/*.{js,ts}'],
    }),
    pool: 'threads',
    poolOptions: {
      threads: {
        singleThread: true,
      },
    },
    testTimeout: 60000, // Longer timeout for E2E tests
    env: {
      NODE_ENV: 'test',
    },
  },
  resolve: {
    alias: {
      '@kgen/test-utils': './packages/test-utils/src/index.js',
    },
  },
});