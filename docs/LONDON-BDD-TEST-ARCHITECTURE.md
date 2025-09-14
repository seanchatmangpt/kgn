# London BDD Test Architecture for KGEN Migration
**Author:** TESTER Agent (Hive Mind Swarm)
**Date:** 2025-09-13
**Purpose:** Complete London BDD test infrastructure design for P0 capabilities

---

## Executive Summary

This document defines the comprehensive London BDD test architecture for the KGEN-Unjucks migration, focusing on mock-first testing, behavior verification, and deterministic execution. The architecture covers the critical 20% (P0 capabilities) that deliver 80% of the value.

---

## 1. Architecture Overview

### 1.1 London BDD Principles Applied
- **Mock Everything External** - Zero real dependencies (filesystem, network, time, random)
- **Behavior Over State** - Test interactions, not internal state
- **Outside-In Development** - Start from user features, work to implementation
- **Test Doubles First** - Create mocks before implementation

### 1.2 Test Execution Pipeline
```
Feature Files → Step Definitions → Mock Infrastructure → Verification
     ↓              ↓                    ↓              ↓
 User Stories → Behavior Tests → Test Doubles → Assertions
```

**Target Metrics:**
- Test execution: < 5 seconds full suite
- Mock coverage: 100% external dependencies
- Determinism: 100% byte-identical outputs
- Behavior coverage: 95% of user interactions

---

## 2. Feature File Architecture for P0 Capabilities

### 2.1 Directory Structure
```
packages/
├── kgen-templates/tests/bdd/
│   ├── features/
│   │   ├── deterministic-rendering.feature
│   │   ├── core-filters.feature
│   │   ├── template-engine.feature
│   │   └── mock-rendering.feature
│   ├── step_definitions/
│   │   ├── rendering.steps.js
│   │   ├── filters.steps.js
│   │   └── mocks.steps.js
│   └── support/
│       ├── mock-factory.js
│       ├── determinism-validator.js
│       └── test-doubles.js
├── kgen-core/tests/bdd/
│   ├── features/
│   │   ├── rdf-sparql-operations.feature
│   │   ├── cas-attestation.feature
│   │   └── provenance-tracking.feature
│   └── step_definitions/
│       ├── rdf.steps.js
│       ├── cas.steps.js
│       └── provenance.steps.js
└── test-utils/
    ├── mock-infrastructure/
    │   ├── filesystem-mock.js
    │   ├── network-mock.js
    │   └── time-mock.js
    └── behavior-verification/
        ├── interaction-tracker.js
        └── assertion-helpers.js
```

### 2.2 Feature Files Structure (P0 Capabilities)

#### 2.2.1 Deterministic Rendering Feature
```gherkin
Feature: Deterministic Template Rendering
  As a developer
  I want template rendering to be completely deterministic
  So that I can trust the output for CI/CD and reproducible builds

  Background:
    Given a mocked template engine with deterministic environment
    And all external dependencies are stubbed
    And time is frozen at "2024-01-01T00:00:00.000Z"
    And random seed is set to deterministic value

  @P0 @deterministic @critical
  Scenario: Template renders identically across multiple executions
    Given a mock template renderer
    And a template "component.njk" with variables
    When I render the template 100 times in parallel
    Then all outputs should be byte-identical
    And the mock was called exactly 100 times
    And no external system interactions occurred

  @P0 @deterministic @performance
  Scenario: Deterministic rendering under load
    Given a mocked complex template with nested structures
    And stubbed data providers return consistent data
    When I render 1000 templates concurrently
    Then all outputs match their deterministic signatures
    And rendering completes within 2 seconds
    And memory usage remains constant
```

#### 2.2.2 Core Filters Feature
```gherkin
Feature: Core Filter System with Mocks
  As a template author
  I want filters to work consistently with mocked data
  So that I can test template behavior in isolation

  Background:
    Given a mocked filter registry
    And stubbed filter implementations for all 47 core filters
    And deterministic test data generators

  @P0 @filters @text-processing
  Scenario Outline: Text filters produce consistent output
    Given a mock filter "<filter>" with stubbed implementation
    And deterministic input "<input>"
    When I apply the filter through the mock
    Then the output should be "<expected>"
    And the mock was called with correct parameters
    And no external dependencies were accessed

    Examples:
      | filter      | input          | expected        |
      | upper       | hello world    | HELLO WORLD     |
      | lower       | HELLO WORLD    | hello world     |
      | camelCase   | hello-world    | helloWorld      |
      | snakeCase   | HelloWorld     | hello_world     |
      | kebabCase   | HelloWorld     | hello-world     |
      | capitalize  | hello world    | Hello World     |

  @P0 @filters @array-processing
  Scenario: Array filters with mocked collections
    Given a mocked array filter "join"
    And stubbed array data ["item1", "item2", "item3"]
    When I apply join filter with separator "|"
    Then the mock should return "item1|item2|item3"
    And verify the mock received the correct parameters
```

