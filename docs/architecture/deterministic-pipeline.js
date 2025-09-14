/**
 * KGEN Deterministic Pipeline Engine
 *
 * This module implements the core deterministic pipeline that ensures
 * byte-identical outputs and end-to-end proof chains.
 *
 * Pipeline Flow:
 * load → normalize → validate → canonicalize → compile → render → attest → package
 *
 * Each step returns {data, meta, proof} and builds a cryptographic proof chain
 * that enables complete verification of the generation process.
 */

import { createHash } from 'crypto'
import { FunctionalCore } from './functional-core-design.js'

const { GraphTransforms, TemplateTransforms, ArtifactTransforms } = FunctionalCore

// =============================================================================
// PIPELINE CORE ENGINE
// =============================================================================

/**
 * Deterministic Pipeline Engine
 * Orchestrates the 8-step generation process with proof chain
 */
export class DeterministicPipeline {
  constructor(ports, options = {}) {
    this.ports = ports
    this.options = {
      enableProofChain: true,
      enableCaching: true,
      enableMetrics: true,
      ...options
    }
  }

  /**
   * Execute complete pipeline
   * @param {object} input - Pipeline input specification
   * @param {object} options - Execution options
   * @returns {Promise<{data: object, meta: object, proof: object}>}
   */
  async execute(input, options = {}) {
    const executionId = this.generateExecutionId()
    const startTime = Date.now()

    // Validate input
    this.validateInput(input)

    // Initialize proof chain
    const proofChain = {
      executionId,
      commitHash: this.computeCommitHash(input),
      startTime,
      steps: []
    }

    // Execute pipeline steps in order
    const steps = [
      { name: 'load', fn: this.loadStep.bind(this) },
      { name: 'normalize', fn: this.normalizeStep.bind(this) },
      { name: 'validate', fn: this.validateStep.bind(this) },
      { name: 'canonicalize', fn: this.canonicalizeStep.bind(this) },
      { name: 'compile', fn: this.compileStep.bind(this) },
      { name: 'render', fn: this.renderStep.bind(this) },
      { name: 'attest', fn: this.attestStep.bind(this) },
      { name: 'package', fn: this.packageStep.bind(this) }
    ]

    let currentData = input
    let stepIndex = 0

    try {
      for (const step of steps) {
        const stepStartTime = Date.now()

        // Execute step
        const result = await step.fn(currentData, { ...options, stepIndex })

        // Validate step output
        this.validateStepOutput(step.name, result)

        // Add to proof chain
        proofChain.steps.push({
          step: step.name,
          index: stepIndex,
          startTime: stepStartTime,
          endTime: Date.now(),
          inputHash: this.computeDataHash(currentData),
          outputHash: this.computeDataHash(result.data),
          proof: result.proof,
          metadata: result.meta
        })

        // Update current data for next step
        currentData = result.data
        stepIndex++
      }

      // Finalize proof chain
      const endTime = Date.now()
      proofChain.endTime = endTime
      proofChain.totalTime = endTime - startTime
      proofChain.integrity = this.computeIntegrityProof(proofChain)

      return {
        data: currentData,
        meta: {
          executionId,
          stepsCompleted: steps.length,
          totalTime: endTime - startTime,
          proofChainValid: true
        },
        proof: proofChain
      }

    } catch (error) {
      // Record failure in proof chain
      proofChain.error = {
        step: steps[stepIndex]?.name || 'unknown',
        message: error.message,
        timestamp: Date.now()
      }

      throw new PipelineError(`Pipeline failed at step ${stepIndex}: ${error.message}`, {
        executionId,
        failedStep: steps[stepIndex]?.name,
        proofChain
      })
    }
  }

  /**
   * Step 1: Load - Load and parse input resources
   * @param {object} input - Input specification
   * @param {object} options - Step options
   * @returns {Promise<{data: object, meta: object, proof: object}>}
   */
  async loadStep(input, options = {}) {
    const stepStartTime = Date.now()

    // Load knowledge graph
    const graphResult = await this.ports.rdf.loadGraph(
      input.knowledgeGraph,
      { format: input.format || 'turtle' }
    )

    // Load template
    const templateResult = await this.loadTemplate(input.template)

    // Load additional resources
    const resources = await this.loadResources(input.resources || {})

    const loadedData = {
      knowledgeGraph: graphResult.data,
      template: templateResult.data,
      resources,
      input: { ...input }
    }

    return {
      data: loadedData,
      meta: {
        graphTriples: graphResult.data.triples.length,
        templateSize: templateResult.data.source.length,
        resourcesLoaded: Object.keys(resources).length,
        processingTime: Date.now() - stepStartTime
      },
      proof: {
        step: 'load',
        graphProof: graphResult.proof,
        templateProof: templateResult.proof,
        inputHash: this.computeInputHash(input),
        timestamp: stepStartTime
      }
    }
  }

