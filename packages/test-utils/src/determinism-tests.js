/**
 * Comprehensive Determinism Test Suite for KGEN Pipeline
 *
 * Tests for:
 * - Byte-identical outputs across runs
 * - No hidden state or side effects
 * - Proper commit hash propagation
 * - Reproducible builds
 */

import { createHash } from 'crypto'
import { performance } from 'perf_hooks'

export class DeterminismTestSuite {
  constructor(options = {}) {
    this.options = {
      iterations: 10,
      parallelRuns: 5,
      enableEnvironmentIsolation: true,
      enableTimingAnalysis: true,
      ...options
    }
  }

  /**
   * Run comprehensive determinism tests
   * @param {DeterministicPipeline} pipeline - Pipeline to test
   * @param {Array<object>} testCases - Test cases to run
   * @returns {Promise<DeterminismReport>}
   */
  async runDeterminismTests(pipeline, testCases) {
    const report = {
      testId: this.generateTestId(),
      timestamp: new Date().toISOString(),
      results: {},
      summary: {
        totalTests: 0,
        passed: 0,
        failed: 0,
        deterministic: true,
        reproducible: true
      },
      violations: []
    }

    console.log(`🔬 Running determinism tests ${report.testId}`)

    for (const [index, testCase] of testCases.entries()) {
      const testName = testCase.name || `test-case-${index}`
      console.log(`  📋 Testing: ${testName}`)

      try {
        const testResult = await this.runSingleDeterminismTest(pipeline, testCase)
        report.results[testName] = testResult

        report.summary.totalTests++
        if (testResult.passed) {
          report.summary.passed++
        } else {
          report.summary.failed++
          report.violations.push(...testResult.violations)
        }

        if (!testResult.deterministic) {
          report.summary.deterministic = false
        }
        if (!testResult.reproducible) {
          report.summary.reproducible = false
        }

      } catch (error) {
        report.results[testName] = {
          passed: false,
          error: error.message,
          violations: [{
            type: 'test_execution_error',
            message: error.message,
            severity: 'critical'
          }]
        }
        report.summary.totalTests++
        report.summary.failed++
      }
    }

    console.log(`✅ Determinism tests completed: ${report.summary.passed}/${report.summary.totalTests} passed`)

    return report
  }

  /**
   * Run determinism test for single test case
   */
  async runSingleDeterminismTest(pipeline, testCase) {
    const testResult = {
      passed: true,
      deterministic: true,
      reproducible: true,
      violations: [],
      runs: [],
      analysis: {}
    }

    // 1. Sequential runs test
    const sequentialRuns = await this.runSequentialTests(pipeline, testCase.input)
    testResult.runs.push(...sequentialRuns)

    // 2. Parallel runs test
    if (this.options.parallelRuns > 1) {
      const parallelRuns = await this.runParallelTests(pipeline, testCase.input)
      testResult.runs.push(...parallelRuns)
    }

    // 3. Environment isolation test
    if (this.options.enableEnvironmentIsolation) {
      const isolationRuns = await this.runEnvironmentIsolationTests(pipeline, testCase.input)
      testResult.runs.push(...isolationRuns)
    }

    // Analyze results
    const analysis = this.analyzeRuns(testResult.runs)
    testResult.analysis = analysis

    // Check determinism
    if (!analysis.outputsIdentical) {
      testResult.deterministic = false
      testResult.passed = false
      testResult.violations.push({
        type: 'non_deterministic_outputs',
        message: `Found ${analysis.uniqueOutputs} different outputs across ${analysis.totalRuns} runs`,
        severity: 'critical',
        details: analysis
      })
    }

    // Check reproducibility
    if (!analysis.hashesConsistent) {
      testResult.reproducible = false
      testResult.passed = false
      testResult.violations.push({
        type: 'hash_inconsistency',
        message: 'Commit hashes not consistent across runs',
        severity: 'critical',
        details: analysis.hashAnalysis
      })
    }

    // Performance consistency check
    if (analysis.performanceVariance > 0.5) {
      testResult.violations.push({
        type: 'performance_inconsistency',
        message: `High performance variance: ${(analysis.performanceVariance * 100).toFixed(1)}%`,
        severity: 'warning'
      })
    }

    return testResult
  }

  /**
   * Run sequential tests (one after another)
   */
  async runSequentialTests(pipeline, input) {
    const runs = []

    for (let i = 0; i < this.options.iterations; i++) {
      const startTime = performance.now()

      try {
        // Deep clone input to prevent mutations
        const inputCopy = this.deepClone(input)

        const result = await pipeline.execute(inputCopy)
        const duration = performance.now() - startTime

        runs.push({
          runId: `seq-${i}`,
          type: 'sequential',
          iteration: i,
          success: true,
          duration,
          outputHash: this.computeOutputHash(result.data),
          commitHash: result.proof?.commitHash,
          executionId: result.meta?.executionId,
          timestamp: Date.now()
        })

      } catch (error) {
        runs.push({
          runId: `seq-${i}`,
          type: 'sequential',
          iteration: i,
          success: false,
          error: error.message,
          duration: performance.now() - startTime,
          timestamp: Date.now()
        })
      }

      // Small delay to ensure timestamp differences
      await this.sleep(10)
    }

    return runs
  }

