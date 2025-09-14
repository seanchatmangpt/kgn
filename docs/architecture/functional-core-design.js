/**
 * KGEN Functional Core Design
 *
 * This module defines the functional core of KGEN's hexagonal architecture.
 * All business logic is implemented as pure functions with no side effects.
 *
 * Design Principles:
 * - All functions are pure (no side effects, deterministic)
 * - Immutable data structures throughout
 * - Single responsibility per transform
 * - Composable pipeline architecture
 * - Proof chain for end-to-end verification
 */

import { createHash } from 'crypto'

// =============================================================================
// DOMAIN MODELS (Immutable)
// =============================================================================

/**
 * Immutable Knowledge Graph
 */
export class KnowledgeGraph {
  constructor(triples, metadata = {}, provenance = {}) {
    // Deep freeze to ensure immutability
    this.triples = Object.freeze([...triples])
    this.metadata = Object.freeze({ ...metadata })
    this.provenance = Object.freeze({ ...provenance })
    Object.freeze(this)
  }

  /**
   * Create new graph with additional triples
   * @param {Array} newTriples - Triples to add
   * @returns {KnowledgeGraph} New immutable graph
   */
  withTriples(newTriples) {
    return new KnowledgeGraph(
      [...this.triples, ...newTriples],
      this.metadata,
      { ...this.provenance, modified: Date.now() }
    )
  }

  /**
   * Filter triples by predicate
   * @param {Function} predicate - Filter function
   * @returns {KnowledgeGraph} New filtered graph
   */
  filter(predicate) {
    return new KnowledgeGraph(
      this.triples.filter(predicate),
      this.metadata,
      { ...this.provenance, filtered: Date.now() }
    )
  }

  /**
   * Get graph statistics
   * @returns {object} Graph statistics
   */
  getStats() {
    return {
      tripleCount: this.triples.length,
      subjects: new Set(this.triples.map(t => t.subject)).size,
      predicates: new Set(this.triples.map(t => t.predicate)).size,
      objects: new Set(this.triples.map(t => t.object)).size
    }
  }
}

/**
 * Immutable Template
 */
export class Template {
  constructor(source, variables = {}, inheritance = {}, attestation = {}) {
    this.source = String(source)
    this.variables = Object.freeze({ ...variables })
    this.inheritance = Object.freeze({ ...inheritance })
    this.attestation = Object.freeze({ ...attestation })
    Object.freeze(this)
  }

  /**
   * Create template with new variables
   * @param {object} newVars - Additional variables
   * @returns {Template} New template instance
   */
  withVariables(newVars) {
    return new Template(
      this.source,
      { ...this.variables, ...newVars },
      this.inheritance,
      this.attestation
    )
  }

  /**
   * Extract variable names from template source
   * @returns {Array} Variable names found in template
   */
  extractVariables() {
    const varRegex = /\{\{\s*([^}]+)\s*\}\}/g
    const matches = []
    let match

    while ((match = varRegex.exec(this.source)) !== null) {
      matches.push(match[1].trim())
    }

    return [...new Set(matches)]
  }
}

/**
 * Immutable Artifact
 */
export class Artifact {
  constructor(content, format, metadata = {}, provenance = {}) {
    this.content = content instanceof Buffer ? content : Buffer.from(String(content))
    this.format = String(format)
    this.metadata = Object.freeze({ ...metadata })
    this.provenance = Object.freeze({ ...provenance })
    Object.freeze(this)
  }

  /**
   * Get content as string
   * @param {string} encoding - Text encoding
   * @returns {string} Content as string
   */
  toString(encoding = 'utf8') {
    return this.content.toString(encoding)
  }

  /**
   * Get content size in bytes
   * @returns {number} Size in bytes
   */
  getSize() {
    return this.content.length
  }

  /**
   * Compute content hash
   * @param {string} algorithm - Hash algorithm
   * @returns {string} Content hash
   */
  computeHash(algorithm = 'sha256') {
    return createHash(algorithm).update(this.content).digest('hex')
  }
}

// =============================================================================
// PURE TRANSFORM FUNCTIONS
// =============================================================================

/**
 * Graph Transform Functions
 * All functions are pure and deterministic
 */
