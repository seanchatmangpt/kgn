/**
 * KGEN Unbuild Configuration
 * 80/20 Build Optimization with zero config philosophy
 */

import { defineBuildConfig } from 'unbuild';

export default defineBuildConfig({
  // Build all packages
  entries: [
    // CLI package
    {
      input: './packages/kgen-cli/src/index',
      outDir: './packages/kgen-cli/dist',
      builder: 'rollup'
    },
    // Core package
    {
      input: './packages/kgen-core/src/index',
      outDir: './packages/kgen-core/dist',
      builder: 'rollup'
    },
    // Templates package
    {
      input: './packages/kgen-templates/src/index',
      outDir: './packages/kgen-templates/dist',
      builder: 'rollup'
    },
    // Rules package
    {
      input: './packages/kgen-rules/src/index',
      outDir: './packages/kgen-rules/dist',
      builder: 'rollup'
    },
    // Test utils (bundleless for faster dev)
    {
      input: './packages/test-utils',
      outDir: './packages/test-utils/dist',
      builder: 'mkdist'
    }
  ],

  // Generate both CJS and ESM
  rollup: {
    emitCJS: true,
    inlineDependencies: false,
    esbuild: {
      target: 'node18',
      minify: false
    }
  },

  // Clean output directories
  clean: true,

  // Generate type declarations
  declaration: false, // We're using JavaScript

  // Externals - don't bundle these
  externals: [
    'n3',
    'rdflib',
    'jsonld',
    'nunjucks',
    'citty',
    'c12',
    'consola',
    'fs-extra',
    'vitest',
    '@amiceli/vitest-cucumber'
  ],

  // Fail on warnings in production
  failOnWarn: process.env.NODE_ENV === 'production',

  // Watch mode for development
  stub: process.env.NODE_ENV === 'development',

  // Hooks for custom build steps
  hooks: {
    'build:before': (ctx) => {
      console.log('🚀 Starting KGEN build with unbuild...');
    },
    'build:done': async (ctx) => {
      console.log('✅ Build complete! Running tests to verify...');
      // Automatically run tests after build
      if (process.env.SKIP_TESTS !== 'true') {
        const { execSync } = await import('child_process');
        try {
          execSync('npm test', { stdio: 'inherit' });
          console.log('✅ All tests passed!');
        } catch (error) {
          console.error('❌ Tests failed! Build is NOT complete until tests pass.');
          process.exit(1);
        }
      }
    }
  }
});