import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/cucumber-setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'dist/',
        'coverage/',
        '**/*.d.ts',
        '**/*.config.{js,ts}',
        '**/tests/**',
        '**/examples/**'
      ]
    },
    // Include cucumber tests
    include: [
      'tests/**/*.spec.{js,ts}',
      'tests/**/*.feature.{js,ts}'
    ],
    exclude: [
      'node_modules/',
      'dist/',
      'coverage/',
      'packages/**'  // Exclude package-specific tests for cucumber runs
    ],
    // Timeout for cucumber scenarios
    testTimeout: 30000,
    hookTimeout: 10000,
    // Reporter configuration for detailed cucumber output  
    reporter: ['verbose', 'json'],
    outputFile: {
      json: './coverage/cucumber-results.json'
    }
  },
  resolve: {
    alias: {
      '@kgen/core': resolve(process.cwd(), 'packages/kgen-core/src'),
      '@kgen/cli': resolve(process.cwd(), 'packages/kgen-cli/src'),
      '@kgen/rules': resolve(process.cwd(), 'packages/kgen-rules/src'),
      '@kgen/templates': resolve(process.cwd(), 'packages/kgen-templates/src')
    }
  },
  define: {
    // Define environment variables for cucumber tests
    'process.env.KGEN_TEST_MODE': '"cucumber"',
    'process.env.KGEN_TEST_DATA_DIR': `"${resolve(process.cwd(), 'tests/test-data')}"`
  }
})