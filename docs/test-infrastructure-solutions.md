# Test Infrastructure Solutions Guide
**Analyzed from unjucks project test infrastructure patterns**

## Overview

This guide documents proven working test infrastructure solutions from a complex JavaScript project using vitest, vitest-cucumber, and comprehensive CI/CD integration. All patterns are JavaScript-first and production-tested.

## Core Testing Stack

### Primary Testing Framework
- **vitest** - Fast native ESM testing framework
- **vitest-cucumber** - BDD testing with Gherkin features
- **@faker-js/faker** - Consistent test data generation
- **fs-extra** - Enhanced filesystem operations
- **dayjs** - Date/time manipulation for deterministic tests

### Test Infrastructure Architecture

```
tests/
├── setup/                          # Global test configuration
│   ├── global-setup.js             # Custom matchers & lifecycle hooks
│   ├── filter-test-setup.js        # BDD-specific test setup
│   ├── test-setup.js               # Standard test utilities
│   └── test-utils.js               # Reusable testing utilities
├── features/                       # BDD feature specs
│   └── **/*.feature.spec.js        # vitest-cucumber implementations
├── mocks/                          # Mock implementations
│   └── mcp-client.mock.js          # Comprehensive mock client
├── performance/                    # Performance testing suite
│   ├── performance-benchmark.mjs   # Comprehensive benchmarks
│   ├── memory-profiler.mjs        # Memory usage analysis
│   └── results/                   # Performance test results
└── fixtures/                       # Test data and templates
    └── **/*                       # Sample data, templates, configs
```

## Working Vitest Configurations

### 1. BDD/Cucumber Configuration (`vitest.cucumber.config.js`)

```javascript
import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    // BDD/Cucumber specific configuration
    include: [
      'tests/features/**/*.feature.spec.js',
      'tests/features/**/*.test.js'
    ],
    exclude: [
      'node_modules/**',
      'dist/**',
      'tests/unit/**',
      '**/*.unit.test.js'
    ],

    globals: true,
    environment: 'node',
    testTimeout: 30000, // 30 seconds for BDD scenarios
    hookTimeout: 10000,
    teardownTimeout: 5000,

    // Setup files for BDD
    setupFiles: [
      resolve(process.cwd(), 'tests/setup/filter-test-setup.js')
    ],

    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      reportsDirectory: 'coverage/bdd',
      include: ['src/**/*.js'],
      exclude: [
        'src/**/*.test.js',
        'src/**/*.spec.js',
        'tests/**'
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

    // Reporter configuration
    reporters: process.env.CI
      ? ['json', 'github-actions']
      : ['verbose', 'html'],

    outputFile: {
      json: 'reports/bdd-test-results.json',
      html: 'reports/bdd-test-report.html'
    }
  },

  // Path resolution
  resolve: {
    alias: {
      '@': resolve(process.cwd(), 'src'),
      '@tests': resolve(process.cwd(), 'tests'),
      '@fixtures': resolve(process.cwd(), 'tests/fixtures')
    }
  },

  // Test environment constants
  define: {
    __TEST_ENV__: true,
    __BDD_MODE__: true
  }
});
```

### 2. Performance Testing Configuration (`vitest.performance.config.js`)

```javascript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/performance/**/*.test.{js,ts}'],
    exclude: ['node_modules/**', 'dist/**'],
    environment: 'node',
    testTimeout: 600000, // 10 minutes for performance tests
    hookTimeout: 60000,
    teardownTimeout: 60000,
    globals: true,
    reporters: ['verbose'],

    // Use forks for process isolation in performance tests
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true
      }
    }
  }
});
```

### 3. CI/CD Optimized Configuration (`vitest.ci.config.js`)

