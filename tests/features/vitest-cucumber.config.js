/**
 * KGEN Vitest-Cucumber Configuration
 * Configures BDD testing with comprehensive feature coverage
 */

import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    // Global test configuration
    globals: true,
    environment: 'node',
    
    // Test file patterns for vitest-cucumber
    include: [
      'tests/features/**/*.spec.{js,ts}',
      'tests/features/**/*.test.{js,ts}'
    ],
    
    // Exclude patterns
    exclude: [
      'node_modules/**',
      'dist/**',
      '.git/**',
      'packages/**/node_modules/**'
    ],
    
    // Test timeout configuration
    testTimeout: 30000, // 30 seconds for complex workflows
    hookTimeout: 10000, // 10 seconds for setup/teardown
    
    // Coverage configuration
    coverage: {
      reporter: ['text', 'json', 'html'],
      reportsDirectory: './coverage/features',
      include: ['packages/*/src/**/*.js', 'packages/*/src/**/*.ts'],
      exclude: [
        'packages/*/tests/**',
        'packages/*/node_modules/**',
        'packages/**/dist/**'
      ],
      thresholds: {
        global: {
          branches: 75,
          functions: 80,
          lines: 80,
          statements: 80
        }
      }
    },
    
    // Parallel execution
    pool: 'threads',
    poolOptions: {
      threads: {
        maxThreads: 4,
        minThreads: 1
      }
    },
    
    // Test reporter configuration
    reporter: [
      'verbose',
      ['json', { outputFile: './test-results/feature-results.json' }],
      ['junit', { outputFile: './test-results/feature-junit.xml' }]
    ],
    
    // Setup files
    setupFiles: [
      './tests/setup.ts',
      './tests/features/setup-cucumber.ts'
    ]
  },
  
  // Resolve configuration
  resolve: {
    alias: {
      '@kgen/cli': path.resolve(__dirname, '../packages/kgen-cli/src'),
      '@kgen/core': path.resolve(__dirname, '../packages/kgen-core/src'),
      '@kgen/rules': path.resolve(__dirname, '../packages/kgen-rules/src'),
      '@kgen/templates': path.resolve(__dirname, '../packages/kgen-templates/src'),
      '@test-utils': path.resolve(__dirname, './utils'),
      '@fixtures': path.resolve(__dirname, './fixtures')
    }
  },
  
  // Define environment variables for tests
  define: {
    'process.env.KGEN_TEST_MODE': JSON.stringify('true'),
    'process.env.KGEN_LOG_LEVEL': JSON.stringify('debug'),
    'process.env.KGEN_CACHE_DISABLED': JSON.stringify('true')
  }
})