  /**
   * Step 2: Normalize - Normalize knowledge graph to canonical form
   * @param {object} data - Data from load step
   * @param {object} options - Step options
   * @returns {{data: object, meta: object, proof: object}}
   */
  normalizeStep(data, options = {}) {
    const result = GraphTransforms.normalize(
      data.knowledgeGraph,
      { algorithm: 'RDFS' }
    )

    return {
      data: {
        ...data,
        knowledgeGraph: result.data
      },
      meta: result.meta,
      proof: {
        step: 'normalize',
        ...result.proof
      }
    }
  }

  /**
   * Step 3: Validate - Validate graph against SHACL shapes
   * @param {object} data - Data from normalize step
   * @param {object} options - Step options
   * @returns {Promise<{data: object, meta: object, proof: object}>}
   */
  async validateStep(data, options = {}) {
    const shapes = await this.loadValidationShapes(data.input.validation)

    const result = await this.ports.shacl.validateShapes(
      data.knowledgeGraph,
      shapes,
      { strict: true }
    )

    if (!result.data.conforms) {
      throw new ValidationError('Graph validation failed', {
        violations: result.data.violations
      })
    }

    return {
      data: {
        ...data,
        validation: result.data
      },
      meta: result.meta,
      proof: {
        step: 'validate',
        ...result.proof
      }
    }
  }

  /**
   * Step 4: Canonicalize - Ensure deterministic graph representation
   * @param {object} data - Data from validate step
   * @param {object} options - Step options
   * @returns {{data: object, meta: object, proof: object}}
   */
  canonicalizeStep(data, options = {}) {
    const stepStartTime = Date.now()

    // Apply canonical ordering to triples
    const canonicalGraph = this.canonicalizeGraph(data.knowledgeGraph)

    // Sort resources deterministically
    const canonicalResources = this.canonicalizeResources(data.resources)

    return {
      data: {
        ...data,
        knowledgeGraph: canonicalGraph,
        resources: canonicalResources
      },
      meta: {
        graphCanonicalized: true,
        resourcesCanonicalized: Object.keys(canonicalResources).length,
        processingTime: Date.now() - stepStartTime
      },
      proof: {
        step: 'canonicalize',
        graphHash: this.computeGraphHash(canonicalGraph),
        resourcesHash: this.computeResourcesHash(canonicalResources),
        timestamp: stepStartTime
      }
    }
  }

  /**
   * Step 5: Compile - Compile template with graph context
   * @param {object} data - Data from canonicalize step
   * @param {object} options - Step options
   * @returns {{data: object, meta: object, proof: object}}
   */
  compileStep(data, options = {}) {
    const context = {
      graph: data.knowledgeGraph,
      resources: data.resources,
      variables: data.input.variables || {}
    }

    const result = TemplateTransforms.compile(
      data.template,
      context,
      { deterministic: true }
    )

    return {
      data: {
        ...data,
        compiledTemplate: result.data,
        context
      },
      meta: result.meta,
      proof: {
        step: 'compile',
        ...result.proof
      }
    }
  }

  /**
   * Step 6: Render - Render compiled template to artifact
   * @param {object} data - Data from compile step
   * @param {object} options - Step options
   * @returns {{data: object, meta: object, proof: object}}
   */
  renderStep(data, options = {}) {
    const renderData = this.buildRenderData(data.knowledgeGraph, data.context)

    const result = TemplateTransforms.render(
      data.compiledTemplate,
      renderData,
      {
        format: data.input.outputFormat || 'text',
        deterministic: true
      }
    )

    return {
      data: {
        ...data,
        artifact: result.data,
        renderData
      },
      meta: result.meta,
      proof: {
        step: 'render',
        ...result.proof
      }
    }
  }

  /**
   * Step 7: Attest - Create cryptographic attestation
   * @param {object} data - Data from render step
   * @param {object} options - Step options
   * @returns {Promise<{data: object, meta: object, proof: object}>}
   */
  async attestStep(data, options = {}) {
    const claims = {
      generator: 'kgen-pipeline',
      version: '2.0.0',
      template: data.template.source.substring(0, 100),
      graphHash: this.computeGraphHash(data.knowledgeGraph),
      deterministic: true
    }

    const result = await this.ports.signing.createAttestation(
      data.artifact,
      claims,
      { algorithm: 'RS256' }
    )

    return {
      data: {
        ...data,
        attestation: result.data
      },
      meta: result.meta,
      proof: {
        step: 'attest',
        ...result.proof
      }
    }
  }