```javascript
import { defineConfig } from "vitest/config";
import os from "node:os";

export default defineConfig({
  test: {
    // Enhanced CI reporting
    reporters: ['json', 'junit', 'github-actions', 'verbose'],
    outputFile: {
      json: 'reports/test-results.json',
      junit: 'reports/junit/test-results.xml'
    },

    // Coverage configuration for CI
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'lcov', 'clover', 'html'],
      include: ['src/**/*.js'],
      exclude: [
        'src/**/*.test.js',
        'src/**/*.bench.js',
        'tests/**/*.js',
        'node_modules/**'
      ],
      reportsDirectory: 'coverage',
      thresholds: {
        global: {
          branches: 75,
          functions: 80,
          lines: 80,
          statements: 80,
        }
      }
    },

    // Test discovery patterns
    include: [
      'tests/unit/**/*.test.js',
      'tests/integration/**/*.test.js',
      'tests/smoke/**/*.test.js'
    ],

    exclude: [
      'node_modules/**',
      'tests/performance/**',
      'tests/**/*.bak*',
      '*.md'
    ],

    // CI-optimized timeouts
    testTimeout: 30_000,
    hookTimeout: 10_000,
    teardownTimeout: 10_000,

    environment: 'node',
    globals: true,

    // Parallel execution optimized for CI
    pool: 'threads',
    poolOptions: {
      threads: {
        minThreads: 1,
        maxThreads: Math.min(4, Math.max(2, Math.floor(os.cpus().length * 0.5))),
        useAtomics: true,
        isolate: false
      }
    },

    // Test sequencing for CI reliability
    sequence: {
      concurrent: true,
      shuffle: false,
      hooks: 'parallel',
      setupFiles: 'parallel'
    },

    // Mock and cleanup configuration
    clearMocks: true,
    restoreMocks: true,
    unstubGlobals: true,

    // Retry and bail configuration
    retry: process.env.CI ? 2 : 0,
    bail: process.env.CI ? 10 : 0,

    // Memory monitoring
    logHeapUsage: true
  }
});
```

### 4. Cross-Platform Configuration (`vitest.cross-platform.config.js`)

```javascript
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    typecheck: { enabled: false },
    environment: "node",
    globals: true,

    include: [
      "tests/cross-platform-compatibility.test.js",
      "tests/node-version-compatibility.test.js",
      "tests/package-manager-compatibility.test.js"
    ],

    testTimeout: 30_000,
    hookTimeout: 10_000,

    reporters: ['verbose'],

    // Use forks instead of threads to support process.chdir
    pool: "forks",
    poolOptions: {
      forks: {
        minForks: 1,
        maxForks: 1,
      },
    },

    isolate: true,
    passWithNoTests: false,
  },
});
```

## BDD Testing with vitest-cucumber

### Feature Specification Implementation

```javascript
/**
 * Basic CLI Feature Spec - vitest-cucumber implementation
 */
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { createTestContext } from '../../support/test-context.js';

// Load the Gherkin feature file
const feature = await loadFeature('./features/smoke/basic-cli.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario('CLI version command works', ({ When, Then, And }) => {
    let testResult;

    When('I run "node dist/cli.mjs --version"', async () => {
      console.log('[TEST] Executing version command...');
      const context = createTestContext();
      const result = await context.helper.executeCommand('node dist/cli.mjs --version');
      testResult = result;
    });

    Then('the command should exit with code 0', () => {
      expect(testResult.exitCode).toBe(0);
    });

    And('the output should contain version information', () => {
      const output = testResult?.stdout || '';
      expect(output).toContain('version');
    });
  });
});
```

### BDD Test Setup Configuration

```javascript
/**
 * Setup for BDD testing with vitest-cucumber
 */
import { beforeEach, afterEach } from 'vitest';
import { faker } from '@faker-js/faker';
import dayjs from 'dayjs';
import fs from 'fs-extra';
import path from 'path';

// Global test configuration
globalThis.testConfig = {
  tempDir: path.join(process.cwd(), 'tests/.tmp'),
  fixturesDir: path.join(process.cwd(), 'tests/fixtures'),
  outputDir: path.join(process.cwd(), 'tests/output')
};

// Set faker seed for consistent testing
faker.seed(12345);

// Setup before each test
beforeEach(async () => {
  await fs.emptyDir(globalThis.testConfig.tempDir);
  await fs.ensureDir(globalThis.testConfig.outputDir);
});

// Cleanup after each test
afterEach(async () => {
  const preserveTestFiles = process.env.PRESERVE_TEST_FILES === 'true';
  if (!preserveTestFiles) {
    await fs.emptyDir(globalThis.testConfig.tempDir);
  }
});
```

## Advanced Mock System

### Comprehensive Mock Client Implementation

