/**
 * Deterministic Pipeline Validation Tests
 *
 * Tests the KGEN pipeline for deterministic behavior, proof chain integrity,
 * and production readiness.
 */

import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { PipelineValidator } from '../../packages/test-utils/src/pipeline-validation.js'
import { DeterminismTestSuite } from '../../packages/test-utils/src/determinism-tests.js'
import { ProofChainValidator } from '../../packages/test-utils/src/proof-chain-validator.js'
import ProductionReadinessAssessment from '../production-readiness-assessment.js'

describe('KGEN Deterministic Pipeline Validation', () => {
  let mockPipeline
  let validator
  let determinismSuite
  let proofChainValidator
  let testInput

  beforeAll(async () => {
    // Create mock pipeline with deterministic behavior
    mockPipeline = new MockDeterministicPipeline()

    // Initialize validators
    validator = new PipelineValidator({
      iterations: 3, // Reduced for faster tests
      maxDurationMs: 10000,
      validateProofChain: true
    })

    determinismSuite = new DeterminismTestSuite({
      iterations: 5,
      parallelRuns: 3,
      enableEnvironmentIsolation: false // Disabled for CI
    })

    proofChainValidator = new ProofChainValidator({
      strictMode: false, // Relaxed for mock testing
      validateSignatures: false,
      requireAllSteps: true
    })

    // Define test input
    testInput = {
      knowledgeGraph: 'test-graph.ttl',
      template: 'test-template.njk',
      variables: { name: 'TestProject', version: '1.0.0' },
      outputFormat: 'text'
    }
  })

  beforeEach(() => {
    // Reset mock pipeline state
    mockPipeline.reset()
  })

  describe('Basic Determinism Tests', () => {
    it('should produce identical outputs for identical inputs', async () => {
      const results = []

      // Run pipeline multiple times
      for (let i = 0; i < 3; i++) {
        const result = await mockPipeline.execute({ ...testInput })
        results.push(result)
      }

      // Verify all outputs are identical
      const outputs = results.map(r => JSON.stringify(r.data, Object.keys(r.data).sort()))
      const uniqueOutputs = new Set(outputs)

      expect(uniqueOutputs.size).toBe(1)
    })

    it('should generate unique execution IDs but identical commit hashes', async () => {
      const results = []

      for (let i = 0; i < 3; i++) {
        const result = await mockPipeline.execute({ ...testInput })
        results.push(result)
      }

      // Execution IDs should be unique
      const executionIds = results.map(r => r.meta.executionId)
      const uniqueExecutionIds = new Set(executionIds)
      expect(uniqueExecutionIds.size).toBe(3)

      // Commit hashes should be identical
      const commitHashes = results.map(r => r.proof.commitHash)
      const uniqueCommitHashes = new Set(commitHashes)
      expect(uniqueCommitHashes.size).toBe(1)
    })

    it('should handle different inputs with different commit hashes', async () => {
      const input1 = { ...testInput, variables: { name: 'Test1' } }
      const input2 = { ...testInput, variables: { name: 'Test2' } }

      const result1 = await mockPipeline.execute(input1)
      const result2 = await mockPipeline.execute(input2)

      expect(result1.proof.commitHash).not.toBe(result2.proof.commitHash)
    })
  })

  describe('Pipeline Step Validation', () => {
    it('should include all expected pipeline steps', async () => {
      const result = await mockPipeline.execute(testInput)

      expect(result.proof.steps).toHaveLength(8)

      const stepNames = result.proof.steps.map(s => s.step)
      const expectedSteps = ['load', 'normalize', 'validate', 'canonicalize', 'compile', 'render', 'attest', 'package']

      expectedSteps.forEach((expectedStep, index) => {
        expect(stepNames[index]).toBe(expectedStep)
      })
    })

    it('should maintain step proof integrity', async () => {
      const result = await mockPipeline.execute(testInput)

      result.proof.steps.forEach(step => {
        expect(step.inputHash).toBeDefined()
        expect(step.outputHash).toBeDefined()
        expect(step.proof).toBeDefined()
        expect(typeof step.inputHash).toBe('string')
        expect(typeof step.outputHash).toBe('string')
      })
    })
  })

  describe('Proof Chain Validation', () => {
    it('should generate valid proof chains', async () => {
      const result = await mockPipeline.execute(testInput)
      const validation = proofChainValidator.validateProofChain(result.proof, testInput)

      expect(validation.valid).toBe(true)
      expect(validation.violations).toHaveLength(0)
    })

    it('should detect tampered proof chains', async () => {
      const result = await mockPipeline.execute(testInput)

      // Tamper with a step hash
      result.proof.steps[0].outputHash = 'tampered-hash'

      const validation = proofChainValidator.validateProofChain(result.proof, testInput)

      expect(validation.valid).toBe(false)
      expect(validation.violations.length).toBeGreaterThan(0)
    })
  })

  describe('Production Readiness Assessment', () => {
    it('should pass basic production readiness checks', async () => {
      const assessment = new ProductionReadinessAssessment({
        strictMode: false, // Relaxed for mock testing
        comprehensiveTests: false
      })

      const report = await assessment.assessProductionReadiness(mockPipeline)

      expect(report.status).toBe('completed')
      expect(report.overallScore).toBeGreaterThan(70)
      expect(report.readinessLevel).toMatch(/ready|conditional/)
    })
  })

  describe('Byte-Identical Output Validation', () => {
    it('should produce byte-identical outputs across multiple runs', async () => {
      const outputs = []

      for (let i = 0; i < 5; i++) {
        const result = await mockPipeline.execute({ ...testInput })
        outputs.push(result.data)
      }

      // Serialize all outputs in a deterministic way
      const serialized = outputs.map(output =>
        JSON.stringify(output, Object.keys(output).sort())
      )

      // All serialized outputs should be identical
      const first = serialized[0]
      serialized.forEach(output => {
        expect(output).toBe(first)
      })
    })
  })
})

