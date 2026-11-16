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
      ? ['./tests/cucumber-setup.js', './tests/london-school-setup.js']
      : ['./tests/setup.js'],

    // Timeouts
    testTimeout: 30000,
    hookTimeout: 10000,
    teardownTimeout: 10000,

    // Include patterns based on mode
    include: isBDD ? [
      // BDD/Cucumber tests - only .spec.js files, not step definitions
      'tests/london-school/**/*.spec.js'
    ] : [
      // Unit tests
      'packages/**/*.{test,spec}.js',
      'tests/**/*.{test,spec}.js',
      '!tests/features/**',
      '!tests/generated/**',
      '!tests/london-school/**'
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
      '**/.lh/**',
      // Exclude problematic generated BDD files and step definitions
      'tests/generated/**/*.spec.js',
      'tests/london-school/universal-steps.spec.js',
      '**/*.feature', // Don't try to run .feature files directly
      '**/*.steps.js' // Step definitions are imported, not run directly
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
    // BUT: E2E tests need forks pool for process.chdir()
    pool: 'threads',
    poolOptions: {
      threads: {
        singleThread: false,
        isolate: true
      },
      forks: {
        singleFork: false,
        isolate: true
      }
    },
    poolMatchGlobs: [
      // E2E tests that use process.chdir() must run in forks (not threads)
      ['tests/e2e/**/*.test.js', 'forks']
    ],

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
      '@kgn/core': resolve(process.cwd(), 'packages/kgen-core/src'),
      '@kgn/cli': resolve(process.cwd(), 'packages/kgen-cli/src'),
      '@kgn/rules': resolve(process.cwd(), 'packages/kgen-rules/src'),
      '@kgn/templates': resolve(process.cwd(), 'packages/kgen-templates/src'),
      '@kgn/test-utils': resolve(process.cwd(), 'packages/test-utils')
    }
  },

  // Environment variables
  define: {
    'process.env.KGEN_TEST_MODE': isBDD ? '"bdd"' : '"unit"',
    'process.env.KGEN_TEST_DATA_DIR': `"${resolve(process.cwd(), 'tests/test-data')}"`
  }
});