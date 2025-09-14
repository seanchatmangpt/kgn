/**
 * Vitest Configuration for KGEN London School TDD Testing
 *
 * Optimized configuration for:
 * - <5 second test execution
 * - London School mock-driven testing
 * - Property-based and golden file testing
 * - Memory-efficient parallel execution
 * - Comprehensive coverage reporting
 */

import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    // Test execution configuration
    globals: true,
    environment: 'node',
    testTimeout: 5000, // 5 second timeout for entire test suite
    hookTimeout: 1000,  // 1 second for setup/teardown

    // Parallel execution for performance
    pool: 'threads',
    poolOptions: {
      threads: {
        maxThreads: 4,
        minThreads: 2
      }
    },

    // File patterns
    include: [
      'packages/**/*.{test,spec}.{js,mjs,ts}',
      'tests/**/*.{test,spec}.{js,mjs,ts}',
      'packages/**/tests/**/*.{test,spec}.{js,mjs,ts}'
    ],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/.nyc_output/**',
      '**/coverage/**'
    ],

    // London School TDD specific patterns
    testMatch: [
      '**/*.london.test.{js,mjs}',
      '**/*.bdd.test.{js,mjs}',
      '**/*.contract.test.{js,mjs}',
      '**/*.property.test.{js,mjs}',
      '**/*.golden.test.{js,mjs}'
    ],

    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: [
        'text',
        'text-summary',
        'html',
        'json',
        'lcov'
      ],
      reportsDirectory: './coverage/london-tdd',

      // London School focuses on interaction testing
      // so we measure behavior coverage, not just line coverage
      thresholds: {
        global: {
          branches: 85,
        statements: 90,
          functions: 85,
          lines: 90
        }
      },

      // Include all KGEN packages
      include: [
        'packages/**/src/**/*.{js,mjs}',
        'packages/**/lib/**/*.{js,mjs}'
      ],
      exclude: [
        'packages/**/node_modules/**',
        'packages/**/tests/**',
        'packages/**/dist/**',
        '**/*.test.{js,mjs}',
        '**/*.spec.{js,mjs}',
        '**/mocks/**',
        '**/fixtures/**'
      ]
    },

    // Reporter configuration for London School insights
    reporters: [
      'verbose',
      'junit',
      ['json', { outputFile: './coverage/london-tdd/test-results.json' }]
    ],

    // Setup files for London School testing
    setupFiles: [
      './packages/test-utils/src/london-test-setup.js'
    ],

    // Global configuration
    globals: {
      // London School TDD environment variables
      LONDON_TDD_MODE: true,
      MOCK_ALL_EXTERNALS: true,
      BEHAVIOR_VERIFICATION: true,
      GOLDEN_FILES_DIR: './tests/golden',
      PROPERTY_TEST_ITERATIONS: 100,
      PERFORMANCE_BUDGET_MS: 5000
    },

    // Workspace configuration
    workspace: [
      // Core packages with London School tests
      {
        test: {
          name: 'kgen-core-london',
          root: './packages/kgen-core',
          testTimeout: 2000, // Core tests should be fast
          include: [
            'tests/**/*.london.test.js',
            'tests/**/*.contract.test.js'
          ]
        }
      },
      {
        test: {
          name: 'kgen-cli-london',
          root: './packages/kgen-cli',
          testTimeout: 1500,
          include: [
            'tests/**/*.london.test.js',
            'tests/**/*.bdd.test.js'
          ]
        }
      },
      {
        test: {
          name: 'kgen-templates-london',
          root: './packages/kgen-templates',
          testTimeout: 2500,
          include: [
            'tests/**/*.london.test.js',
            'tests/**/*.golden.test.js'
          ]
        }
      },
      {
        test: {
          name: 'kgen-rules-london',
          root: './packages/kgen-rules',
          testTimeout: 2000,
          include: [
            'tests/**/*.london.test.js',
            'tests/**/*.property.test.js'
          ]
        }
      },

      // Integration tests
      {
        test: {
          name: 'kgen-integration-london',
          root: './tests',
          testTimeout: 4000, // Integration tests can be slower
          include: [
            'integration/**/*.london.test.js',
            'e2e/**/*.bdd.test.js'
          ]
        }
      }
    ],

    // Mock configuration for London School
    mockReset: true,
    clearMocks: true,
    restoreMocks: true,

    // Performance and memory optimization
    maxConcurrency: 4,
    isolate: true,
    poolMatchGlobs: [
      // Fast tests in threads pool
      ['**/*.london.test.js', 'threads'],
      ['**/*.bdd.test.js', 'threads'],
      ['**/*.contract.test.js', 'threads'],

      // Property tests might need more resources
      ['**/*.property.test.js', 'forks'],
      ['**/*.golden.test.js', 'forks']
    ],

    // Retry configuration for flaky tests
    retry: 1,
    bail: 3, // Stop after 3 failures for fast feedback

    // Watch mode configuration
    watch: {
      ignore: [
        '**/node_modules/**',
        '**/dist/**',
        '**/coverage/**',
        '**/tests/golden/**' // Don't watch golden files
      ]
    }
  },

  // Build configuration for test utilities
  build: {
    target: 'node18',
    outDir: 'dist',
    lib: {
      entry: resolve(__dirname, 'src/index.js'),
      name: 'KGENTestUtils',
      fileName: 'index'
    },
    rollupOptions: {
      external: [
        'vitest',
        'node:fs',
        'node:path',
        'node:crypto',
        'node:worker_threads',
        'node:perf_hooks'
      ]
    }
  },

  // Resolve configuration for test imports
  resolve: {
    alias: {
      '@kgen/test-utils': resolve(__dirname, 'src'),
      '@kgen/core': resolve(__dirname, '../kgen-core/src'),
      '@kgen/cli': resolve(__dirname, '../kgen-cli/src'),
      '@kgen/templates': resolve(__dirname, '../kgen-templates/src'),
      '@kgen/rules': resolve(__dirname, '../kgen-rules/src')
    }
  },

  // Plugin configuration
  plugins: [
    // London School TDD custom plugin for behavior tracking
    {
      name: 'london-tdd-tracker',
      configureServer(server) {
        // Track mock interactions during development
        server.middlewares.use('/london-tdd-stats', (req, res) => {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            mockInteractions: global.londonTDDStats?.mockInteractions || 0,
            contractValidations: global.londonTDDStats?.contractValidations || 0,
            behaviorVerifications: global.londonTDDStats?.behaviorVerifications || 0
          }));
        });
      }
    }
  ]
});