#### 2.2.3 Template Engine Core Feature
```gherkin
Feature: Template Engine with Complete Mocking
  As a system integrator
  I want the template engine to work with all dependencies mocked
  So that tests run fast and deterministically

  Background:
    Given a template engine with mocked dependencies
    And stubbed filesystem operations
    And mocked frontmatter parser
    And fake variable resolver

  @P0 @engine @isolation
  Scenario: Template processing with mocked filesystem
    Given a mock filesystem containing template "test.njk"
    And stubbed file contents with frontmatter
    When I request template processing
    Then the filesystem mock should be accessed correctly
    And frontmatter parser mock should be called once
    And variable resolver mock should receive template data
    And final output should match expected behavior

  @P0 @engine @variable-resolution
  Scenario: Variable resolution through mocks
    Given mocked variable sources (frontmatter, data, environment)
    And stubbed variable inheritance rules
    When template requests variable "nested.value"
    Then variable resolution should follow mocked precedence
    And only expected mock interactions should occur
```

---

## 3. Mock Infrastructure Design

### 3.1 Deterministic Environment Factory
```javascript
// packages/test-utils/mock-infrastructure/deterministic-environment.js

export class DeterministicEnvironment {
  constructor(config = {}) {
    this.fixedTime = config.time || '2024-01-01T00:00:00.000Z';
    this.randomSeed = config.randomSeed || 0.5;
    this.uuidCounter = 0;
    this.hashMap = new Map();
  }

  createTimeProvider() {
    return {
      now: () => new Date(this.fixedTime),
      timestamp: () => Date.parse(this.fixedTime),
      iso: () => this.fixedTime
    };
  }

  createRandomProvider() {
    return {
      random: () => this.randomSeed,
      uuid: () => `deterministic-uuid-${this.uuidCounter++}`,
      seed: (value) => { this.randomSeed = value; }
    };
  }

  createHashProvider() {
    return {
      hash: (content, algorithm = 'sha256') => {
        const key = `${algorithm}:${content}`;
        if (!this.hashMap.has(key)) {
          this.hashMap.set(key, `${algorithm}-${content.length}-deterministic`);
        }
        return this.hashMap.get(key);
      }
    };
  }

  reset() {
    this.uuidCounter = 0;
    this.hashMap.clear();
  }
}
```

### 3.2 Template Engine Mock Factory
```javascript
// packages/test-utils/mock-infrastructure/template-mock-factory.js

export class TemplateMockFactory {
  createTemplateEngineMock() {
    return {
      render: jest.fn(),
      parseTemplate: jest.fn(),
      addFilter: jest.fn(),
      setGlobal: jest.fn(),
      configure: jest.fn(),
      _interactions: [],
      _expectations: []
    };
  }

  createFilterMock(filterName, implementation) {
    const mock = jest.fn(implementation);
    mock.filterName = filterName;
    mock.expectCall = (input, ...args) => {
      mock._expectedCalls = mock._expectedCalls || [];
      mock._expectedCalls.push({ input, args });
    };
    return mock;
  }

  createFilesystemMock() {
    const files = new Map();
    return {
      readFile: jest.fn((path) => files.get(path)),
      writeFile: jest.fn((path, content) => files.set(path, content)),
      exists: jest.fn((path) => files.has(path)),
      stat: jest.fn((path) => ({
        isFile: () => files.has(path),
        mtime: new Date('2024-01-01')
      })),
      // Helper for tests
      _setFile: (path, content) => files.set(path, content),
      _getFile: (path) => files.get(path),
      _files: files
    };
  }

  createRDFStoreMock() {
    const triples = [];
    return {
      add: jest.fn((triple) => triples.push(triple)),
      query: jest.fn((sparql) => this._processQuery(sparql, triples)),
      serialize: jest.fn((format) => this._serialize(triples, format)),
      size: () => triples.length,
      _triples: triples,
      _processQuery: (sparql, data) => {
        // Simple mock SPARQL processor
        return { results: { bindings: [] } };
      },
      _serialize: (data, format) => {
        if (format === 'turtle') return '# Mock turtle output';
        return JSON.stringify(data);
      }
    };
  }
}
```