```javascript
/**
 * Comprehensive Mock Implementation
 * Provides realistic mock behavior for testing without external dependencies
 */
import { EventEmitter } from 'events';

export class MockMCPClient extends EventEmitter {
  constructor(options = {}) {
    super();

    this.options = {
      latency: options.latency || 100,
      errorRate: options.errorRate || 0,
      debug: options.debug || false,
      ...options
    };

    this.connected = false;
    this.requestHistory = [];
    this.responseHistory = [];

    // Mock server state with realistic data
    this.mockState = {
      generators: [
        {
          name: 'component',
          description: 'React component generator',
          templates: [
            { name: 'basic', description: 'Basic functional component' },
            { name: 'class', description: 'Class-based component' }
          ]
        }
      ],
      lastGeneratedFiles: [],
      injectHistory: []
    };
  }

  async connect() {
    if (this.connected) return { success: true };

    // Simulate connection delay
    await this.simulateLatency();

    // Simulate occasional connection failures
    if (this.shouldSimulateError()) {
      const error = new Error('Connection failed: Server not available');
      this.emit('error', error);
      throw error;
    }

    this.connected = true;
    this.emit('connected');

    return { success: true, message: 'Connected to mock server' };
  }

  async request(method, params = {}) {
    if (!this.connected) {
      throw new Error('Not connected to server');
    }

    const requestId = this.nextRequestId++;
    const request = { jsonrpc: '2.0', id: requestId, method, params };

    this.requestHistory.push({ ...request, timestamp: new Date() });

    // Simulate network latency
    await this.simulateLatency();

    // Simulate occasional errors
    if (this.shouldSimulateError()) {
      return this.createErrorResponse(requestId, 'Mock server error');
    }

    // Handle different request types
    let response;
    switch (method) {
      case 'tools/list':
        response = this.createSuccessResponse(requestId, {
          tools: this.mockState.generators.map(g => ({
            name: g.name,
            description: g.description
          }))
        });
        break;

      case 'tools/call':
        const toolResult = await this.callTool(params.name, params.arguments || {});
        response = this.createSuccessResponse(requestId, toolResult);
        break;

      default:
        response = this.createErrorResponse(requestId, `Method ${method} not found`);
    }

    this.responseHistory.push({ ...response, timestamp: new Date() });
    return response;
  }

  async simulateLatency(customLatency) {
    const delay = customLatency || this.options.latency;
    if (delay > 0) {
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  shouldSimulateError() {
    return Math.random() < this.options.errorRate;
  }
}

// Factory for different mock client types
export const MockClientFactory = {
  reliable: () => new MockMCPClient({ latency: 10, errorRate: 0 }),
  realistic: () => new MockMCPClient({ latency: 150, errorRate: 0.05 }),
  unreliable: () => new MockMCPClient({ latency: 500, errorRate: 0.3 }),
  slow: () => new MockMCPClient({ latency: 1000, errorRate: 0 })
};
```

## Performance Testing Infrastructure

### Comprehensive Performance Benchmarking

```javascript
#!/usr/bin/env node

/**
 * Performance Benchmarking Suite
 * Measures actual performance characteristics vs architectural assumptions
 */
import { performance } from 'perf_hooks';
import { execSync, spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

class PerformanceBenchmark {
  constructor(options = {}) {
    this.verbose = options.verbose || false;
    this.iterations = options.iterations || 10;
    this.warmupIterations = options.warmupIterations || 3;
    this.results = new Map();

    this.testSizes = [
      { name: 'tiny', triples: 10, fileSize: '~1KB' },
      { name: 'small', triples: 100, fileSize: '~10KB' },
      { name: 'medium', triples: 1000, fileSize: '~100KB' },
      { name: 'large', triples: 10000, fileSize: '~1MB' }
    ];
  }

  async initialize() {
    await this.collectSystemInfo();
    await this.setupTestData();

    console.log('🚀 Performance Benchmark Suite');
    console.log('=====================================');
    console.log(`System: ${this.systemInfo.platform} ${this.systemInfo.arch}`);
    console.log(`CPU: ${this.systemInfo.cpus} cores`);
    console.log(`Memory: ${this.systemInfo.totalMemory}GB`);
    console.log(`Iterations: ${this.iterations}`);
    console.log('=====================================\n');
  }

  async runBenchmark(name, operation) {
    console.log(`📊 Running ${name} benchmark...`);

    const results = [];

    // Warmup runs
    for (let i = 0; i < this.warmupIterations; i++) {
      await operation();
    }

    // Actual benchmark runs
    for (let i = 0; i < this.iterations; i++) {
      const startMemory = process.memoryUsage();
      const startTime = performance.now();

      await operation();

      const endTime = performance.now();
      const endMemory = process.memoryUsage();

      results.push({
        duration: endTime - startTime,
        memoryDelta: {
          heapUsed: endMemory.heapUsed - startMemory.heapUsed,
          heapTotal: endMemory.heapTotal - startMemory.heapTotal
        }
      });
    }

    // Calculate statistics
    const durations = results.map(r => r.duration);
    const memoryDeltas = results.map(r => r.memoryDelta.heapUsed);

    const stats = {
      name,
      iterations: this.iterations,
      duration: {
        mean: durations.reduce((a, b) => a + b) / durations.length,
        min: Math.min(...durations),
        max: Math.max(...durations),
        p95: this.percentile(durations, 95),
        p99: this.percentile(durations, 99)
      },
      memory: {
        mean: memoryDeltas.reduce((a, b) => a + b) / memoryDeltas.length,
        max: Math.max(...memoryDeltas)
      }
    };

    this.results.set(name, stats);

    console.log(`  ✅ ${name}: ${stats.duration.mean.toFixed(2)}ms avg, ${(stats.memory.mean / 1024 / 1024).toFixed(2)}MB`);

    return stats;
  }

  percentile(arr, p) {
    const sorted = [...arr].sort((a, b) => a - b);
    const index = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[index];
  }
}
```