  /**
   * Run parallel tests (simultaneous execution)
   */
  async runParallelTests(pipeline, input) {
    const promises = []

    for (let i = 0; i < this.options.parallelRuns; i++) {
      promises.push(this.runSingleParallelTest(pipeline, input, i))
    }

    const results = await Promise.allSettled(promises)
    return results.map((result, i) => {
      if (result.status === 'fulfilled') {
        return { ...result.value, runId: `par-${i}`, type: 'parallel' }
      } else {
        return {
          runId: `par-${i}`,
          type: 'parallel',
          iteration: i,
          success: false,
          error: result.reason?.message || 'Unknown error',
          timestamp: Date.now()
        }
      }
    })
  }

  /**
   * Run single parallel test
   */
  async runSingleParallelTest(pipeline, input, iteration) {
    const startTime = performance.now()

    try {
      const inputCopy = this.deepClone(input)
      const result = await pipeline.execute(inputCopy)
      const duration = performance.now() - startTime

      return {
        iteration,
        success: true,
        duration,
        outputHash: this.computeOutputHash(result.data),
        commitHash: result.proof?.commitHash,
        executionId: result.meta?.executionId,
        timestamp: Date.now()
      }

    } catch (error) {
      return {
        iteration,
        success: false,
        error: error.message,
        duration: performance.now() - startTime,
        timestamp: Date.now()
      }
    }
  }

  /**
   * Run environment isolation tests (simulate different environments)
   */
  async runEnvironmentIsolationTests(pipeline, input) {
    const runs = []

    // Test with different environment variables
    const envVars = [
      { NODE_ENV: 'test' },
      { NODE_ENV: 'production' },
      { LANG: 'en_US.UTF-8' },
      { TZ: 'UTC' }
    ]

    for (const [index, env] of envVars.entries()) {
      const originalEnv = {}

      try {
        // Save and set environment
        for (const [key, value] of Object.entries(env)) {
          originalEnv[key] = process.env[key]
          process.env[key] = value
        }

        const startTime = performance.now()
        const inputCopy = this.deepClone(input)
        const result = await pipeline.execute(inputCopy)
        const duration = performance.now() - startTime

        runs.push({
          runId: `env-${index}`,
          type: 'environment_isolation',
          iteration: index,
          success: true,
          duration,
          outputHash: this.computeOutputHash(result.data),
          commitHash: result.proof?.commitHash,
          executionId: result.meta?.executionId,
          environment: env,
          timestamp: Date.now()
        })

      } catch (error) {
        runs.push({
          runId: `env-${index}`,
          type: 'environment_isolation',
          iteration: index,
          success: false,
          error: error.message,
          environment: env,
          timestamp: Date.now()
        })

      } finally {
        // Restore environment
        for (const [key, originalValue] of Object.entries(originalEnv)) {
          if (originalValue === undefined) {
            delete process.env[key]
          } else {
            process.env[key] = originalValue
          }
        }
      }
    }

    return runs
  }

  /**
   * Analyze all runs for determinism
   */
  analyzeRuns(runs) {
    const successfulRuns = runs.filter(r => r.success)

    if (successfulRuns.length === 0) {
      return {
        totalRuns: runs.length,
        successfulRuns: 0,
        outputsIdentical: false,
        hashesConsistent: false,
        error: 'No successful runs to analyze'
      }
    }

    // Output analysis
    const outputHashes = successfulRuns.map(r => r.outputHash).filter(Boolean)
    const uniqueOutputHashes = new Set(outputHashes)
    const outputsIdentical = uniqueOutputHashes.size <= 1

    // Commit hash analysis
    const commitHashes = successfulRuns.map(r => r.commitHash).filter(Boolean)
    const uniqueCommitHashes = new Set(commitHashes)
    const hashesConsistent = uniqueCommitHashes.size <= 1

    // Performance analysis
    const durations = successfulRuns.map(r => r.duration).filter(Boolean)
    const avgDuration = durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : 0
    const perfVariance = durations.length > 0 ? this.calculateVariance(durations) / avgDuration : 0

    // Execution ID uniqueness (should be unique)
    const executionIds = successfulRuns.map(r => r.executionId).filter(Boolean)
    const uniqueExecutionIds = new Set(executionIds)
    const executionIdsUnique = uniqueExecutionIds.size === executionIds.length

    return {
      totalRuns: runs.length,
      successfulRuns: successfulRuns.length,
      failedRuns: runs.length - successfulRuns.length,

      // Output determinism
      outputsIdentical,
      uniqueOutputs: uniqueOutputHashes.size,
      outputHashes: Array.from(uniqueOutputHashes),

      // Hash consistency
      hashesConsistent,
      uniqueCommitHashes: uniqueCommitHashes.size,
      commitHashes: Array.from(uniqueCommitHashes),

      // Performance
      performanceVariance: perfVariance,
      avgDuration,
      minDuration: Math.min(...durations),
      maxDuration: Math.max(...durations),

      // Execution tracking
      executionIdsUnique,
      duplicateExecutionIds: !executionIdsUnique,

      // Run type breakdown
      runsByType: this.groupRunsByType(runs),

      hashAnalysis: {
        outputHashes: Array.from(uniqueOutputHashes),
        commitHashes: Array.from(uniqueCommitHashes),
        consistent: outputsIdentical && hashesConsistent
      }
    }
  }