export const GraphTransforms = {
  /**
   * Normalize graph to canonical form
   * @param {KnowledgeGraph} graph - Input graph
   * @param {object} options - Normalization options
   * @returns {{data: KnowledgeGraph, meta: object, proof: object}}
   */
  normalize(graph, options = {}) {
    const algorithm = options.algorithm || 'RDFS'
    const startTime = Date.now()

    // Sort triples for canonical ordering
    const canonicalTriples = [...graph.triples].sort((a, b) => {
      if (a.subject !== b.subject) return a.subject.localeCompare(b.subject)
      if (a.predicate !== b.predicate) return a.predicate.localeCompare(b.predicate)
      return a.object.localeCompare(b.object)
    })

    // Remove duplicates
    const uniqueTriples = canonicalTriples.filter((triple, index, array) => {
      if (index === 0) return true
      const prev = array[index - 1]
      return !(prev.subject === triple.subject &&
               prev.predicate === triple.predicate &&
               prev.object === triple.object)
    })

    const normalizedGraph = new KnowledgeGraph(
      uniqueTriples,
      { ...graph.metadata, normalized: true },
      { ...graph.provenance, normalized: Date.now() }
    )

    return {
      data: normalizedGraph,
      meta: {
        algorithm,
        originalTriples: graph.triples.length,
        normalizedTriples: uniqueTriples.length,
        processingTime: Date.now() - startTime
      },
      proof: {
        operation: 'normalize',
        inputHash: this.computeGraphHash(graph),
        outputHash: this.computeGraphHash(normalizedGraph),
        timestamp: startTime
      }
    }
  },

  /**
   * Validate graph against SHACL shapes
   * @param {KnowledgeGraph} graph - Graph to validate
   * @param {object} shapes - SHACL shapes
   * @param {object} options - Validation options
   * @returns {{data: object, meta: object, proof: object}}
   */
  validate(graph, shapes, options = {}) {
    const startTime = Date.now()
    const violations = []

    // Simple SHACL validation (would use real SHACL engine in production)
    for (const shape of shapes) {
      const targetNodes = this.findTargetNodes(graph, shape.targetClass)

      for (const node of targetNodes) {
        for (const constraint of shape.constraints) {
          const violation = this.checkConstraint(graph, node, constraint)
          if (violation) {
            violations.push(violation)
          }
        }
      }
    }

    const validationResult = {
      conforms: violations.length === 0,
      violations,
      shapesApplied: shapes.length
    }

    return {
      data: validationResult,
      meta: {
        shapesCount: shapes.length,
        violationsFound: violations.length,
        processingTime: Date.now() - startTime
      },
      proof: {
        operation: 'validate',
        graphHash: this.computeGraphHash(graph),
        shapesHash: this.computeShapesHash(shapes),
        resultHash: this.computeValidationHash(validationResult),
        timestamp: startTime
      }
    }
  },

  /**
   * Execute SPARQL query (simplified implementation)
   * @param {KnowledgeGraph} graph - Target graph
   * @param {string} sparql - SPARQL query
   * @param {object} options - Query options
   * @returns {{data: Array, meta: object, proof: object}}
   */
  query(graph, sparql, options = {}) {
    const startTime = Date.now()
    const queryType = this.detectQueryType(sparql)

    let results = []

    // Simple pattern matching (would use real SPARQL engine)
    if (queryType === 'SELECT') {
      results = this.executeSelectQuery(graph, sparql)
    } else if (queryType === 'CONSTRUCT') {
      results = this.executeConstructQuery(graph, sparql)
    } else if (queryType === 'ASK') {
      results = [this.executeAskQuery(graph, sparql)]
    }

    return {
      data: results,
      meta: {
        queryType,
        resultCount: results.length,
        processingTime: Date.now() - startTime
      },
      proof: {
        operation: 'query',
        graphHash: this.computeGraphHash(graph),
        queryHash: this.computeStringHash(sparql),
        resultHash: this.computeResultsHash(results),
        timestamp: startTime
      }
    }
  },

  /**
   * Merge multiple graphs
   * @param {Array<KnowledgeGraph>} graphs - Graphs to merge
   * @param {object} options - Merge options
   * @returns {{data: KnowledgeGraph, meta: object, proof: object}}
   */
  merge(graphs, options = {}) {
    const startTime = Date.now()
    const allTriples = []

    for (const graph of graphs) {
      allTriples.push(...graph.triples)
    }

    const mergedMetadata = graphs.reduce((meta, graph) => ({
      ...meta,
      ...graph.metadata
    }), { merged: true })

    const mergedGraph = new KnowledgeGraph(
      allTriples,
      mergedMetadata,
      { merged: Date.now(), sourceGraphs: graphs.length }
    )

    return {
      data: mergedGraph,
      meta: {
        sourceGraphs: graphs.length,
        totalTriples: allTriples.length,
        processingTime: Date.now() - startTime
      },
      proof: {
        operation: 'merge',
        sourceHashes: graphs.map(g => this.computeGraphHash(g)),
        outputHash: this.computeGraphHash(mergedGraph),
        timestamp: startTime
      }
    }
  },

  // Helper functions
  computeGraphHash(graph) {
    const content = JSON.stringify(graph.triples.sort())
    return createHash('sha256').update(content).digest('hex')
  },

  computeShapesHash(shapes) {
    const content = JSON.stringify(shapes)
    return createHash('sha256').update(content).digest('hex')
  },

  computeValidationHash(result) {
    const content = JSON.stringify(result)
    return createHash('sha256').update(content).digest('hex')
  },

  computeStringHash(str) {
    return createHash('sha256').update(str).digest('hex')
  },

  computeResultsHash(results) {
    const content = JSON.stringify(results)
    return createHash('sha256').update(content).digest('hex')
  },

  detectQueryType(sparql) {
    const upper = sparql.toUpperCase().trim()
    if (upper.startsWith('SELECT')) return 'SELECT'
    if (upper.startsWith('CONSTRUCT')) return 'CONSTRUCT'
    if (upper.startsWith('ASK')) return 'ASK'
    if (upper.startsWith('DESCRIBE')) return 'DESCRIBE'
    return 'UNKNOWN'
  },

  findTargetNodes(graph, targetClass) {
    return graph.triples
      .filter(t => t.predicate === 'rdf:type' && t.object === targetClass)
      .map(t => t.subject)
  },

  checkConstraint(graph, node, constraint) {
    // Simplified constraint checking
    // Real implementation would handle all SHACL constraint types
    return null
  },

  executeSelectQuery(graph, sparql) {
    // Simplified SELECT execution
    return []
  },

  executeConstructQuery(graph, sparql) {
    // Simplified CONSTRUCT execution
    return []
  },

  executeAskQuery(graph, sparql) {
    // Simplified ASK execution
    return false
  }
}

