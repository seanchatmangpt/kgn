import { defineConfig } from 'vitest/config';
import { getCucumberConfig } from '@amiceli/vitest-cucumber/config';

export default defineConfig({
  test: {
    ...getCucumberConfig({
      features: ['tests/features/**/*.feature'],
      stepDefinitions: ['tests/step-definitions/**/*.{js,ts}'],
    }),
    pool: 'threads',
    poolOptions: {
      threads: {
        singleThread: true,
      },
    },
    testTimeout: 30000,
    env: {
      NODE_ENV: 'test',
    },
  },
  resolve: {
    alias: {
      '@kgen/test-utils': '../test-utils/src/index.js',
    },
  },
});