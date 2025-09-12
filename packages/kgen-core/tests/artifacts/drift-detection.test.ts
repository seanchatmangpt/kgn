/**
 * Drift Detection Testing Suite
 * 
 * Comprehensive tests for detecting semantic drift in generated artifacts,
 * comparing baseline and generated outputs, and validating drift thresholds.
 */

import { describe, test, expect, beforeEach, afterEach } from 'vitest'
import crypto from 'crypto'
import fs from 'fs/promises'
import path from 'path'
import os from 'os'

/**
 * Drift Detection Core Tests
 */
describe('Artifact Drift Detection', () => {
  let tempDir: string
  let baselineDir: string
  let generatedDir: string

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgen-drift-test-'))
    baselineDir = path.join(tempDir, 'baseline')
    generatedDir = path.join(tempDir, 'generated')
    
    await fs.mkdir(baselineDir, { recursive: true })
    await fs.mkdir(generatedDir, { recursive: true })
  })

  afterEach(async () => {
    try {
      await fs.rm(tempDir, { recursive: true, force: true })
    } catch (error) {
      console.warn('Failed to cleanup temp directory:', error)
    }
  })

  test('should detect no drift when artifacts are identical', async () => {
    console.log('Testing drift detection with identical artifacts...')
    
    const identicalContent = `# Test Document

**Version:** 1.0.0
**Generated:** 2024-01-01T00:00:00.000Z

## Content
This is the baseline content for drift testing.

## Metadata
Hash: abc123def456
Size: 150 bytes`
    
    const baselinePath = path.join(baselineDir, 'identical.md')
    const generatedPath = path.join(generatedDir, 'identical.md')
    
    await fs.writeFile(baselinePath, identicalContent)
    await fs.writeFile(generatedPath, identicalContent)
    
    const driftResult = await detectArtifactDrift(baselinePath, generatedPath)
    
    expect(driftResult.hasDrift).toBe(false)
    expect(driftResult.driftScore).toBe(0)
    expect(driftResult.changes.length).toBe(0)
    expect(driftResult.severity).toBe('none')
    
    console.log('✓ No drift detected for identical artifacts')
  })

  test('should detect minor drift in content changes', async () => {
    console.log('Testing minor drift detection...')
    
    const baselineContent = `# API Documentation

**Version:** 1.0.0
**Last Updated:** 2024-01-01

## Endpoints
- GET /users
- POST /users
- PUT /users/{id}
- DELETE /users/{id}

## Authentication
Use Bearer tokens for authentication.`
    
    const generatedContent = `# API Documentation

**Version:** 1.0.1
**Last Updated:** 2024-01-02

## Endpoints
- GET /users
- POST /users
- PUT /users/{id}
- DELETE /users/{id}

## Authentication
Use Bearer tokens for authentication.`
    
    const baselinePath = path.join(baselineDir, 'minor-drift.md')
    const generatedPath = path.join(generatedDir, 'minor-drift.md')
    
    await fs.writeFile(baselinePath, baselineContent)
    await fs.writeFile(generatedPath, generatedContent)
    
    const driftResult = await detectArtifactDrift(baselinePath, generatedPath)
    
    expect(driftResult.hasDrift).toBe(true)
    expect(driftResult.driftScore).toBeGreaterThan(0)
    expect(driftResult.driftScore).toBeLessThan(25) // Minor drift threshold
    expect(driftResult.changes.length).toBe(2) // Version and date changes
    expect(driftResult.severity).toBe('minor')
    expect(driftResult.changes[0].type).toBe('content_change')
    
    console.log(`✓ Minor drift detected with score: ${driftResult.driftScore}`)
  })

  test('should detect major drift in structural changes', async () => {
    console.log('Testing major drift detection...')
    
    const baselineContent = `{
  "name": "test-api",
  "version": "1.0.0",
  "endpoints": [
    {
      "path": "/users",
      "method": "GET"
    }
  ]
}`
    
    const generatedContent = `{
  "name": "test-api-v2",
  "version": "2.0.0",
  "endpoints": [
    {
      "path": "/users",
      "method": "GET"
    },
    {
      "path": "/users",
      "method": "POST"
    },
    {
      "path": "/organizations",
      "method": "GET"
    }
  ],
  "authentication": {
    "type": "oauth2",
    "scopes": ["read", "write"]
  }
}`
    
    const baselinePath = path.join(baselineDir, 'major-drift.json')
    const generatedPath = path.join(generatedDir, 'major-drift.json')
    
    await fs.writeFile(baselinePath, baselineContent)
    await fs.writeFile(generatedPath, generatedContent)
    
    const driftResult = await detectArtifactDrift(baselinePath, generatedPath)
    
    expect(driftResult.hasDrift).toBe(true)
    expect(driftResult.driftScore).toBeGreaterThan(50) // Major drift threshold
    expect(driftResult.changes.length).toBeGreaterThan(3) // Multiple changes
    expect(driftResult.severity).toBe('major')
    expect(driftResult.changes.some(c => c.type === 'structural_change')).toBe(true)
    
    console.log(`✓ Major drift detected with score: ${driftResult.driftScore}`)
  })

  test('should detect critical drift when artifacts are completely different', async () => {
    console.log('Testing critical drift detection...')
    
    const baselineContent = `# User Guide

This is a user guide for the application.

## Getting Started
1. Install the application
2. Configure settings
3. Start using`
    
    const generatedContent = `<?xml version="1.0"?>
<configuration>
  <database>
    <host>localhost</host>
    <port>5432</port>
  </database>
  <logging>
    <level>DEBUG</level>
  </logging>
</configuration>`
    
    const baselinePath = path.join(baselineDir, 'critical-drift.md')
    const generatedPath = path.join(generatedDir, 'critical-drift.xml')
    
    await fs.writeFile(baselinePath, baselineContent)
    await fs.writeFile(generatedPath, generatedContent)
    
    const driftResult = await detectArtifactDrift(baselinePath, generatedPath)
    
    expect(driftResult.hasDrift).toBe(true)
    expect(driftResult.driftScore).toBeGreaterThan(90) // Critical drift threshold
    expect(driftResult.severity).toBe('critical')
    expect(driftResult.changes.some(c => c.type === 'format_change')).toBe(true)
    expect(driftResult.changes.some(c => c.type === 'complete_rewrite')).toBe(true)
    
    console.log(`✓ Critical drift detected with score: ${driftResult.driftScore}`)
  })

  test('should analyze semantic drift in code artifacts', async () => {
    console.log('Testing semantic drift in code artifacts...')
    
    const baselineCode = `class UserService {
  constructor(database) {
    this.db = database;
  }
  
  async getUser(id) {
    return await this.db.users.findById(id);
  }
  
  async createUser(userData) {
    return await this.db.users.create(userData);
  }
}`
    
    const generatedCode = `class UserService {
  constructor(database, logger) {
    this.db = database;
    this.logger = logger;
  }
  
  async getUser(id) {
    this.logger.info('Getting user', { id });
    return await this.db.users.findById(id);
  }
  
  async createUser(userData) {
    this.logger.info('Creating user', { userData });
    const user = await this.db.users.create(userData);
    this.logger.info('User created', { userId: user.id });
    return user;
  }
  
  async updateUser(id, userData) {
    this.logger.info('Updating user', { id, userData });
    return await this.db.users.update(id, userData);
  }
}`
    
    const baselinePath = path.join(baselineDir, 'user-service.js')
    const generatedPath = path.join(generatedDir, 'user-service.js')
    
    await fs.writeFile(baselinePath, baselineCode)
    await fs.writeFile(generatedPath, generatedCode)
    
    const driftResult = await detectSemanticDrift(baselinePath, generatedPath)
    
    expect(driftResult.hasDrift).toBe(true)
    expect(driftResult.semanticChanges.length).toBeGreaterThan(0)
    expect(driftResult.semanticChanges.some(c => c.type === 'method_added')).toBe(true)
    expect(driftResult.semanticChanges.some(c => c.type === 'parameter_added')).toBe(true)
    expect(driftResult.semanticChanges.some(c => c.type === 'logging_added')).toBe(true)
    expect(driftResult.backwardCompatible).toBe(true) // Additions are usually backward compatible
    
    console.log(`✓ Semantic drift detected: ${driftResult.semanticChanges.length} changes`)
  })

  test('should compare multiple artifacts for batch drift analysis', async () => {
    console.log('Testing batch drift analysis...')
    
    const artifacts = [
      {
        name: 'config.json',
        baseline: '{ "version": "1.0.0", "debug": false }',
        generated: '{ "version": "1.0.1", "debug": true }'
      },
      {
        name: 'readme.md',
        baseline: '# Project\nVersion 1.0.0',
        generated: '# Project\nVersion 1.0.1\n\n## New Features\n- Added logging'
      },
      {
        name: 'schema.sql',
        baseline: 'CREATE TABLE users (id INT, name VARCHAR(255));',
        generated: 'CREATE TABLE users (id INT, name VARCHAR(255), email VARCHAR(255));'
      }
    ]
    
    const batchResults = []
    
    for (const artifact of artifacts) {
      const baselinePath = path.join(baselineDir, artifact.name)
      const generatedPath = path.join(generatedDir, artifact.name)
      
      await fs.writeFile(baselinePath, artifact.baseline)
      await fs.writeFile(generatedPath, artifact.generated)
      
      const driftResult = await detectArtifactDrift(baselinePath, generatedPath)
      batchResults.push({
        artifact: artifact.name,
        ...driftResult
      })
    }
    
    const batchAnalysis = analyzeBatchDrift(batchResults)
    
    expect(batchResults.length).toBe(3)
    expect(batchResults.every(r => r.hasDrift)).toBe(true)
    expect(batchAnalysis.averageDriftScore).toBeGreaterThan(0)
    expect(batchAnalysis.maxDriftScore).toBeGreaterThan(batchAnalysis.averageDriftScore)
    expect(batchAnalysis.driftDistribution.minor).toBeGreaterThan(0)
    
    console.log(`✓ Batch drift analysis: avg=${batchAnalysis.averageDriftScore.toFixed(1)}, max=${batchAnalysis.maxDriftScore.toFixed(1)}`)
  })

  test('should generate drift reports with recommendations', async () => {
    console.log('Testing drift report generation...')
    
    const baselineContent = `openapi: 3.0.0
info:
  title: API
  version: 1.0.0
paths:
  /users:
    get:
      responses:
        200:
          description: Success`
    
    const generatedContent = `openapi: 3.0.0
info:
  title: Enhanced API
  version: 2.0.0
  description: New and improved API
paths:
  /users:
    get:
      parameters:
        - name: limit
          in: query
          schema:
            type: integer
      responses:
        200:
          description: Success
        400:
          description: Bad Request
  /organizations:
    get:
      responses:
        200:
          description: Success`
    
    const baselinePath = path.join(baselineDir, 'api-spec.yml')
    const generatedPath = path.join(generatedDir, 'api-spec.yml')
    
    await fs.writeFile(baselinePath, baselineContent)
    await fs.writeFile(generatedPath, generatedContent)
    
    const driftResult = await detectArtifactDrift(baselinePath, generatedPath)
    const driftReport = await generateDriftReport(driftResult, {
      baselinePath,
      generatedPath,
      includeRecommendations: true,
      format: 'detailed'
    })
    
    expect(driftReport.summary.hasDrift).toBe(true)
    expect(driftReport.summary.severity).toBeDefined()
    expect(driftReport.changes.length).toBeGreaterThan(0)
    expect(driftReport.recommendations.length).toBeGreaterThan(0)
    expect(driftReport.metadata.timestamp).toBeDefined()
    expect(driftReport.metadata.baselineHash).toBeDefined()
    expect(driftReport.metadata.generatedHash).toBeDefined()
    
    // Verify report contains actionable recommendations
    expect(driftReport.recommendations.some(r => r.action === 'review')).toBe(true)
    expect(driftReport.recommendations.some(r => r.priority === 'high')).toBe(true)
    
    console.log(`✓ Generated drift report with ${driftReport.changes.length} changes and ${driftReport.recommendations.length} recommendations`)
  })
})

