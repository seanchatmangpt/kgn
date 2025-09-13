import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: [
      'tests/**/*.{test,spec}.{js,ts}',
      'tests/**/*.feature.js'
    ],
    exclude: [
      'node_modules/**',
      'dist/**',
      '**/*.d.ts'
    ],
    testTimeout: 10000,
    hookTimeout: 5000,
    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.{js,ts}'],
      exclude: [
        'src/**/*.d.ts',
        'src/**/*.test.{js,ts}',
        'src/**/*.spec.{js,ts}'
      ]
    }
  },
  resolve: {
    alias: {
      // Workspace package aliases
      '@kgen/core': resolve(process.cwd(), '../kgen-core/src'),
      '@kgen/cli': resolve(process.cwd(), '../kgen-cli/src'),
      '@kgen/rules': resolve(process.cwd(), '../kgen-rules/src'),
      '@kgen/templates': resolve(process.cwd(), '../kgen-templates/src'),
      '@kgen/workshop': resolve(process.cwd(), '../kgen-workshop/src'),
      // Test utilities
      '@test-utils': resolve(process.cwd(), '../../tests/support'),
      '@test-fixtures': resolve(process.cwd(), '../../tests/support/fixtures')
    }
  }
})