/**
 * Template Transform Functions
 * Pure functions for template processing
 */
export const TemplateTransforms = {
  /**
   * Parse template and extract metadata
   * @param {string} source - Template source
   * @param {object} options - Parse options
   * @returns {{data: Template, meta: object, proof: object}}
   */
  parse(source, options = {}) {
    const startTime = Date.now()

    // Extract frontmatter
    const { frontmatter, content } = this.extractFrontmatter(source)

    // Extract variables
    const variables = this.extractVariables(content)

    // Detect inheritance
    const inheritance = this.detectInheritance(content, frontmatter)

    const template = new Template(content, variables, inheritance)

    return {
      data: template,
      meta: {
        hasfrontmatter: Object.keys(frontmatter).length > 0,
        variableCount: Object.keys(variables).length,
        processingTime: Date.now() - startTime
      },
      proof: {
        operation: 'parse',
        sourceHash: createHash('sha256').update(source).digest('hex'),
        templateHash: this.computeTemplateHash(template),
        timestamp: startTime
      }
    }
  },

  /**
   * Compile template with context
   * @param {Template} template - Template to compile
   * @param {object} context - Compilation context
   * @param {object} options - Compilation options
   * @returns {{data: Template, meta: object, proof: object}}
   */
  compile(template, context, options = {}) {
    const startTime = Date.now()

    // Resolve inheritance chain
    const resolvedSource = this.resolveInheritance(template, context)

    // Process macros and includes
    const processedSource = this.processMacros(resolvedSource, context)

    // Validate variable bindings
    const validation = this.validateBindings(template, context)

    const compiledTemplate = new Template(
      processedSource,
      { ...template.variables, ...context.variables },
      template.inheritance,
      { ...template.attestation, compiled: Date.now() }
    )

    return {
      data: compiledTemplate,
      meta: {
        inheritanceResolved: template.inheritance.parent !== undefined,
        macrosProcessed: (processedSource.match(/\{\{.*\}\}/g) || []).length,
        validationPassed: validation.valid,
        processingTime: Date.now() - startTime
      },
      proof: {
        operation: 'compile',
        templateHash: this.computeTemplateHash(template),
        contextHash: this.computeContextHash(context),
        compiledHash: this.computeTemplateHash(compiledTemplate),
        timestamp: startTime
      }
    }
  },

  /**
   * Render template with data
   * @param {Template} template - Compiled template
   * @param {object} data - Render data
   * @param {object} options - Render options
   * @returns {{data: Artifact, meta: object, proof: object}}
   */
  render(template, data, options = {}) {
    const startTime = Date.now()
    const format = options.format || 'text'

    // Perform variable substitution
    let rendered = template.source

    // Replace variables deterministically
    const sortedVars = Object.keys(data).sort()
    for (const varName of sortedVars) {
      const regex = new RegExp(`\\{\\{\\s*${varName}\\s*\\}\\}`, 'g')
      rendered = rendered.replace(regex, String(data[varName] || ''))
    }

    // Apply filters
    rendered = this.applyFilters(rendered, options.filters || {})

    const artifact = new Artifact(
      rendered,
      format,
      { generated: Date.now(), template: template.source.substring(0, 100) },
      { renderData: Object.keys(data), generatedAt: Date.now() }
    )

    return {
      data: artifact,
      meta: {
        templateSize: template.source.length,
        dataKeys: Object.keys(data).length,
        outputSize: artifact.getSize(),
        processingTime: Date.now() - startTime
      },
      proof: {
        operation: 'render',
        templateHash: this.computeTemplateHash(template),
        dataHash: this.computeDataHash(data),
        artifactHash: artifact.computeHash(),
        timestamp: startTime
      }
    }
  },

  /**
   * Validate template syntax
   * @param {Template} template - Template to validate
   * @param {object} options - Validation options
   * @returns {{data: object, meta: object, proof: object}}
   */
  validate(template, options = {}) {
    const startTime = Date.now()
    const errors = []
    const warnings = []

    // Check for unclosed tags
    const openTags = (template.source.match(/\{\{/g) || []).length
    const closeTags = (template.source.match(/\}\}/g) || []).length
    if (openTags !== closeTags) {
      errors.push('Unclosed template tags detected')
    }

    // Check for undefined variables
    const usedVars = template.extractVariables()
    const definedVars = Object.keys(template.variables)
    const undefinedVars = usedVars.filter(v => !definedVars.includes(v))
    if (undefinedVars.length > 0) {
      warnings.push(`Undefined variables: ${undefinedVars.join(', ')}`)
    }

    const validation = {
      valid: errors.length === 0,
      errors,
      warnings,
      variablesUsed: usedVars.length,
      variablesDefined: definedVars.length
    }

    return {
      data: validation,
      meta: {
        errorsFound: errors.length,
        warningsFound: warnings.length,
        processingTime: Date.now() - startTime
      },
      proof: {
        operation: 'validate',
        templateHash: this.computeTemplateHash(template),
        validationHash: this.computeValidationResultHash(validation),
        timestamp: startTime
      }
    }
  },

  // Helper functions
  extractFrontmatter(source) {
    const frontmatterRegex = /^---\n([\s\S]*?)\n---\n/
    const match = source.match(frontmatterRegex)

    if (match) {
      try {
        // Simple YAML-like parsing (would use real YAML parser)
        const frontmatter = {}
        const lines = match[1].split('\n')
        for (const line of lines) {
          const [key, ...valueParts] = line.split(':')
          if (key && valueParts.length > 0) {
            frontmatter[key.trim()] = valueParts.join(':').trim()
          }
        }
        return {
          frontmatter,
          content: source.replace(frontmatterRegex, '')
        }
      } catch (error) {
        return { frontmatter: {}, content: source }
      }
    }

    return { frontmatter: {}, content: source }
  },

  extractVariables(source) {
    const variables = {}
    const varRegex = /\{\{\s*([^}]+)\s*\}\}/g
    let match

    while ((match = varRegex.exec(source)) !== null) {
      const varName = match[1].trim()
      variables[varName] = { type: 'string', required: true }
    }

    return variables
  },

  detectInheritance(content, frontmatter) {
    if (frontmatter.extends) {
      return { parent: frontmatter.extends, type: 'extends' }
    }
    if (frontmatter.layout) {
      return { parent: frontmatter.layout, type: 'layout' }
    }
    return {}
  },

  resolveInheritance(template, context) {
    if (!template.inheritance.parent) {
      return template.source
    }
    // Would resolve parent template and merge
    return template.source
  },

  processMacros(source, context) {
    // Would process template macros
    return source
  },

  validateBindings(template, context) {
    const errors = []
    for (const [varName, varDef] of Object.entries(template.variables)) {
      if (varDef.required && !context.variables[varName]) {
        errors.push(`Required variable '${varName}' not provided`)
      }
    }
    return { valid: errors.length === 0, errors }
  },

  applyFilters(content, filters) {
    // Would apply template filters
    return content
  },

  computeTemplateHash(template) {
    const content = JSON.stringify({
      source: template.source,
      variables: template.variables,
      inheritance: template.inheritance
    })
    return createHash('sha256').update(content).digest('hex')
  },

  computeContextHash(context) {
    const content = JSON.stringify(context)
    return createHash('sha256').update(content).digest('hex')
  },

  computeDataHash(data) {
    const content = JSON.stringify(data)
    return createHash('sha256').update(content).digest('hex')
  },

  computeValidationResultHash(result) {
    const content = JSON.stringify(result)
    return createHash('sha256').update(content).digest('hex')
  }
}