/**
 * Drift Threshold Configuration Tests
 */
describe('Drift Threshold Configuration', () => {
  test('should respect custom drift thresholds', async () => {
    console.log('Testing custom drift thresholds...')
    
    const baselineContent = 'Version: 1.0.0\nFeatures: basic'
    const generatedContent = 'Version: 1.1.0\nFeatures: basic, advanced'
    
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'threshold-test-'))
    const baselinePath = path.join(tempDir, 'baseline.txt')
    const generatedPath = path.join(tempDir, 'generated.txt')
    
    await fs.writeFile(baselinePath, baselineContent)
    await fs.writeFile(generatedPath, generatedContent)
    
    try {
      // Test with strict thresholds
      const strictResult = await detectArtifactDrift(baselinePath, generatedPath, {
        thresholds: {
          minor: 5,
          major: 15,
          critical: 25
        }
      })
      
      // Test with lenient thresholds
      const lenientResult = await detectArtifactDrift(baselinePath, generatedPath, {
        thresholds: {
          minor: 50,
          major: 75,
          critical: 90
        }
      })
      
      expect(strictResult.severity).not.toBe(lenientResult.severity)
      expect(strictResult.driftScore).toBe(lenientResult.driftScore) // Same score, different interpretation
      
      console.log(`✓ Threshold configuration: strict=${strictResult.severity}, lenient=${lenientResult.severity}`)
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true })
    }
  })

  test('should handle different file types with appropriate sensitivity', async () => {
    console.log('Testing file-type specific drift sensitivity...')
    
    const testFiles = [
      {
        name: 'config.json',
        baseline: '{ "timeout": 5000 }',
        generated: '{ "timeout": 6000 }',
        expectedSensitivity: 'high'
      },
      {
        name: 'readme.md',
        baseline: '# Project\nDescription here',
        generated: '# Project\nUpdated description here',
        expectedSensitivity: 'medium'
      },
      {
        name: 'comments.txt',
        baseline: '// Old comment',
        generated: '// New comment',
        expectedSensitivity: 'low'
      }
    ]
    
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sensitivity-test-'))
    
    try {
      const results = []
      
      for (const testFile of testFiles) {
        const baselinePath = path.join(tempDir, `baseline-${testFile.name}`)
        const generatedPath = path.join(tempDir, `generated-${testFile.name}`)
        
        await fs.writeFile(baselinePath, testFile.baseline)
        await fs.writeFile(generatedPath, testFile.generated)
        
        const driftResult = await detectArtifactDrift(baselinePath, generatedPath)
        results.push({
          fileName: testFile.name,
          driftScore: driftResult.driftScore,
          severity: driftResult.severity,
          expectedSensitivity: testFile.expectedSensitivity
        })
      }
      
      // Config files should be more sensitive to changes
      const configResult = results.find(r => r.fileName === 'config.json')
      const readmeResult = results.find(r => r.fileName === 'readme.md')
      const commentResult = results.find(r => r.fileName === 'comments.txt')
      
      expect(configResult.driftScore).toBeGreaterThan(readmeResult.driftScore)
      expect(readmeResult.driftScore).toBeGreaterThan(commentResult.driftScore)
      
      console.log('✓ File-type specific sensitivity working correctly')
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true })
    }
  })
})