## Global Test Setup and Utilities

### Comprehensive Global Setup

```javascript
/**
 * Global Test Setup with Custom Matchers and Utilities
 */
import { beforeEach, afterEach, beforeAll, afterAll } from 'vitest';
import { expect } from 'vitest';
import fs from 'fs-extra';
import path from 'path';
import os from 'os';

// Global test state
global.testState = {
  tempDirs: new Set(),
  originalCwd: process.cwd(),
  startTime: Date.now()
};

// Custom matchers for comprehensive testing
expect.extend({
  // CLI result matchers
  toBeSuccessfulCLI(received) {
    const pass = received.exitCode === 0 && received.success === true;
    return {
      message: () =>
        pass
          ? `Expected CLI to fail but it succeeded`
          : `Expected CLI to succeed but got exit code ${received.exitCode}\nStderr: ${received.stderr}`,
      pass
    };
  },

  toHaveExitCode(received, expected) {
    const pass = received.exitCode === expected;
    return {
      message: () => `Expected exit code ${expected} but got ${received.exitCode}`,
      pass
    };
  },

  toContainOutput(received, expected) {
    const output = received.stdout + received.stderr;
    const pass = output.includes(expected);
    return {
      message: () => `Expected output to contain "${expected}" but got:\n${output}`,
      pass
    };
  },

  // Performance matchers
  toCompleteWithin(received, maxMs) {
    const pass = received.duration <= maxMs;
    return {
      message: () => `Expected operation to complete within ${maxMs}ms but took ${received.duration}ms`,
      pass
    };
  },

  toUseMemoryLessThan(received, maxMB) {
    const usageMB = received.heapUsed / (1024 * 1024);
    const pass = usageMB <= maxMB;
    return {
      message: () => `Expected memory usage less than ${maxMB}MB but used ${usageMB.toFixed(2)}MB`,
      pass
    };
  },

  // File system matchers
  toBeDirectory(received) {
    try {
      const stats = fs.statSync(received);
      const pass = stats.isDirectory();
      return {
        message: () => `Expected ${received} to be a directory`,
        pass
      };
    } catch {
      return {
        message: () => `Expected ${received} to exist and be a directory`,
        pass: false
      };
    }
  }
});

// Global test hooks
beforeAll(async () => {
  console.log('🚀 Starting comprehensive test suite...');

  // Ensure test directories exist
  await fs.ensureDir(path.join(process.cwd(), 'tests/temp'));
  await fs.ensureDir(path.join(process.cwd(), 'coverage'));

  // Set test environment
  process.env.NODE_ENV = 'test';
  process.env.COVERAGE_MODE = 'true';
});

afterAll(async () => {
  const duration = Date.now() - global.testState.startTime;
  console.log(`✅ Test suite completed in ${duration}ms`);

  // Cleanup all temp directories
  for (const tempDir of global.testState.tempDirs) {
    try {
      await fs.remove(tempDir);
    } catch (error) {
      console.warn(`⚠️  Failed to cleanup ${tempDir}:`, error.message);
    }
  }

  // Restore original working directory
  process.chdir(global.testState.originalCwd);
});

// Global utility functions
global.createTempDir = async function(prefix = 'test-') {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  global.testState.tempDirs.add(tempDir);
  return tempDir;
};

global.withTempDir = async function(callback, prefix = 'test-') {
  const tempDir = await global.createTempDir(prefix);
  const originalCwd = process.cwd();

  try {
    process.chdir(tempDir);
    return await callback(tempDir);
  } finally {
    process.chdir(originalCwd);
    await fs.remove(tempDir);
    global.testState.tempDirs.delete(tempDir);
  }
};

// Performance monitoring
global.measurePerformance = async function(operation, name = 'operation') {
  const start = process.hrtime.bigint();
  const memoryBefore = process.memoryUsage();

  const result = await operation();

  const end = process.hrtime.bigint();
  const memoryAfter = process.memoryUsage();

  const duration = Number(end - start) / 1_000_000; // Convert to milliseconds

  return {
    result,
    performance: {
      name,
      duration,
      memoryDelta: {
        heapUsed: memoryAfter.heapUsed - memoryBefore.heapUsed,
        heapTotal: memoryAfter.heapTotal - memoryBefore.heapTotal
      }
    }
  };
};
```