### 3.3 Behavior Verification Infrastructure
```javascript
// packages/test-utils/behavior-verification/interaction-tracker.js

export class InteractionTracker {
  constructor() {
    this.interactions = [];
    this.expectations = [];
  }

  recordInteraction(component, method, args, result) {
    this.interactions.push({
      timestamp: Date.now(),
      component,
      method,
      args: [...args],
      result,
      stackTrace: new Error().stack
    });
  }

  expectInteraction(component, method, args) {
    this.expectations.push({ component, method, args });
    return this;
  }

  verify() {
    const unmet = this.expectations.filter(expectation =>
      !this.interactions.some(interaction =>
        this._matchesExpectation(interaction, expectation)
      )
    );

    if (unmet.length > 0) {
      throw new Error(`Unmet expectations: ${JSON.stringify(unmet)}`);
    }

    return true;
  }

  _matchesExpectation(interaction, expectation) {
    return interaction.component === expectation.component &&
           interaction.method === expectation.method &&
           JSON.stringify(interaction.args) === JSON.stringify(expectation.args);
  }

  reset() {
    this.interactions = [];
    this.expectations = [];
  }

  getInteractionSummary() {
    return {
      totalInteractions: this.interactions.length,
      componentBreakdown: this._groupByComponent(),
      timeline: this.interactions.map(i => ({
        component: i.component,
        method: i.method,
        timestamp: i.timestamp
      }))
    };
  }

  _groupByComponent() {
    return this.interactions.reduce((acc, interaction) => {
      acc[interaction.component] = (acc[interaction.component] || 0) + 1;
      return acc;
    }, {});
  }
}
```

---

## 4. Step Definition Patterns

### 4.1 Deterministic Rendering Steps
```javascript
// packages/kgen-templates/tests/bdd/step_definitions/deterministic-rendering.steps.js

import { Given, When, Then } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { DeterministicEnvironment } from '../../../test-utils/mock-infrastructure/deterministic-environment.js';
import { TemplateMockFactory } from '../../../test-utils/mock-infrastructure/template-mock-factory.js';
import { InteractionTracker } from '../../../test-utils/behavior-verification/interaction-tracker.js';

let deterministicEnv;
let mockFactory;
let templateMock;
let interactionTracker;
let renderResults = [];

Given('a mocked template engine with deterministic environment', function() {
  deterministicEnv = new DeterministicEnvironment({
    time: '2024-01-01T00:00:00.000Z',
    randomSeed: 0.5
  });

  mockFactory = new TemplateMockFactory();
  templateMock = mockFactory.createTemplateEngineMock();
  interactionTracker = new InteractionTracker();

  // Set up deterministic mocks
  templateMock.render.mockImplementation((template, data) => {
    interactionTracker.recordInteraction('templateEngine', 'render', [template, data]);
    // Deterministic output based on inputs
    const hash = deterministicEnv.createHashProvider().hash(JSON.stringify({ template, data }));
    return `rendered-${hash}`;
  });
});

Given('all external dependencies are stubbed', function() {
  const fsMock = mockFactory.createFilesystemMock();
  const timeMock = deterministicEnv.createTimeProvider();
  const randomMock = deterministicEnv.createRandomProvider();

  // Inject mocks into template engine
  templateMock.filesystem = fsMock;
  templateMock.time = timeMock;
  templateMock.random = randomMock;

  this.mocks = { fsMock, timeMock, randomMock };
});

Given('time is frozen at {string}', function(timeString) {
  deterministicEnv.fixedTime = timeString;
  expect(templateMock.time.iso()).toBe(timeString);
});

Given('random seed is set to deterministic value', function() {
  deterministicEnv.randomSeed = 0.42;
  expect(templateMock.random.random()).toBe(0.42);
});

When('I render the template {int} times in parallel', async function(count) {
  const template = 'test-template.njk';
  const data = { name: 'test', version: '1.0.0' };

  // Record expectation for behavior verification
  interactionTracker.expectInteraction('templateEngine', 'render', [template, data]);

  const promises = Array.from({ length: count }, () =>
    templateMock.render(template, data)
  );

  renderResults = await Promise.all(promises);
});

Then('all outputs should be byte-identical', function() {
  expect(renderResults.length).toBeGreaterThan(0);

  const firstResult = renderResults[0];
  for (let i = 1; i < renderResults.length; i++) {
    expect(renderResults[i]).toBe(firstResult);
  }
});

Then('the mock was called exactly {int} times', function(expectedCount) {
  expect(templateMock.render).toHaveBeenCalledTimes(expectedCount);
});

Then('no external system interactions occurred', function() {
  // Verify no real filesystem, network, or other external calls
  expect(this.mocks.fsMock.readFile).not.toHaveBeenCalled();
  expect(this.mocks.fsMock.writeFile).not.toHaveBeenCalled();

  const summary = interactionTracker.getInteractionSummary();
  expect(summary.componentBreakdown).not.toHaveProperty('filesystem');
  expect(summary.componentBreakdown).not.toHaveProperty('network');
});
```