/**
 * Utility Functions for Drift Detection Testing
 */

interface DriftChange {
  type: 'content_change' | 'structural_change' | 'format_change' | 'complete_rewrite'
  description: string
  location?: { line: number; column: number }
  severity: 'low' | 'medium' | 'high'
}

interface DriftDetectionResult {
  hasDrift: boolean
  driftScore: number
  severity: 'none' | 'minor' | 'major' | 'critical'
  changes: DriftChange[]
  baselineHash: string
  generatedHash: string
}

interface DriftDetectionOptions {
  thresholds?: {
    minor: number
    major: number
    critical: number
  }
  ignoreWhitespace?: boolean
  ignoreComments?: boolean
}

async function detectArtifactDrift(
  baselinePath: string,
  generatedPath: string,
  options: DriftDetectionOptions = {}
): Promise<DriftDetectionResult> {
  const defaultThresholds = {
    minor: 25,
    major: 60,
    critical: 85
  }
  
  const thresholds = { ...defaultThresholds, ...options.thresholds }
  
  const baselineContent = await fs.readFile(baselinePath, 'utf8')
  const generatedContent = await fs.readFile(generatedPath, 'utf8')
  
  const baselineHash = crypto.createHash('sha256').update(baselineContent).digest('hex')
  const generatedHash = crypto.createHash('sha256').update(generatedContent).digest('hex')
  
  // If hashes are identical, no drift
  if (baselineHash === generatedHash) {
    return {
      hasDrift: false,
      driftScore: 0,
      severity: 'none',
      changes: [],
      baselineHash,
      generatedHash
    }
  }
  
  const changes = analyzeChanges(baselineContent, generatedContent, options)
  const driftScore = calculateDriftScore(baselineContent, generatedContent, changes)
  
  let severity: DriftDetectionResult['severity'] = 'none'
  if (driftScore >= thresholds.critical) {
    severity = 'critical'
  } else if (driftScore >= thresholds.major) {
    severity = 'major'
  } else if (driftScore >= thresholds.minor) {
    severity = 'minor'
  }
  
  return {
    hasDrift: driftScore > 0,
    driftScore,
    severity,
    changes,
    baselineHash,
    generatedHash
  }
}

