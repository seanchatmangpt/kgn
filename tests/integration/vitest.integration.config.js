// KGEN v1.0 Integration Test Configuration
// Agent #9: Integration Test Strategist

import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    // Integration tests should have longer timeouts
    testTimeout: 30000,
    hookTimeout: 10000,

    // Include all integration test files
    include: [
      'tests/integration/**/*.test.js',
      'tests/integration/**/*.spec.js'
    ],

    // Exclude unit test files from packages
    exclude: [
      'packages/**/*.test.js',
      'packages/**/*.spec.js',
      'node_modules/**/*',
      'dist/**/*'
    ],

    // Set up test environment
    setupFiles: [
      'tests/integration/setup.js'
    ],

    // Environment variables for integration tests
    env: {
      TEST_MODE: 'integration',
      NODE_ENV: 'test',
      KGEN_TEST_DIR: path.join(process.cwd(), 'tests/integration/fixtures'),
      KGEN_LOG_LEVEL: 'warn' // Reduce noise in tests
    },

    // Reporters for CI/CD integration
    reporters: ['verbose', 'junit'],
    outputFile: {
      junit: './test-results/integration-junit.xml'
    },

    // Coverage configuration for integration tests
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      reportsDirectory: './coverage/integration',
      include: [
        'packages/*/src/**/*.js'
      ],
      exclude: [
        'packages/*/tests/**/*',
        'packages/*/node_modules/**/*',
        'tests/**/*',
        '**/*.test.js',
        '**/*.spec.js'
      ],
      thresholds: {
        // Lower thresholds for integration tests since they focus on cross-package behavior
        global: {
          branches: 50,
          functions: 50,
          lines: 60,
          statements: 60
        }
      }
    },

    // Pool configuration for parallel execution
    pool: 'threads',
    poolOptions: {
      threads: {
        // Use fewer threads for integration tests to avoid resource conflicts
        minThreads: 1,
        maxThreads: 2
      }
    },

    // Retry configuration for flaky filesystem operations
    retry: 2,

    // Sequence configuration
    sequence: {
      // Run smoke tests first
      hooks: 'stack',
      setupFiles: 'list'
    }
  },

  // Resolve configuration for proper package imports
  resolve: {
    alias: {
      '@kgen/core': path.resolve('./packages/kgen-core/src'),
      '@kgen/cli': path.resolve('./packages/kgen-cli/src'),
      '@kgen/templates': path.resolve('./packages/kgen-templates/src'),
      '@kgen/rules': path.resolve('./packages/kgen-rules/src'),
      '@kgen/test-utils': path.resolve('./packages/test-utils/src')
    }
  },

  // Define constants for test configuration
  define: {
    __KGEN_VERSION__: '"1.0.0"',
    __TEST_MODE__: '"integration"'
  }
});