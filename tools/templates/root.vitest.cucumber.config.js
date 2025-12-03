import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/cucumber-setup.js'],
    include: [
      'tests/**/*.feature.js',
      'tests/**/*.spec.js',
      'packages/**/tests/**/*.feature.js'
    ],
    exclude: [
      'node_modules/**',
      'dist/**',
      '**/*.d.ts'
    ],
    testTimeout: 30000,
    hookTimeout: 10000,
    // Integration test specific settings
    reporters: ['verbose', 'json'],
    outputFile: {
      json: './coverage/integration-results.json'
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      reportsDirectory: './coverage/integration',
      include: [
        'packages/**/src/**/*.{js,ts}',
        'tests/**/*.{js,ts}'
      ],
      exclude: [
        'packages/**/tests/**',
        'tests/support/**',
        '**/*.d.ts'
      ]
    }
  },
  resolve: {
    alias: {
      // Package aliases for integration testing
      '@kgn/core': resolve(process.cwd(), 'packages/kgen-core/src'),
      '@kgn/cli': resolve(process.cwd(), 'packages/kgen-cli/src'),
      '@kgn/rules': resolve(process.cwd(), 'packages/kgen-rules/src'),
      '@kgn/templates': resolve(process.cwd(), 'packages/kgen-templates/src'),
      '@kgn/workshop': resolve(process.cwd(), 'packages/kgen-workshop/src'),
      // Test utilities
      '@test-utils': resolve(process.cwd(), 'tests/support'),
      '@test-fixtures': resolve(process.cwd(), 'tests/support/fixtures'),
      '@test-worlds': resolve(process.cwd(), 'tests/worlds')
    }
  }
})