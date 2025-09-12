import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    name: 'KGEN v1 BDD Tests',
    globals: true,
    environment: 'node',
    setupFiles: ['./features/support/env.ts'],
    testTimeout: 30000,
    hookTimeout: 10000,
    teardownTimeout: 10000,
    include: [
      'features/**/*.test.ts',
      'features/step_definitions/**/*.ts'
    ],
    exclude: [
      'node_modules/**',
      'dist/**',
      'build/**',
      'packages/**'
    ],
    reporters: ['verbose', 'json'],
    outputFile: {
      json: './test-results/cucumber-results.json'
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'features/**',
        'test-results/**',
        'coverage/**',
        '**/*.config.ts',
        '**/*.d.ts'
      ]
    }
  },
  resolve: {
    alias: {
      '@': './src',
      '@features': './features',
      '@tests': './tests',
      '@kgen/core': resolve(process.cwd(), 'packages/kgen-core/src'),
      '@kgen/cli': resolve(process.cwd(), 'packages/kgen-cli/src'),
      '@kgen/rules': resolve(process.cwd(), 'packages/kgen-rules/src')
    }
  },
  define: {
    'process.env.KGEN_TEST_MODE': '"bdd"',
    'process.env.KGEN_TEST_DATA_DIR': `"${resolve(process.cwd(), 'features/test-data')}"`
  }
});