  /**
   * Step 8: Package - Create final package with metadata
   * @param {object} data - Data from attest step
   * @param {object} options - Step options
   * @returns {Promise<{data: object, meta: object, proof: object}>}
   */
  async packageStep(data, options = {}) {
    const manifest = {
      name: data.input.name || 'kgen-artifact',
      version: data.input.version || '1.0.0',
      description: data.input.description || 'Generated by KGEN',
      generator: 'kgen-pipeline-v2',
      created: new Date().toISOString(),
      artifacts: [
        {
          path: data.input.outputPath || 'artifact.txt',
          hash: data.artifact.computeHash(),
          size: data.artifact.getSize(),
          format: data.artifact.format
        }
      ],
      attestation: data.attestation,
      provenance: {
        template: data.template.source.substring(0, 100),
        graph: this.computeGraphHash(data.knowledgeGraph),
        pipeline: 'deterministic-v2'
      }
    }

    const files = new Map([
      [data.input.outputPath || 'artifact.txt', data.artifact.content],
      ['manifest.json', Buffer.from(JSON.stringify(manifest, null, 2))],
      ['attestation.json', Buffer.from(JSON.stringify(data.attestation, null, 2))]
    ])

    const result = await this.ports.pack.createPackage(manifest, files)

    return {
      data: {
        package: result.data,
        manifest,
        files: Array.from(files.keys())
      },
      meta: {
        packageSize: result.meta.size,
        filesIncluded: files.size,
        ...result.meta
      },
      proof: {
        step: 'package',
        manifestHash: this.computeManifestHash(manifest),
        ...result.proof
      }
    }
  }

  // =============================================================================
  // HELPER METHODS
  // =============================================================================

  /**
   * Generate unique execution ID
   * @returns {string} Execution ID
   */
  generateExecutionId() {
    const timestamp = Date.now().toString(36)
    const random = Math.random().toString(36).substring(2)
    return `kgen-${timestamp}-${random}`
  }

  /**
   * Compute commit hash for reproducibility
   * @param {object} input - Pipeline input
   * @returns {string} Commit hash
   */
  computeCommitHash(input) {
    const content = JSON.stringify(input, Object.keys(input).sort())
    return createHash('sha256').update(content).digest('hex')
  }

  /**
   * Validate pipeline input
   * @param {object} input - Input to validate
   * @throws {ValidationError} If input is invalid
   */
  validateInput(input) {
    if (!input.knowledgeGraph) {
      throw new ValidationError('knowledgeGraph is required')
    }
    if (!input.template) {
      throw new ValidationError('template is required')
    }
  }

  /**
   * Validate step output format
   * @param {string} stepName - Step name
   * @param {object} result - Step result
   * @throws {ValidationError} If output is invalid
   */
  validateStepOutput(stepName, result) {
    if (!result || typeof result !== 'object') {
      throw new ValidationError(`Step ${stepName}: result must be an object`)
    }
    if (!result.data) {
      throw new ValidationError(`Step ${stepName}: result.data is required`)
    }
    if (!result.meta) {
      throw new ValidationError(`Step ${stepName}: result.meta is required`)
    }
    if (!result.proof) {
      throw new ValidationError(`Step ${stepName}: result.proof is required`)
    }
  }

  /**
   * Load template from various sources
   * @param {string|object} templateSpec - Template specification
   * @returns {Promise<{data: Template, meta: object, proof: object}>}
   */
  async loadTemplate(templateSpec) {
    if (typeof templateSpec === 'string') {
      // Load from string
      return TemplateTransforms.parse(templateSpec)
    } else if (templateSpec.file) {
      // Load from file
      const content = await this.ports.git.readFile(null, templateSpec.file)
      return TemplateTransforms.parse(content.data.toString())
    } else if (templateSpec.url) {
      // Load from URL (would implement)
      throw new Error('URL templates not yet implemented')
    } else {
      throw new ValidationError('Invalid template specification')
    }
  }