## CI/CD Integration Strategies

### GitHub Actions CI Pipeline

```yaml
name: CI Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

env:
  NODE_OPTIONS: '--max-old-space-size=4096'

jobs:
  test:
    name: Test (Node ${{ matrix.node-version }})
    runs-on: ubuntu-latest
    timeout-minutes: 15

    strategy:
      fail-fast: false
      matrix:
        node-version: [18, 20, 22]

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js ${{ matrix.node-version }}
        uses: actions/setup-node@v4
        with:
          node-version: ${{ matrix.node-version }}
          cache: 'npm'

      - name: Install dependencies
        run: npm ci --prefer-offline --no-audit

      - name: Run Vitest with multiple configurations
        run: |
          # Run unit tests
          npx vitest run --config vitest.config.js --coverage --reporter=json --outputFile=unit-results.json

          # Run BDD tests
          npx vitest run --config vitest.cucumber.config.js --reporter=json --outputFile=bdd-results.json

          # Run performance tests (if not CI)
          if [ "${{ github.event_name }}" != "pull_request" ]; then
            npx vitest run --config vitest.performance.config.js --reporter=json --outputFile=perf-results.json
          fi
        continue-on-error: true

      - name: Upload test artifacts
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: test-results-node-${{ matrix.node-version }}
          path: |
            *-results.json
            coverage/
          if-no-files-found: ignore
```

### Multi-Configuration Test Scripts

```json
{
  "scripts": {
    "test": "vitest run",
    "test:unit": "vitest run --config vitest.config.js",
    "test:bdd": "vitest run --config vitest.cucumber.config.js",
    "test:performance": "vitest run --config vitest.performance.config.js",
    "test:ci": "vitest run --config vitest.ci.config.js",
    "test:cross-platform": "vitest run --config vitest.cross-platform.config.js",
    "test:coverage": "vitest run --coverage",
    "test:watch": "vitest",
    "test:all": "npm run test:unit && npm run test:bdd && npm run test:performance"
  }
}
```

## Key Success Patterns

### 1. **Configuration Separation**
- Separate configs for different test types (unit, BDD, performance, CI)
- Environment-specific optimizations
- Clear separation of concerns

### 2. **Mock System Design**
- Comprehensive mock implementations with realistic behavior
- Configurable error rates and latency simulation
- Factory pattern for different mock scenarios

### 3. **Performance Testing Integration**
- Dedicated performance test configuration
- Memory profiling and benchmark reporting
- Baseline performance tracking

### 4. **BDD Implementation**
- vitest-cucumber for Gherkin feature support
- Feature spec files co-located with step definitions
- Consistent test data generation with faker

### 5. **CI/CD Optimization**
- Node version matrix testing
- Parallel test execution
- Artifact collection and reporting
- Conditional performance test execution

### 6. **Global Test Infrastructure**
- Custom matchers for domain-specific assertions
- Comprehensive setup/teardown lifecycle
- Utility functions for common test patterns
- Memory and performance monitoring

## Best Practices

1. **Use separate configurations** for different test types
2. **Implement comprehensive mocking** to avoid external dependencies
3. **Include performance testing** as part of the test suite
4. **Set up proper CI/CD integration** with multiple Node versions
5. **Use custom matchers** for domain-specific testing needs
6. **Implement proper cleanup** in test lifecycle hooks
7. **Monitor memory usage** and performance metrics
8. **Use deterministic test data** with seeded generators

This test infrastructure provides a solid foundation for comprehensive JavaScript testing with vitest, BDD support, performance monitoring, and robust CI/CD integration.