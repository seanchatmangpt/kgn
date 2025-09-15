/**
 * Vitest configuration for e2e tests
 */

import { defineConfig } from 'vitest/config';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    testTimeout: 60000, // 60 seconds for e2e tests
    hookTimeout: 30000, // 30 seconds for setup/teardown
    teardownTimeout: 30000,
    globals: true,
    environment: 'node',
    setupFiles: ['./test-setup.js'],
    include: ['**/*.feature'],
    exclude: ['node_modules/**', 'dist/**'],
    coverage: {
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/**',
        'tests/**',
        '**/*.test.js',
        '**/*.spec.js'
      ]
    }
  },
  resolve: {
    alias: {
      '@kgen/test-utils': join(__dirname, '../../packages/test-utils/src/index.js'),
      '@kgen/core': join(__dirname, '../../packages/kgen-core/src/index.js'),
      '@kgen/cli': join(__dirname, '../../packages/kgen-cli/src/index.js')
    }
  },
  define: {
    // Environment variables for tests
    'process.env.KGEN_TEST_MODE': '"true"',
    'process.env.KGEN_CLI_PATH': `"${join(__dirname, '../../packages/kgen-cli/bin/kgen')}"`
  }
});