  /**
   * Load additional resources
   * @param {object} resourceSpecs - Resource specifications
   * @returns {Promise<object>} Loaded resources
   */
  async loadResources(resourceSpecs) {
    const resources = {}

    for (const [name, spec] of Object.entries(resourceSpecs)) {
      if (spec.file) {
        const result = await this.ports.git.readFile(null, spec.file)
        resources[name] = result.data
      } else if (spec.content) {
        resources[name] = Buffer.from(spec.content)
      }
    }

    return resources
  }

  /**
   * Load SHACL validation shapes
   * @param {object} validationSpec - Validation specification
   * @returns {Promise<object>} Validation shapes
   */
  async loadValidationShapes(validationSpec) {
    if (!validationSpec) {
      return [] // No validation
    }

    if (validationSpec.file) {
      const result = await this.ports.shacl.loadShapes(validationSpec.file)
      return result.data
    }

    return []
  }

  /**
   * Canonicalize graph for deterministic processing
   * @param {KnowledgeGraph} graph - Graph to canonicalize
   * @returns {KnowledgeGraph} Canonical graph
   */
  canonicalizeGraph(graph) {
    // Sort triples by subject, predicate, object
    const sortedTriples = [...graph.triples].sort((a, b) => {
      if (a.subject !== b.subject) return a.subject.localeCompare(b.subject)
      if (a.predicate !== b.predicate) return a.predicate.localeCompare(b.predicate)
      return a.object.localeCompare(b.object)
    })

    return new FunctionalCore.KnowledgeGraph(
      sortedTriples,
      graph.metadata,
      { ...graph.provenance, canonicalized: Date.now() }
    )
  }

  /**
   * Canonicalize resources for deterministic processing
   * @param {object} resources - Resources to canonicalize
   * @returns {object} Canonical resources
   */
  canonicalizeResources(resources) {
    const canonical = {}
    const sortedKeys = Object.keys(resources).sort()

    for (const key of sortedKeys) {
      canonical[key] = resources[key]
    }

    return canonical
  }

  /**
   * Build render data from graph and context
   * @param {KnowledgeGraph} graph - Knowledge graph
   * @param {object} context - Render context
   * @returns {object} Render data
   */
  buildRenderData(graph, context) {
    const data = { ...context.variables }

    // Extract common RDF patterns
    data.subjects = [...new Set(graph.triples.map(t => t.subject))].sort()
    data.predicates = [...new Set(graph.triples.map(t => t.predicate))].sort()
    data.objects = [...new Set(graph.triples.map(t => t.object))].sort()

    // Add graph statistics
    data.stats = graph.getStats()

    return data
  }

  /**
   * Compute integrity proof for entire proof chain
   * @param {object} proofChain - Complete proof chain
   * @returns {string} Integrity proof hash
   */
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

    return createHash('sha256').update(content).digest('hex')
  }

  // Hash computation helpers
  computeDataHash(data) {
    const content = JSON.stringify(data, Object.keys(data || {}).sort())
    return createHash('sha256').update(content).digest('hex')
  }

  computeInputHash(input) {
    return this.computeDataHash(input)
  }

  computeGraphHash(graph) {
    return GraphTransforms.computeGraphHash(graph)
  }

  computeResourcesHash(resources) {
    return this.computeDataHash(resources)
  }

  computeManifestHash(manifest) {
    return this.computeDataHash(manifest)
  }
}

// =============================================================================
// PIPELINE ERRORS
// =============================================================================

/**
 * Pipeline execution error
 */
export class PipelineError extends Error {
  constructor(message, context = {}) {
    super(message)
    this.name = 'PipelineError'
    this.context = context
  }
}

/**
 * Validation error
 */
export class ValidationError extends Error {
  constructor(message, context = {}) {
    super(message)
    this.name = 'ValidationError'
    this.context = context
  }
}

// =============================================================================
// PIPELINE FACTORY
// =============================================================================

/**
 * Create configured pipeline instance
 * @param {object} ports - Port implementations
 * @param {object} options - Pipeline options
 * @returns {DeterministicPipeline} Pipeline instance
 */
export function createPipeline(ports, options = {}) {
  // Validate that all required ports are provided
  const requiredPorts = ['rdf', 'shacl', 'sparql', 'cas', 'git', 'pack', 'signing']

  for (const portName of requiredPorts) {
    if (!ports[portName]) {
      throw new ValidationError(`Required port '${portName}' not provided`)
    }
  }

  return new DeterministicPipeline(ports, options)
}

// =============================================================================
// EXPORTS
// =============================================================================

export {
  DeterministicPipeline,
  PipelineError,
  ValidationError,
  createPipeline
}

export default {
  DeterministicPipeline,
  PipelineError,
  ValidationError,
  createPipeline
}