function analyzeChanges(
  baseline: string,
  generated: string,
  options: DriftDetectionOptions
): DriftChange[] {
  const changes: DriftChange[] = []
  
  const baselineLines = baseline.split('\n')
  const generatedLines = generated.split('\n')
  
  // Simple line-by-line comparison
  const maxLines = Math.max(baselineLines.length, generatedLines.length)
  
  for (let i = 0; i < maxLines; i++) {
    const baselineLine = baselineLines[i] || ''
    const generatedLine = generatedLines[i] || ''
    
    if (baselineLine !== generatedLine) {
      let changeType: DriftChange['type'] = 'content_change'
      let severity: DriftChange['severity'] = 'medium'
      
      // Detect different types of changes
      if (baselineLine === '' && generatedLine !== '') {
        changeType = 'structural_change'
        severity = 'high'
      } else if (baselineLine !== '' && generatedLine === '') {
        changeType = 'structural_change'
        severity = 'high'
      } else if (baselineLine.trim() === generatedLine.trim()) {
        severity = 'low' // Just whitespace change
      }
      
      changes.push({
        type: changeType,
        description: `Line ${i + 1}: "${baselineLine}" → "${generatedLine}"`,
        location: { line: i + 1, column: 1 },
        severity
      })
    }
  }
  
  // Detect format changes
  const baselineExt = path.extname(baseline).toLowerCase()
  const generatedExt = path.extname(generated).toLowerCase()
  
  if (baselineExt !== generatedExt) {
    changes.push({
      type: 'format_change',
      description: `File format changed from ${baselineExt} to ${generatedExt}`,
      severity: 'high'
    })
  }
  
  return changes
}