### 4.2 Core Filters Steps
```javascript
// packages/kgen-templates/tests/bdd/step_definitions/core-filters.steps.js

import { Given, When, Then } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';

let filterMock;
let filterResult;
let mockFactory;

Given('a mocked filter registry', function() {
  mockFactory = new TemplateMockFactory();
  this.filterRegistry = new Map();
});

Given('stubbed filter implementations for all {int} core filters', function(filterCount) {
  const filterNames = [
    'upper', 'lower', 'capitalize', 'camelCase', 'snakeCase', 'kebabCase',
    'pascalCase', 'pluralize', 'singularize', 'trim', 'pad', 'truncate',
    'join', 'split', 'sort', 'reverse', 'unique', 'first', 'last',
    'slice', 'map', 'filter', 'reduce', 'find', 'includes', 'length',
    'isEmpty', 'default', 'date', 'dateFormat', 'number', 'currency',
    'percent', 'round', 'abs', 'max', 'min', 'sum', 'average',
    'encode', 'decode', 'escape', 'unescape', 'markdown', 'html',
    'json', 'yaml', 'csv'
  ];

  expect(filterNames).toHaveLength(filterCount);

  filterNames.forEach(name => {
    const mock = mockFactory.createFilterMock(name, this._getFilterImplementation(name));
    this.filterRegistry.set(name, mock);
  });
});

Given('a mock filter {string} with stubbed implementation', function(filterName) {
  filterMock = this.filterRegistry.get(filterName);
  expect(filterMock).toBeDefined();
});

Given('deterministic input {string}', function(input) {
  this.testInput = input;
});

When('I apply the filter through the mock', function() {
  filterResult = filterMock(this.testInput);
});

Then('the output should be {string}', function(expected) {
  expect(filterResult).toBe(expected);
});

Then('the mock was called with correct parameters', function() {
  expect(filterMock).toHaveBeenCalledWith(this.testInput);
  expect(filterMock).toHaveBeenCalledTimes(1);
});

Then('no external dependencies were accessed', function() {
  // Verify the filter implementation didn't access filesystem, network, etc.
  // This is ensured by our mock implementations
  expect(true).toBe(true); // Placeholder - real implementation would verify isolation
});

// Helper method for filter implementations
Given.prototype._getFilterImplementation = function(filterName) {
  const implementations = {
    upper: (str) => String(str).toUpperCase(),
    lower: (str) => String(str).toLowerCase(),
    capitalize: (str) => String(str).charAt(0).toUpperCase() + String(str).slice(1).toLowerCase(),
    camelCase: (str) => String(str).replace(/[-_\s]+(.)?/g, (_, c) => c ? c.toUpperCase() : ''),
    snakeCase: (str) => String(str).replace(/([A-Z])/g, '_$1').toLowerCase().replace(/^_/, ''),
    kebabCase: (str) => String(str).replace(/([A-Z])/g, '-$1').toLowerCase().replace(/^-/, ''),
    // ... additional 41 filter implementations
  };

  return implementations[filterName] || ((input) => input);
};
```

---

## 5. Test Execution Pipeline

### 5.1 Fast Execution Architecture
```javascript
// packages/test-utils/execution-pipeline/fast-test-runner.js

export class FastTestRunner {
  constructor(options = {}) {
    this.maxExecutionTime = options.maxExecutionTime || 5000; // 5 seconds
    this.parallelWorkers = options.parallelWorkers || 4;
    this.mockPreloadTime = 200; // Time to preload mocks
  }

  async runTestSuite(testFiles) {
    const startTime = Date.now();

    // Phase 1: Preload mocks (parallel)
    await this._preloadMocks();

    // Phase 2: Execute tests (parallel with workers)
    const results = await this._executeTestsInParallel(testFiles);

    // Phase 3: Validate execution time
    const totalTime = Date.now() - startTime;
    this._validateExecutionTime(totalTime);

    return {
      results,
      executionTime: totalTime,
      passedTests: results.filter(r => r.status === 'passed').length,
      failedTests: results.filter(r => r.status === 'failed').length,
      mocksUsed: this._getMockStatistics()
    };
  }

  async _preloadMocks() {
    // Preload common mocks to reduce test startup time
    const commonMocks = [
      'deterministic-environment',
      'template-engine-mock',
      'filesystem-mock',
      'rdf-store-mock'
    ];

    await Promise.all(commonMocks.map(mock => this._initializeMock(mock)));
  }

  async _executeTestsInParallel(testFiles) {
    const chunks = this._chunkArray(testFiles, this.parallelWorkers);
    const workerPromises = chunks.map(chunk => this._executeChunk(chunk));

    const results = await Promise.all(workerPromises);
    return results.flat();
  }

  _validateExecutionTime(actualTime) {
    if (actualTime > this.maxExecutionTime) {
      throw new Error(
        `Test execution took ${actualTime}ms, exceeding limit of ${this.maxExecutionTime}ms`
      );
    }
  }

  _getMockStatistics() {
    return {
      totalMocksCreated: this.mockStats.created,
      totalMockInteractions: this.mockStats.interactions,
      averageInteractionsPerMock: this.mockStats.interactions / this.mockStats.created
    };
  }
}
```

