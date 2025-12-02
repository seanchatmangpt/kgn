export default {
  "name": "KGEN Optimized Test Suite",
  "globals": true,
  "environment": "node",
  "testTimeout": 15000,
  "hookTimeout": 5000,
  "teardownTimeout": 5000,
  "pool": "threads",
  "poolOptions": {
    "threads": {
      "singleThread": false,
      "isolate": true,
      "useAtomics": true,
      "minThreads": 2,
      "maxThreads": 16
    }
  },
  "include": [
    "packages/**/*.{test,spec}.js",
    "tests/**/*.{test,spec}.js",
    "!tests/performance/**",
    "!tests/integration/**",
    "!**/node_modules/**"
  ],
  "exclude": [
    "node_modules/**",
    "dist/**",
    "build/**",
    "vendors/**",
    "coverage/**",
    "**/*.d.ts",
    "**/*.config.{js,ts}",
    "**/fixtures/**",
    "**/.lh/**",
    "**/archive/**/*.{test,spec}.js",
    "**/large-dataset/**/*.{test,spec}.js",
    "**/stress-test/**/*.{test,spec}.js"
  ],
  "reporters": [
    "basic"
  ],
  "fileParallelism": true,
  "maxConcurrency": 16,
  "bail": false,
  "setupFiles": [
    "./tests/optimized-setup.js"
  ],
  "coverage": {
    "enabled": false,
    "provider": "v8",
    "reporter": [
      "text-summary"
    ],
    "skipFull": true
  }
};