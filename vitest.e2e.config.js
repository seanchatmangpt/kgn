import { defineConfig } from 'vitest/config';
import vitestCucumberPlugin from '@amiceli/vitest-cucumber/plugin';

export default defineConfig({
  plugins: [
    vitestCucumberPlugin({
      features: ['tests/e2e/features/**/*.feature'],
      steps: ['tests/e2e/features/**/*.steps.js']
    })
  ],
  test: {
    name: 'KGEN E2E Test Suite',
    globals: true,
    environment: 'node',
    testTimeout: 60000, // 60 seconds for E2E tests
    hookTimeout: 30000, // 30 seconds for setup/teardown

    include: [
      'tests/e2e/**/*.test.js',
      'tests/e2e/features/**/*.feature'
    ],

    setupFiles: ['tests/e2e/setup.js'],

    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/**',
        'tests/**',
        '**/*.test.js',
        '**/*.steps.js'
      ]
    },

    reporters: ['verbose'],

    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true // Run E2E tests sequentially
      }
    },

    env: {
      DETERMINISTIC: 'true',
      TZ: 'UTC',
      LC_ALL: 'C.UTF-8'
    }
  }
});