function calculateDriftScore(
  baseline: string,
  generated: string,
  changes: DriftChange[]
): number {
  if (changes.length === 0) return 0
  
  const baselineLength = baseline.length
  const generatedLength = generated.length
  
  // Calculate Levenshtein distance approximation
  const maxLength = Math.max(baselineLength, generatedLength)
  const lengthDifference = Math.abs(baselineLength - generatedLength)
  
  // Base score from length difference
  let score = (lengthDifference / maxLength) * 100
  
  // Add scores from changes
  changes.forEach(change => {
    switch (change.severity) {
      case 'high':
        score += 15
        break
      case 'medium':
        score += 8
        break
      case 'low':
        score += 3
        break
    }
  })
  
  // Special scoring for complete rewrites
  const commonChars = countCommonCharacters(baseline, generated)
  const similarity = commonChars / maxLength
  
  if (similarity < 0.3) {
    score += 50 // Major penalty for complete rewrites
  }
  
  return Math.min(score, 100) // Cap at 100
}

function countCommonCharacters(str1: string, str2: string): number {
  const set1 = new Set(str1.split(''))
  const set2 = new Set(str2.split(''))
  
  let common = 0
  for (const char of set1) {
    if (set2.has(char)) {
      common++
    }
  }
  
  return common
}

interface SemanticChange {
  type: 'method_added' | 'method_removed' | 'parameter_added' | 'parameter_removed' | 'logging_added' | 'dependency_changed'
  description: string
  impact: 'breaking' | 'non-breaking' | 'enhancement'
}

interface SemanticDriftResult {
  hasDrift: boolean
  semanticChanges: SemanticChange[]
  backwardCompatible: boolean
  majorVersion: boolean
}

async function detectSemanticDrift(
  baselinePath: string,
  generatedPath: string
): Promise<SemanticDriftResult> {
  const baselineContent = await fs.readFile(baselinePath, 'utf8')
  const generatedContent = await fs.readFile(generatedPath, 'utf8')
  
  const changes: SemanticChange[] = []
  
  // Simple semantic analysis for JavaScript/TypeScript
  const baselineMethods = extractMethods(baselineContent)
  const generatedMethods = extractMethods(generatedContent)
  
  // Find added methods
  generatedMethods.forEach(method => {
    if (!baselineMethods.includes(method)) {
      changes.push({
        type: 'method_added',
        description: `Added method: ${method}`,
        impact: 'enhancement'
      })
    }
  })
  
  // Find removed methods
  baselineMethods.forEach(method => {
    if (!generatedMethods.includes(method)) {
      changes.push({
        type: 'method_removed',
        description: `Removed method: ${method}`,
        impact: 'breaking'
      })
    }
  })
  
  // Check for logging additions
  if (generatedContent.includes('logger') && !baselineContent.includes('logger')) {
    changes.push({
      type: 'logging_added',
      description: 'Added logging functionality',
      impact: 'enhancement'
    })
  }
  
  // Check for parameter changes
  const baselineParams = extractConstructorParams(baselineContent)
  const generatedParams = extractConstructorParams(generatedContent)
  
  if (generatedParams.length > baselineParams.length) {
    changes.push({
      type: 'parameter_added',
      description: `Added constructor parameters: ${generatedParams.length - baselineParams.length}`,
      impact: 'non-breaking' // Usually backward compatible if optional
    })
  }
  
  const breakingChanges = changes.filter(c => c.impact === 'breaking')
  const backwardCompatible = breakingChanges.length === 0
  const majorVersion = !backwardCompatible
  
  return {
    hasDrift: changes.length > 0,
    semanticChanges: changes,
    backwardCompatible,
    majorVersion
  }
}

