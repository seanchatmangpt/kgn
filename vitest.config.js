import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.js'],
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
    // Test file patterns
    include: [
      'packages/**/*.{test,spec}.{js,ts}',
      'tests/**/*.{test,spec}.{js,ts}'
    ],
    exclude: [
      'node_modules/',
      'dist/',
      'coverage/',
      'features/**', // Cucumber feature tests handled by separate config
      '**/features/**/*.spec.{js,ts}' // Cucumber step definitions
    ]
  },
  resolve: {
    alias: {
      '@kgen/core': resolve(__dirname, 'packages/kgen-core/src'),
      '@kgen/cli': resolve(__dirname, 'packages/kgen-cli/src'),
      '@kgen/rules': resolve(__dirname, 'packages/kgen-rules/src'),
      '@kgen/templates': resolve(__dirname, 'packages/kgen-templates/src')
    }
  }
})