  /**
   * Test commit hash propagation end-to-end
   */
  async testCommitHashPropagation(pipeline, input) {
    const results = []

    // Test 1: Same input should produce same commit hash
    const run1 = await pipeline.execute(this.deepClone(input))
    const run2 = await pipeline.execute(this.deepClone(input))

    results.push({
      test: 'same_input_same_commit',
      passed: run1.proof.commitHash === run2.proof.commitHash,
      details: {
        hash1: run1.proof.commitHash,
        hash2: run2.proof.commitHash,
        identical: run1.proof.commitHash === run2.proof.commitHash
      }
    })

    // Test 2: Different input should produce different commit hash
    const modifiedInput = this.deepClone(input)
    modifiedInput.variables = { ...modifiedInput.variables, test: 'modified' }

    const run3 = await pipeline.execute(modifiedInput)

    results.push({
      test: 'different_input_different_commit',
      passed: run1.proof.commitHash !== run3.proof.commitHash,
      details: {
        originalHash: run1.proof.commitHash,
        modifiedHash: run3.proof.commitHash,
        different: run1.proof.commitHash !== run3.proof.commitHash
      }
    })

    // Test 3: Commit hash should propagate through all steps
    const allStepsHaveCommitRef = run1.proof.steps.every(step =>
      step.proof && (step.proof.commitHash || step.proof.inputHash)
    )

    results.push({
      test: 'commit_hash_propagation',
      passed: allStepsHaveCommitRef,
      details: {
        totalSteps: run1.proof.steps.length,
        stepsWithHashRef: run1.proof.steps.filter(s => s.proof && (s.proof.commitHash || s.proof.inputHash)).length
      }
    })

    return {
      allPassed: results.every(r => r.passed),
      results,
      summary: {
        total: results.length,
        passed: results.filter(r => r.passed).length,
        failed: results.filter(r => !r.passed).length
      }
    }
  }

  // Utility methods

  generateTestId() {
    return `det-${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 5)}`
  }

  deepClone(obj) {
    return JSON.parse(JSON.stringify(obj))
  }

  computeOutputHash(data) {
    const content = JSON.stringify(data, Object.keys(data || {}).sort())
    return createHash('sha256').update(content).digest('hex')
  }

  calculateVariance(values) {
    if (values.length === 0) return 0
    const mean = values.reduce((a, b) => a + b, 0) / values.length
    const squaredDiffs = values.map(value => Math.pow(value - mean, 2))
    return squaredDiffs.reduce((a, b) => a + b, 0) / values.length
  }

  groupRunsByType(runs) {
    const grouped = {}
    for (const run of runs) {
      if (!grouped[run.type]) {
        grouped[run.type] = []
      }
      grouped[run.type].push(run)
    }
    return grouped
  }

  async sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
}

/**
 * Byte-identical output validator
 */
export class ByteIdenticalValidator {
  /**
   * Validate that outputs are byte-identical across runs
   */
  static validateByteIdentical(outputs) {
    if (outputs.length < 2) {
      return { identical: false, reason: 'Need at least 2 outputs to compare' }
    }

    // Serialize outputs in a deterministic way
    const serialized = outputs.map(output =>
      JSON.stringify(output, Object.keys(output).sort())
    )

    // Check if all are identical to the first
    const first = serialized[0]
    const differences = []

    for (let i = 1; i < serialized.length; i++) {
      if (serialized[i] !== first) {
        differences.push({
          outputIndex: i,
          firstDifference: this.findFirstDifference(first, serialized[i]),
          lengthDiff: serialized[i].length - first.length
        })
      }
    }

    return {
      identical: differences.length === 0,
      totalOutputs: outputs.length,
      differences,
      firstOutputHash: createHash('sha256').update(first).digest('hex'),
      allOutputHashes: serialized.map(s => createHash('sha256').update(s).digest('hex'))
    }
  }

  static findFirstDifference(str1, str2) {
    for (let i = 0; i < Math.min(str1.length, str2.length); i++) {
      if (str1[i] !== str2[i]) {
        return {
          position: i,
          char1: str1.charCodeAt(i),
          char2: str2.charCodeAt(i),
          context: str1.substring(Math.max(0, i - 20), i + 20)
        }
      }
    }
    return null
  }
}

export default DeterminismTestSuite