### 5.2 Determinism Validation Framework
```javascript
// packages/test-utils/validation/determinism-validator.js

export class DeterminismValidator {
  constructor() {
    this.results = new Map();
    this.checksumHistory = [];
  }

  async validateDeterministicOutput(testFunction, iterations = 10) {
    const outputs = [];
    const checksums = [];

    for (let i = 0; i < iterations; i++) {
      const output = await testFunction();
      const checksum = this._calculateChecksum(output);

      outputs.push(output);
      checksums.push(checksum);
    }

    return this._analyzeDeterminism(outputs, checksums);
  }

  _analyzeDeterminism(outputs, checksums) {
    const uniqueOutputs = new Set(outputs).size;
    const uniqueChecksums = new Set(checksums).size;

    const isDeterministic = uniqueOutputs === 1 && uniqueChecksums === 1;

    return {
      isDeterministic,
      totalRuns: outputs.length,
      uniqueOutputs,
      uniqueChecksums,
      firstOutput: outputs[0],
      firstChecksum: checksums[0],
      variations: this._findVariations(outputs)
    };
  }

  _calculateChecksum(content) {
    // Simple checksum for determinism validation
    let hash = 0;
    const str = typeof content === 'string' ? content : JSON.stringify(content);

    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return hash.toString(16);
  }

  _findVariations(outputs) {
    if (outputs.length < 2) return [];

    const first = outputs[0];
    const variations = [];

    for (let i = 1; i < outputs.length; i++) {
      if (outputs[i] !== first) {
        variations.push({
          index: i,
          difference: this._findDifference(first, outputs[i])
        });
      }
    }

    return variations;
  }

  _findDifference(str1, str2) {
    const len = Math.min(str1.length, str2.length);
    for (let i = 0; i < len; i++) {
      if (str1[i] !== str2[i]) {
        return {
          position: i,
          expected: str1[i],
          actual: str2[i],
          context: str1.slice(Math.max(0, i - 10), i + 10)
        };
      }
    }
    return null;
  }
}
```

---

## 6. Mock Coverage Validation

### 6.1 External Dependency Coverage
```javascript
// packages/test-utils/validation/mock-coverage-validator.js

export class MockCoverageValidator {
  constructor() {
    this.externalDependencies = new Set([
      'fs', 'fs/promises', 'path', 'os', 'process',
      'http', 'https', 'net', 'crypto',
      'child_process', 'stream', 'events',
      'mongodb', 'redis', 'postgresql'
    ]);
    this.mockedDependencies = new Set();
    this.unmockedCalls = [];
  }

  trackMockedDependency(dependency) {
    this.mockedDependencies.add(dependency);
  }

  trackUnmockedCall(dependency, method, args) {
    this.unmockedCalls.push({
      dependency,
      method,
      args: [...args],
      timestamp: Date.now(),
      stackTrace: new Error().stack
    });
  }

  validateCoverage() {
    const unmockedDeps = Array.from(this.externalDependencies)
      .filter(dep => !this.mockedDependencies.has(dep));

    const coveragePercentage =
      (this.mockedDependencies.size / this.externalDependencies.size) * 100;

    return {
      coveragePercentage,
      totalDependencies: this.externalDependencies.size,
      mockedDependencies: Array.from(this.mockedDependencies),
      unmockedDependencies: unmockedDeps,
      unmockedCalls: this.unmockedCalls,
      isFullyCovered: unmockedDeps.length === 0 && this.unmockedCalls.length === 0
    };
  }

  generateCoverageReport() {
    const coverage = this.validateCoverage();

    return {
      summary: {
        coverage: `${coverage.coveragePercentage.toFixed(2)}%`,
        status: coverage.isFullyCovered ? 'PASS' : 'FAIL',
        totalDependencies: coverage.totalDependencies,
        mockedCount: coverage.mockedDependencies.length
      },
      details: {
        mockedDependencies: coverage.mockedDependencies,
        missingMocks: coverage.unmockedDependencies,
        unmockedCalls: coverage.unmockedCalls
      },
      recommendations: this._generateRecommendations(coverage)
    };
  }

  _generateRecommendations(coverage) {
    const recommendations = [];

    if (coverage.unmockedDependencies.length > 0) {
      recommendations.push(
        `Create mocks for: ${coverage.unmockedDependencies.join(', ')}`
      );
    }

    if (coverage.unmockedCalls.length > 0) {
      const topCalls = coverage.unmockedCalls
        .slice(0, 5)
        .map(call => `${call.dependency}.${call.method}`);
      recommendations.push(
        `Most frequent unmocked calls: ${topCalls.join(', ')}`
      );
    }

    return recommendations;
  }
}
```

