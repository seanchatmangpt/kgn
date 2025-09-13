import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

/**
 * Base Vitest configuration for KGEN monorepo
 * This configuration provides common settings that are extended by package-specific configs
 */
export const createBaseConfig = ({
  packageDir = process.cwd(),
  packageName = '',
  testIncludes = [],
  additionalAliases = {},
  setupFiles = [],
  additionalExcludes = []
} = {}) => {
  const rootDir = resolve(packageDir, '../..')
  
  return defineConfig({
    test: {
      globals: true,
      environment: 'node',
      setupFiles: [
        resolve(rootDir, 'tests/setup.js'),
        ...setupFiles
      ],
      coverage: {
        provider: 'v8',
        reporter: ['text', 'json', 'html'],
        reportsDirectory: resolve(rootDir, 'coverage', packageName || 'root'),
        exclude: [
          'node_modules/',
          'dist/',
          'build/',
          'coverage/',
          '**/*.d.ts',
          '**/*.config.{js,ts}',
          '**/tests/**',
          '**/examples/**',
          '**/features/**',
          '**/.changeset/**',
          '**/vendors/**',
          ...additionalExcludes
        ],
        // Aggregate coverage from all packages
        all: true,
        include: [
          'src/**/*.{js,ts}',
          'lib/**/*.{js,ts}'
        ]
      },
      // Default test file patterns
      include: [
        'src/**/*.{test,spec}.{js,ts}',
        'tests/**/*.{test,spec}.{js,ts}',
        '__tests__/**/*.{test,spec}.{js,ts}',
        ...testIncludes
      ],
      exclude: [
        'node_modules/',
        'dist/',
        'build/',
        'coverage/',
        'features/**', // Cucumber features handled separately
        '**/features/**/*.spec.{js,ts}', // Cucumber step definitions
        '**/vendors/**',
        ...additionalExcludes
      ],
      // Performance settings for monorepo
      poolOptions: {
        threads: {
          singleThread: false,
          isolate: true
        }
      },
      // Timeout settings
      testTimeout: 15000,
      hookTimeout: 10000
    },
    resolve: {
      alias: {
        // Core package aliases available to all tests
        '@kgen/core': resolve(rootDir, 'packages/kgen-core/src'),
        '@kgen/cli': resolve(rootDir, 'packages/kgen-cli/src'),
        '@kgen/rules': resolve(rootDir, 'packages/kgen-rules/src'),
        '@kgen/templates': resolve(rootDir, 'packages/kgen-templates/src'),
        // Test utilities
        '@test/utils': resolve(rootDir, 'tests/utils'),
        '@test/fixtures': resolve(rootDir, 'tests/fixtures'),
        // Additional package-specific aliases
        ...additionalAliases
      }
    },
    // Environment variables for all tests
    define: {
      'process.env.KGEN_TEST_MODE': '"unit"',
      'process.env.KGEN_ROOT_DIR': `"${rootDir}"`,
      'process.env.KGEN_PACKAGE_DIR': `"${packageDir}"`,
      'process.env.NODE_ENV': '"test"'
    }
  })
}

/**
 * Default configuration for root-level tests
 */
export default createBaseConfig({
  packageDir: process.cwd(),
  packageName: 'root',
  testIncludes: [
    'packages/**/*.{test,spec}.{js,ts}'
  ]
})