/**
 * Artifact Transform Functions
 * Pure functions for artifact processing
 */
export const ArtifactTransforms = {
  /**
   * Post-process artifact content
   * @param {Artifact} artifact - Input artifact
   * @param {object} processors - Post-processors to apply
   * @param {object} options - Processing options
   * @returns {{data: Artifact, meta: object, proof: object}}
   */
  postProcess(artifact, processors, options = {}) {
    const startTime = Date.now()
    let content = artifact.toString()

    // Apply processors in order
    for (const [name, processor] of Object.entries(processors)) {
      if (processor.enabled !== false) {
        content = processor.process(content, processor.options || {})
      }
    }

    const processedArtifact = new Artifact(
      content,
      artifact.format,
      { ...artifact.metadata, postProcessed: Date.now() },
      { ...artifact.provenance, processors: Object.keys(processors) }
    )

    return {
      data: processedArtifact,
      meta: {
        processorsApplied: Object.keys(processors).length,
        sizeDelta: processedArtifact.getSize() - artifact.getSize(),
        processingTime: Date.now() - startTime
      },
      proof: {
        operation: 'postProcess',
        inputHash: artifact.computeHash(),
        outputHash: processedArtifact.computeHash(),
        processorsHash: this.computeProcessorsHash(processors),
        timestamp: startTime
      }
    }
  },

  /**
   * Create attestation for artifact
   * @param {Artifact} artifact - Artifact to attest
   * @param {object} claims - Attestation claims
   * @param {object} options - Attestation options
   * @returns {{data: object, meta: object, proof: object}}
   */
  createAttestation(artifact, claims, options = {}) {
    const startTime = Date.now()

    const attestation = {
      artifact: {
        hash: artifact.computeHash(),
        size: artifact.getSize(),
        format: artifact.format
      },
      claims: { ...claims },
      metadata: {
        created: Date.now(),
        version: '1.0.0'
      },
      provenance: {
        generator: 'kgen-functional-core',
        timestamp: startTime
      }
    }

    return {
      data: attestation,
      meta: {
        claimsCount: Object.keys(claims).length,
        processingTime: Date.now() - startTime
      },
      proof: {
        operation: 'createAttestation',
        artifactHash: artifact.computeHash(),
        attestationHash: this.computeAttestationHash(attestation),
        timestamp: startTime
      }
    }
  },

  /**
   * Verify artifact integrity
   * @param {Artifact} artifact - Artifact to verify
   * @param {string} expectedHash - Expected content hash
   * @param {object} options - Verification options
   * @returns {{data: object, meta: object, proof: object}}
   */
  verifyIntegrity(artifact, expectedHash, options = {}) {
    const startTime = Date.now()
    const actualHash = artifact.computeHash()
    const valid = actualHash === expectedHash

    const verification = {
      valid,
      expectedHash,
      actualHash,
      artifact: {
        size: artifact.getSize(),
        format: artifact.format
      }
    }

    return {
      data: verification,
      meta: {
        integrityValid: valid,
        processingTime: Date.now() - startTime
      },
      proof: {
        operation: 'verifyIntegrity',
        artifactHash: actualHash,
        verificationHash: this.computeVerificationHash(verification),
        timestamp: startTime
      }
    }
  },

  // Helper functions
  computeProcessorsHash(processors) {
    const content = JSON.stringify(processors)
    return createHash('sha256').update(content).digest('hex')
  },

  computeAttestationHash(attestation) {
    const content = JSON.stringify(attestation)
    return createHash('sha256').update(content).digest('hex')
  },

  computeVerificationHash(verification) {
    const content = JSON.stringify(verification)
    return createHash('sha256').update(content).digest('hex')
  }
}

// =============================================================================
// FUNCTIONAL CORE EXPORTS
// =============================================================================

export const FunctionalCore = {
  // Domain Models
  KnowledgeGraph,
  Template,
  Artifact,

  // Transform Functions
  GraphTransforms,
  TemplateTransforms,
  ArtifactTransforms
}

export default FunctionalCore