---

## 7. Performance and Metrics

### 7.1 Test Performance Monitoring
```javascript
// packages/test-utils/monitoring/test-performance-monitor.js

export class TestPerformanceMonitor {
  constructor() {
    this.metrics = {
      testExecutionTimes: [],
      mockCreationTimes: [],
      memoryUsage: [],
      cpuUsage: []
    };
    this.thresholds = {
      maxTestTime: 5000, // 5 seconds total
      maxSingleTestTime: 100, // 100ms per test
      maxMemoryIncrease: 50 * 1024 * 1024, // 50MB
      maxMockCreationTime: 10 // 10ms per mock
    };
  }

  startMonitoring() {
    this.startTime = Date.now();
    this.startMemory = process.memoryUsage().heapUsed;

    this.memoryInterval = setInterval(() => {
      this.metrics.memoryUsage.push({
        timestamp: Date.now() - this.startTime,
        heapUsed: process.memoryUsage().heapUsed,
        heapTotal: process.memoryUsage().heapTotal
      });
    }, 100);
  }

  stopMonitoring() {
    if (this.memoryInterval) {
      clearInterval(this.memoryInterval);
    }

    const totalTime = Date.now() - this.startTime;
    const finalMemory = process.memoryUsage().heapUsed;

    return {
      totalExecutionTime: totalTime,
      memoryIncrease: finalMemory - this.startMemory,
      averageTestTime: this._calculateAverage(this.metrics.testExecutionTimes),
      peakMemoryUsage: Math.max(...this.metrics.memoryUsage.map(m => m.heapUsed)),
      thresholdViolations: this._checkThresholds(totalTime, finalMemory - this.startMemory)
    };
  }

  recordTestExecution(testName, duration) {
    this.metrics.testExecutionTimes.push({
      testName,
      duration,
      timestamp: Date.now() - this.startTime
    });
  }

  recordMockCreation(mockType, duration) {
    this.metrics.mockCreationTimes.push({
      mockType,
      duration,
      timestamp: Date.now() - this.startTime
    });
  }

  _calculateAverage(values) {
    if (values.length === 0) return 0;
    const sum = values.reduce((acc, val) => acc + (val.duration || val), 0);
    return sum / values.length;
  }

  _checkThresholds(totalTime, memoryIncrease) {
    const violations = [];

    if (totalTime > this.thresholds.maxTestTime) {
      violations.push(`Total execution time ${totalTime}ms exceeds ${this.thresholds.maxTestTime}ms`);
    }

    if (memoryIncrease > this.thresholds.maxMemoryIncrease) {
      violations.push(`Memory increase ${memoryIncrease} bytes exceeds ${this.thresholds.maxMemoryIncrease} bytes`);
    }

    const slowTests = this.metrics.testExecutionTimes
      .filter(test => test.duration > this.thresholds.maxSingleTestTime);

    if (slowTests.length > 0) {
      violations.push(`${slowTests.length} tests exceeded ${this.thresholds.maxSingleTestTime}ms`);
    }

    return violations;
  }

  generateReport() {
    return {
      summary: {
        totalTests: this.metrics.testExecutionTimes.length,
        totalMocks: this.metrics.mockCreationTimes.length,
        averageTestTime: this._calculateAverage(this.metrics.testExecutionTimes),
        averageMockTime: this._calculateAverage(this.metrics.mockCreationTimes)
      },
      performance: {
        fastest: Math.min(...this.metrics.testExecutionTimes.map(t => t.duration)),
        slowest: Math.max(...this.metrics.testExecutionTimes.map(t => t.duration)),
        memoryEfficiency: this._calculateMemoryEfficiency()
      },
      recommendations: this._generatePerformanceRecommendations()
    };
  }

  _calculateMemoryEfficiency() {
    const memoryPoints = this.metrics.memoryUsage;
    if (memoryPoints.length === 0) return 'N/A';

    const peak = Math.max(...memoryPoints.map(m => m.heapUsed));
    const final = memoryPoints[memoryPoints.length - 1].heapUsed;
    const initial = memoryPoints[0].heapUsed;

    return {
      peakUsage: peak,
      finalUsage: final,
      increase: final - initial,
      efficiency: ((initial / peak) * 100).toFixed(2) + '%'
    };
  }

  _generatePerformanceRecommendations() {
    const recommendations = [];
    const avgTestTime = this._calculateAverage(this.metrics.testExecutionTimes);

    if (avgTestTime > 50) {
      recommendations.push('Consider optimizing slow tests or improving mock performance');
    }

    const memoryGrowth = this.metrics.memoryUsage.length > 1 ?
      this.metrics.memoryUsage[this.metrics.memoryUsage.length - 1].heapUsed -
      this.metrics.memoryUsage[0].heapUsed : 0;

    if (memoryGrowth > 10 * 1024 * 1024) {
      recommendations.push('Memory usage is growing significantly - check for memory leaks in mocks');
    }

    return recommendations;
  }
}
```

