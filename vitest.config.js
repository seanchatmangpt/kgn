/**
 * KGEN Unified Vitest Configuration
 * Single source of truth for all testing in the monorepo
 *
 * 80/20 PRINCIPLE: One config to rule them all
 */

import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

// Detect if we're running BDD tests
const isBDD = process.env.TEST_MODE === 'bdd' || process.argv.includes('--bdd');

export default defineConfig({
  test: {
    name: 'KGEN Test Suite',
    globals: true,
    environment: 'node',

    // Setup files based on test type
    setupFiles: isBDD
      ? ['./tests/cucumber-setup.js']
      : ['./tests/setup.js'],

    // Timeouts
    testTimeout: 30000,
    hookTimeout: 10000,
    teardownTimeout: 10000,

    // Include patterns based on mode
    include: isBDD ? [
      // BDD/Cucumber tests
      'tests/features/**/*.feature',
      'tests/features/**/*.spec.js',
      'tests/generated/**/*.spec.js',
      'packages/*/tests/features/**/*.spec.js'
    ] : [
      // Unit tests
      'packages/**/*.{test,spec}.js',
      'tests/**/*.{test,spec}.js',
      '!tests/features/**',
      '!tests/generated/**'
    ],

    // Always exclude
    exclude: [
      'node_modules/**',
      'dist/**',
      'build/**',
      'vendors/**',
      '**/*.d.ts',
      '**/*.config.{js,ts}',
      '**/fixtures/**',
      '**/.lh/**'
    ],

    // Reporters
    reporters: ['verbose'],
    outputFile: {
      json: './test-results/results.json',
      html: './test-results/index.html'
    },

    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      exclude: [
        'tests/**',
        'test-results/**',
        'coverage/**',
        '**/*.config.{js,ts}',
        '**/*.d.ts',
        '**/fixtures/**',
        'scripts/**',
        'docs/**'
      ],
      thresholds: {
        branches: 80,
        functions: 80,
        lines: 80,
        statements: 80
      }
    },

    // Parallel execution for speed
    pool: 'threads',
    poolOptions: {
      threads: {
        singleThread: false,
        isolate: true
      }
    },

    // Watch mode exclusions
    watchExclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/.git/**'
    ]
  },

  // Path resolution
  resolve: {
    alias: {
      '@kgen/core': resolve(process.cwd(), 'packages/kgen-core/src'),
      '@kgen/cli': resolve(process.cwd(), 'packages/kgen-cli/src'),
      '@kgen/rules': resolve(process.cwd(), 'packages/kgen-rules/src'),
      '@kgen/templates': resolve(process.cwd(), 'packages/kgen-templates/src'),
      '@kgen/test-utils': resolve(process.cwd(), 'packages/test-utils')
    }
  },

  // Environment variables
  define: {
    'process.env.KGEN_TEST_MODE': isBDD ? '"bdd"' : '"unit"',
    'process.env.KGEN_TEST_DATA_DIR': `"${resolve(process.cwd(), 'tests/test-data')}"`
  }
});