function extractMethods(content: string): string[] {
  const methodRegex = /(async\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*\([^)]*\)\s*\{/g
  const methods: string[] = []
  let match
  
  while ((match = methodRegex.exec(content)) !== null) {
    methods.push(match[2])
  }
  
  return methods
}

function extractConstructorParams(content: string): string[] {
  const constructorRegex = /constructor\s*\(([^)]*)\)/
  const match = content.match(constructorRegex)
  
  if (!match || !match[1]) return []
  
  return match[1]
    .split(',')
    .map(param => param.trim())
    .filter(param => param.length > 0)
}

interface BatchDriftAnalysis {
  totalArtifacts: number
  artifactsWithDrift: number
  averageDriftScore: number
  maxDriftScore: number
  driftDistribution: {
    none: number
    minor: number
    major: number
    critical: number
  }
}

function analyzeBatchDrift(results: Array<{ artifact: string } & DriftDetectionResult>): BatchDriftAnalysis {
  const totalArtifacts = results.length
  const artifactsWithDrift = results.filter(r => r.hasDrift).length
  
  const driftScores = results.map(r => r.driftScore)
  const averageDriftScore = driftScores.reduce((sum, score) => sum + score, 0) / totalArtifacts
  const maxDriftScore = Math.max(...driftScores)
  
  const driftDistribution = {
    none: results.filter(r => r.severity === 'none').length,
    minor: results.filter(r => r.severity === 'minor').length,
    major: results.filter(r => r.severity === 'major').length,
    critical: results.filter(r => r.severity === 'critical').length
  }
  
  return {
    totalArtifacts,
    artifactsWithDrift,
    averageDriftScore,
    maxDriftScore,
    driftDistribution
  }
}

interface DriftReportOptions {
  baselinePath: string
  generatedPath: string
  includeRecommendations: boolean
  format: 'summary' | 'detailed'
}

interface DriftReport {
  summary: {
    hasDrift: boolean
    driftScore: number
    severity: string
    changeCount: number
  }
  changes: DriftChange[]
  recommendations: Array<{
    action: string
    description: string
    priority: 'low' | 'medium' | 'high'
  }>
  metadata: {
    timestamp: string
    baselineHash: string
    generatedHash: string
    baselinePath: string
    generatedPath: string
  }
}

async function generateDriftReport(
  driftResult: DriftDetectionResult,
  options: DriftReportOptions
): Promise<DriftReport> {
  const recommendations: DriftReport['recommendations'] = []
  
  if (driftResult.severity === 'critical') {
    recommendations.push({
      action: 'review',
      description: 'Critical drift detected - immediate review required',
      priority: 'high'
    })
    recommendations.push({
      action: 'validate',
      description: 'Validate that changes are intentional and correct',
      priority: 'high'
    })
  } else if (driftResult.severity === 'major') {
    recommendations.push({
      action: 'review',
      description: 'Significant changes detected - review recommended',
      priority: 'medium'
    })
  } else if (driftResult.severity === 'minor') {
    recommendations.push({
      action: 'monitor',
      description: 'Minor changes detected - monitor for patterns',
      priority: 'low'
    })
  }
  
  if (driftResult.changes.some(c => c.type === 'structural_change')) {
    recommendations.push({
      action: 'test',
      description: 'Structural changes detected - run comprehensive tests',
      priority: 'high'
    })
  }
  
  return {
    summary: {
      hasDrift: driftResult.hasDrift,
      driftScore: driftResult.driftScore,
      severity: driftResult.severity,
      changeCount: driftResult.changes.length
    },
    changes: driftResult.changes,
    recommendations,
    metadata: {
      timestamp: new Date().toISOString(),
      baselineHash: driftResult.baselineHash,
      generatedHash: driftResult.generatedHash,
      baselinePath: options.baselinePath,
      generatedPath: options.generatedPath
    }
  }
}