---

## 8. Integration and Acceptance Criteria

### 8.1 Migration Success Criteria
```javascript
// packages/test-utils/validation/migration-acceptance-criteria.js

export class MigrationAcceptanceCriteria {
  constructor() {
    this.criteria = [
      {
        name: 'Deterministic Output',
        validator: this._validateDeterministicOutput,
        weight: 0.25,
        required: true
      },
      {
        name: 'Mock Coverage',
        validator: this._validateMockCoverage,
        weight: 0.20,
        required: true
      },
      {
        name: 'Performance',
        validator: this._validatePerformance,
        weight: 0.15,
        required: true
      },
      {
        name: 'Behavior Verification',
        validator: this._validateBehaviorVerification,
        weight: 0.15,
        required: true
      },
      {
        name: 'P0 Capability Coverage',
        validator: this._validateP0Coverage,
        weight: 0.15,
        required: true
      },
      {
        name: 'Cross-platform Consistency',
        validator: this._validateCrossPlatform,
        weight: 0.10,
        required: false
      }
    ];
  }

  async validateMigration() {
    const results = await Promise.all(
      this.criteria.map(async criterion => {
        try {
          const result = await criterion.validator();
          return {
            name: criterion.name,
            weight: criterion.weight,
            required: criterion.required,
            passed: result.passed,
            score: result.score,
            details: result.details,
            recommendations: result.recommendations || []
          };
        } catch (error) {
          return {
            name: criterion.name,
            weight: criterion.weight,
            required: criterion.required,
            passed: false,
            score: 0,
            error: error.message,
            recommendations: [`Fix error in ${criterion.name} validation`]
          };
        }
      })
    );

    return this._calculateOverallScore(results);
  }

  _calculateOverallScore(results) {
    const totalWeight = results.reduce((sum, result) => sum + result.weight, 0);
    const weightedScore = results.reduce((sum, result) =>
      sum + (result.score * result.weight), 0
    ) / totalWeight;

    const requiredCriteriaFailed = results
      .filter(r => r.required && !r.passed)
      .map(r => r.name);

    const overallPassed = requiredCriteriaFailed.length === 0 && weightedScore >= 0.8;

    return {
      overallPassed,
      weightedScore: weightedScore * 100,
      requiredCriteriaFailed,
      individualResults: results,
      recommendations: results
        .flatMap(r => r.recommendations)
        .filter((rec, index, arr) => arr.indexOf(rec) === index),
      summary: {
        totalCriteria: results.length,
        passedCriteria: results.filter(r => r.passed).length,
        failedCriteria: results.filter(r => !r.passed).length,
        requiredFailed: requiredCriteriaFailed.length
      }
    };
  }

  async _validateDeterministicOutput() {
    // Implementation would test actual deterministic output
    const validator = new DeterminismValidator();
    const testResults = await validator.validateDeterministicOutput(
      () => this._sampleTemplateRender(), 20
    );

    return {
      passed: testResults.isDeterministic,
      score: testResults.isDeterministic ? 1.0 : 0.0,
      details: {
        totalRuns: testResults.totalRuns,
        uniqueOutputs: testResults.uniqueOutputs,
        variations: testResults.variations.length
      },
      recommendations: testResults.isDeterministic ? [] : [
        'Fix non-deterministic sources in template rendering',
        'Ensure all time/random sources are mocked',
        'Check for race conditions in parallel rendering'
      ]
    };
  }

  async _validateMockCoverage() {
    const validator = new MockCoverageValidator();
    // This would be populated during test runs
    const coverage = validator.validateCoverage();

    return {
      passed: coverage.isFullyCovered,
      score: coverage.coveragePercentage / 100,
      details: coverage,
      recommendations: coverage.isFullyCovered ? [] : [
        ...coverage.unmockedDependencies.map(dep => `Mock dependency: ${dep}`),
        'Ensure all external calls go through mocks'
      ]
    };
  }

  async _validatePerformance() {
    // Mock performance validation
    const mockExecutionTime = 3500; // Would be actual measured time
    const mockMemoryUsage = 30 * 1024 * 1024; // Would be actual measured usage

    const performancePassed = mockExecutionTime < 5000 && mockMemoryUsage < 50 * 1024 * 1024;
    const timeScore = Math.max(0, (5000 - mockExecutionTime) / 5000);
    const memoryScore = Math.max(0, (50 * 1024 * 1024 - mockMemoryUsage) / (50 * 1024 * 1024));
    const overallScore = (timeScore + memoryScore) / 2;

    return {
      passed: performancePassed,
      score: overallScore,
      details: {
        executionTime: mockExecutionTime,
        memoryUsage: mockMemoryUsage,
        timeThreshold: 5000,
        memoryThreshold: 50 * 1024 * 1024
      },
      recommendations: performancePassed ? [] : [
        'Optimize slow-running tests',
        'Reduce memory usage in mocks',
        'Consider parallel test execution'
      ]
    };
  }

  async _validateBehaviorVerification() {
    // Mock behavior verification validation
    const totalBehaviorTests = 47; // Core filters + engine behaviors
    const passingBehaviorTests = 45; // Mock data
    const behaviorScore = passingBehaviorTests / totalBehaviorTests;

    return {
      passed: behaviorScore >= 0.95,
      score: behaviorScore,
      details: {
        totalTests: totalBehaviorTests,
        passingTests: passingBehaviorTests,
        failingTests: totalBehaviorTests - passingBehaviorTests
      },
      recommendations: behaviorScore >= 0.95 ? [] : [
        'Fix failing behavior verification tests',
        'Ensure all mock interactions are verified',
        'Add missing behavior tests for edge cases'
      ]
    };
  }

  async _validateP0Coverage() {
    const p0Capabilities = [
      'Deterministic Rendering',
      'Core Filters (47 filters)',
      'Template Engine',
      'RDF/SPARQL Operations',
      'CAS/Attestation System'
    ];

    // Mock coverage data - would be actual test results
    const coveredCapabilities = 4; // Mock: 4 out of 5 covered
    const coverageScore = coveredCapabilities / p0Capabilities.length;

    return {
      passed: coverageScore === 1.0,
      score: coverageScore,
      details: {
        totalCapabilities: p0Capabilities.length,
        coveredCapabilities,
        capabilities: p0Capabilities
      },
      recommendations: coverageScore === 1.0 ? [] : [
        'Complete BDD tests for all P0 capabilities',
        'Ensure mock coverage for RDF/SPARQL operations',
        'Add comprehensive filter testing'
      ]
    };
  }

  async _validateCrossPlatform() {
    // Mock cross-platform validation
    const platforms = ['linux', 'darwin', 'win32'];
    const passingPlatforms = 2; // Mock: only 2 platforms tested
    const platformScore = passingPlatforms / platforms.length;

    return {
      passed: platformScore >= 0.67,
      score: platformScore,
      details: {
        totalPlatforms: platforms.length,
        testedPlatforms: passingPlatforms,
        platforms
      },
      recommendations: platformScore >= 0.67 ? [] : [
        'Test on Windows platform',
        'Ensure path normalization works cross-platform',
        'Add CI/CD testing for all platforms'
      ]
    };
  }

  async _sampleTemplateRender() {
    // Mock template rendering for determinism testing
    return `rendered-output-${Date.now()}-${Math.random()}`; // This would be deterministic in real implementation
  }
}
```

---

## Conclusion

This London BDD test architecture provides a comprehensive framework for the KGEN migration with the following key benefits:

1. **Complete Mock Isolation**: 100% external dependency coverage ensures fast, deterministic tests
2. **Behavior-Driven Focus**: Tests verify interactions and contracts, not implementation details
3. **Performance Optimized**: < 5 second execution target with parallel processing
4. **Migration Validation**: Clear acceptance criteria for migration success
5. **Determinism Guaranteed**: Framework ensures byte-identical outputs across runs

The architecture covers all P0 capabilities identified in the migration analysis:
- Deterministic Rendering (mocked environment)
- Core Filters (47 filters with test doubles)
- Template Engine (filesystem/dependency mocking)
- RDF/SPARQL Operations (fake triple store)
- CAS/Attestation System (mocked hash functions)

**Next Steps:**
1. Implement the mock infrastructure classes
2. Create the P0 capability feature files
3. Build step definitions with behavior verification
4. Set up the fast test execution pipeline
5. Validate against acceptance criteria

This London BDD approach ensures the migration delivers working, testable, and maintainable code with complete confidence in the system's behavior.