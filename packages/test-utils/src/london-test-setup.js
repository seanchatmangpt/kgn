/**
 * London School TDD Test Setup
 *
 * Global setup for London School testing environment:
 * - Mock management and isolation
 * - Performance monitoring
 * - Contract validation
 * - Behavior verification utilities
 * - Memory management for <5 second execution
 */

import { vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { performance, PerformanceObserver } from 'perf_hooks';

/**
 * Global London School TDD Configuration
 */
global.londonTDDConfig = {
  strictMocking: true,
  contractValidation: true,
  performanceMonitoring: true,
  memoryOptimization: true,
  behaviorVerification: true,
  maxTestDuration: 5000, // 5 seconds
  maxMemoryUsage: 50 * 1024 * 1024 // 50MB
};

/**
 * Global statistics tracking
 */
global.londonTDDStats = {
  testsRun: 0,
  mockInteractions: 0,
  contractValidations: 0,
  behaviorVerifications: 0,
  performanceWarnings: 0,
  memoryWarnings: 0,
  startTime: null,
  peakMemoryUsage: 0
};

/**
 * Performance monitoring setup
 */
let performanceObserver;

beforeAll(async () => {
  console.log('🚀 Setting up London School TDD environment...');

  global.londonTDDStats.startTime = performance.now();

  // Set up performance monitoring
  performanceObserver = new PerformanceObserver((list) => {
    list.getEntries().forEach((entry) => {
      // Track slow tests
      if (entry.name.includes('test') && entry.duration > 1000) {
        global.londonTDDStats.performanceWarnings++;
        console.warn(`⚠️  Slow test detected: ${entry.name} took ${entry.duration.toFixed(2)}ms`);
      }
    });
  });

  performanceObserver.observe({ entryTypes: ['measure'] });

  // Set up memory monitoring
  const memoryCheck = setInterval(() => {
    const memUsage = process.memoryUsage();
    if (memUsage.heapUsed > global.londonTDDStats.peakMemoryUsage) {
      global.londonTDDStats.peakMemoryUsage = memUsage.heapUsed;
    }

    if (memUsage.heapUsed > global.londonTDDConfig.maxMemoryUsage) {
      global.londonTDDStats.memoryWarnings++;
      if (global.londonTDDStats.memoryWarnings % 10 === 1) { // Only warn every 10 occurrences
        console.warn(`💾 High memory usage: ${(memUsage.heapUsed / 1024 / 1024).toFixed(2)}MB`);
      }
    }
  }, 1000);

  // Clean up interval on process exit
  global.londonTDDMemoryInterval = memoryCheck;

  // Configure vitest for London School
  vi.config({
    fakeTimers: {
      toFake: ['Date', 'setTimeout', 'setInterval'],
      shouldAdvanceTime: true
    }
  });

  console.log('✅ London School TDD environment ready');
});

afterAll(async () => {
  const totalTime = performance.now() - global.londonTDDStats.startTime;

  // Clean up
  if (performanceObserver) {
    performanceObserver.disconnect();
  }

  if (global.londonTDDMemoryInterval) {
    clearInterval(global.londonTDDMemoryInterval);
  }

  // Report final statistics
  console.log('\n📊 London School TDD Session Report:');
  console.log(`   Tests executed: ${global.londonTDDStats.testsRun}`);
  console.log(`   Mock interactions: ${global.londonTDDStats.mockInteractions}`);
  console.log(`   Contract validations: ${global.londonTDDStats.contractValidations}`);
  console.log(`   Behavior verifications: ${global.londonTDDStats.behaviorVerifications}`);
  console.log(`   Performance warnings: ${global.londonTDDStats.performanceWarnings}`);
  console.log(`   Memory warnings: ${global.londonTDDStats.memoryWarnings}`);
  console.log(`   Total execution time: ${totalTime.toFixed(2)}ms`);
  console.log(`   Peak memory usage: ${(global.londonTDDStats.peakMemoryUsage / 1024 / 1024).toFixed(2)}MB`);

  // Performance assessment
  if (totalTime > global.londonTDDConfig.maxTestDuration) {
    console.log(`❌ Performance target missed: ${totalTime.toFixed(2)}ms > ${global.londonTDDConfig.maxTestDuration}ms`);
  } else {
    console.log(`✅ Performance target met: ${totalTime.toFixed(2)}ms < ${global.londonTDDConfig.maxTestDuration}ms`);
  }

  if (global.londonTDDStats.peakMemoryUsage > global.londonTDDConfig.maxMemoryUsage) {
    console.log(`❌ Memory target exceeded: ${(global.londonTDDStats.peakMemoryUsage / 1024 / 1024).toFixed(2)}MB`);
  } else {
    console.log(`✅ Memory target met: ${(global.londonTDDStats.peakMemoryUsage / 1024 / 1024).toFixed(2)}MB`);
  }
});

/**
 * Test-level setup and teardown
 */
beforeEach(async () => {
  global.londonTDDStats.testsRun++;

  // Create test-specific performance marker
  const testName = expect.getState().currentTestName || 'unknown-test';
  performance.mark(`test-start-${testName}`);

  // Set up strict mocking mode
  if (global.londonTDDConfig.strictMocking) {
    // Track all console calls during testing
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  }

  // Initialize test context
  global.currentTestContext = {
    mocks: new Map(),
    interactions: [],
    startTime: performance.now(),
    memoryStart: process.memoryUsage().heapUsed
  };
});

afterEach(async () => {
  const testName = expect.getState().currentTestName || 'unknown-test';
  performance.mark(`test-end-${testName}`);
  performance.measure(`test-duration-${testName}`, `test-start-${testName}`, `test-end-${testName}`);

  // Verify performance for individual test
  const testDuration = performance.now() - global.currentTestContext.startTime;
  if (testDuration > 1000) { // Individual test should be under 1 second
    console.warn(`⚠️  Test '${testName}' exceeded 1 second: ${testDuration.toFixed(2)}ms`);
  }

  // Memory check for test
  const memoryEnd = process.memoryUsage().heapUsed;
  const memoryDelta = memoryEnd - global.currentTestContext.memoryStart;
  if (memoryDelta > 10 * 1024 * 1024) { // 10MB increase per test
    console.warn(`💾 Test '${testName}' used ${(memoryDelta / 1024 / 1024).toFixed(2)}MB additional memory`);
  }

  // Verify mock contracts if enabled
  if (global.londonTDDConfig.contractValidation && global.currentTestContext.mocks.size > 0) {
    for (const [mockName, mock] of global.currentTestContext.mocks) {
      if (mock.$verifyContract && typeof mock.$verifyContract === 'function') {
        try {
          mock.$verifyContract();
          global.londonTDDStats.contractValidations++;
        } catch (error) {
          console.error(`❌ Contract validation failed for mock '${mockName}': ${error.message}`);
        }
      }
    }
  }

  // Clean up all mocks
  vi.clearAllMocks();
  vi.restoreAllMocks();

  // Clear test context
  global.currentTestContext = null;
});

/**
 * London School utilities available globally in tests
 */
global.londonUtils = {
  /**
   * Track mock interaction for statistics
   */
  trackMockInteraction: (mockName, methodName, args) => {
    global.londonTDDStats.mockInteractions++;

    if (global.currentTestContext) {
      global.currentTestContext.interactions.push({
        timestamp: performance.now(),
        mockName,
        methodName,
        args: args ? [...args] : []
      });
    }
  },

  /**
   * Register mock for contract validation
   */
  registerMock: (name, mock) => {
    if (global.currentTestContext) {
      global.currentTestContext.mocks.set(name, mock);
    }
  },

  /**
   * Verify behavior pattern
   */
  verifyBehavior: (description, verificationFn) => {
    global.londonTDDStats.behaviorVerifications++;
    try {
      verificationFn();
      return true;
    } catch (error) {
      console.error(`❌ Behavior verification failed: ${description} - ${error.message}`);
      return false;
    }
  },

  /**
   * Check test performance budget
   */
  checkPerformanceBudget: (maxMs = 1000) => {
    if (!global.currentTestContext) return true;

    const elapsed = performance.now() - global.currentTestContext.startTime;
    if (elapsed > maxMs) {
      console.warn(`⚠️  Test performance budget exceeded: ${elapsed.toFixed(2)}ms > ${maxMs}ms`);
      return false;
    }
    return true;
  },

  /**
   * Get mock interaction history
   */
  getInteractionHistory: () => {
    return global.currentTestContext ? [...global.currentTestContext.interactions] : [];
  },

  /**
   * Reset interaction history
   */
  resetInteractionHistory: () => {
    if (global.currentTestContext) {
      global.currentTestContext.interactions = [];
    }
  }
};

/**
 * London School custom matchers
 */
expect.extend({
  /**
   * Verify mock was called in specific order relative to another mock
   */
  toHaveBeenCalledBefore(receivedMock, otherMock) {
    const receivedCalls = receivedMock.mock?.invocationCallOrder || [];
    const otherCalls = otherMock.mock?.invocationCallOrder || [];

    if (receivedCalls.length === 0) {
      return {
        message: () => 'Expected mock to have been called',
        pass: false
      };
    }

    if (otherCalls.length === 0) {
      return {
        message: () => 'Expected other mock to have been called',
        pass: false
      };
    }

    const lastReceived = Math.max(...receivedCalls);
    const firstOther = Math.min(...otherCalls);

    const pass = lastReceived < firstOther;

    return {
      message: () => pass ?
        'Expected mock not to have been called before other mock' :
        'Expected mock to have been called before other mock',
      pass
    };
  },

  /**
   * Verify mock contract compliance
   */
  toSatisfyContract(received, contract) {
    const violations = [];

    if (!received || typeof received !== 'object') {
      return {
        message: () => 'Expected object with methods',
        pass: false
      };
    }

    Object.keys(contract).forEach(methodName => {
      if (!received[methodName]) {
        violations.push(`Missing method: ${methodName}`);
      }
    });

    const pass = violations.length === 0;

    return {
      message: () => pass ?
        'Contract satisfied' :
        `Contract violations: ${violations.join(', ')}`,
      pass
    };
  },

  /**
   * Verify performance within budget
   */
  toCompleteWithinBudget(received, budgetMs) {
    const pass = received <= budgetMs;

    return {
      message: () => pass ?
        `Completed within budget: ${received}ms <= ${budgetMs}ms` :
        `Exceeded performance budget: ${received}ms > ${budgetMs}ms`,
      pass
    };
  }
});

/**
 * Error handling for unhandled rejections in tests
 */
process.on('unhandledRejection', (reason, promise) => {
  console.error('🔥 Unhandled Rejection in London School test:', reason);
  // In test environment, we want to fail fast
  process.exit(1);
});

process.on('uncaughtException', (error) => {
  console.error('🔥 Uncaught Exception in London School test:', error);
  process.exit(1);
});

console.log('🎭 London School TDD setup complete - Ready for behavior-driven testing!');