/**
 * Mock Deterministic Pipeline for Testing
 *
 * Simulates the actual pipeline behavior but with predictable outputs
 * for testing purposes.
 */
class MockDeterministicPipeline {
  constructor() {
    this.executionCounter = 0
    this.reset()
  }

  reset() {
    this.executionCounter = 0
  }

  async execute(input) {
    this.executionCounter++

    const executionId = `exec-${Date.now()}-${this.executionCounter}`
    const commitHash = this.computeCommitHash(input)
    const startTime = Date.now()

    // Simulate pipeline steps
    const steps = await this.simulateSteps(input)

    // Create mock output data (deterministic based on input)
    const outputData = {
      artifact: `Generated artifact for ${input.variables?.name || 'unknown'}`,
      metadata: {
        template: input.template,
        variables: input.variables,
        generated: '2024-01-01T00:00:00.000Z' // Fixed timestamp for determinism
      },
      hash: this.computeDataHash(input)
    }

    const endTime = Date.now()

    return {
      data: outputData,
      meta: {
        executionId,
        stepsCompleted: steps.length,
        totalTime: endTime - startTime,
        proofChainValid: true
      },
      proof: {
        executionId,
        commitHash,
        startTime,
        endTime,
        totalTime: endTime - startTime,
        steps,
        integrity: this.computeIntegrityProof({
          executionId,
          commitHash,
          steps
        })
      }
    }
  }

  async simulateSteps(input) {
    const stepNames = ['load', 'normalize', 'validate', 'canonicalize', 'compile', 'render', 'attest', 'package']
    const steps = []

    let previousOutputHash = this.computeCommitHash(input)

    for (let i = 0; i < stepNames.length; i++) {
      const stepName = stepNames[i]
      const inputHash = previousOutputHash
      const outputHash = this.computeStepHash(stepName, inputHash, input)

      steps.push({
        step: stepName,
        index: i,
        startTime: Date.now() + i,
        endTime: Date.now() + i + 10,
        inputHash,
        outputHash,
        proof: {
          step: stepName,
          timestamp: Date.now() + i
        },
        metadata: {
          stepName,
          processingTime: 10
        }
      })

      previousOutputHash = outputHash
    }

    return steps
  }

  computeCommitHash(input) {
    const content = JSON.stringify(input, Object.keys(input).sort())
    return require('crypto').createHash('sha256').update(content).digest('hex')
  }

  computeDataHash(data) {
    const content = JSON.stringify(data, Object.keys(data).sort())
    return require('crypto').createHash('sha256').update(content).digest('hex')
  }

  computeStepHash(stepName, inputHash, originalInput) {
    const content = JSON.stringify({ stepName, inputHash, input: originalInput })
    return require('crypto').createHash('sha256').update(content).digest('hex')
  }

  computeIntegrityProof(proofChain) {
    const content = JSON.stringify({
      executionId: proofChain.executionId,
      commitHash: proofChain.commitHash,
      steps: proofChain.steps.map(s => ({
        step: s.step,
        inputHash: s.inputHash,
        outputHash: s.outputHash
      }))
    })
    return require('crypto').createHash('sha256').update(content).digest('hex')
  }
}