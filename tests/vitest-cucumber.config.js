/**
 * Vitest Cucumber Configuration
 * Handles BDD test setup and configuration for KGEN
 */

import { defineConfig } from 'vitest/config';
import { resolve } from 'path';
import { cucumberPlugin } from '@amiceli/vitest-cucumber/plugin';

export default defineConfig({
  plugins: [
    cucumberPlugin({
      features: [
        'tests/features/**/*.feature',
        'features/**/*.feature',
        'packages/*/tests/features/**/*.feature',
        'packages/*/tests/bdd/features/**/*.feature'
      ],
      stepDefinitions: [
        'features/step_definitions/**/*.{js,ts}',
        'tests/step_definitions/**/*.{js,ts}',
        'packages/*/tests/step_definitions/**/*.{js,ts}'
      ],
      worldParameters: {
        tempDir: resolve(process.cwd(), 'tests/temp/cucumber'),
        fixturesDir: resolve(process.cwd(), 'tests/fixtures'),
        testDataDir: resolve(process.cwd(), 'tests/test-data')
      }
    })
  ],
  test: {
    name: 'KGEN BDD Test Suite',
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/cucumber-setup.js'],
    include: [
      'tests/features/**/*.feature',
      'features/**/*.feature',
      'packages/*/tests/features/**/*.feature'
    ],
    exclude: [
      'node_modules/**',
      'dist/**',
      'build/**'
    ]
  }
});