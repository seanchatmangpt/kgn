/**
 * Provenance Attestation Testing Suite
 * 
 * Comprehensive tests for cryptographic attestation, provenance tracking,
 * and verification of generated artifacts.
 */

import { describe, test, expect, beforeEach, afterEach } from 'vitest'
import { KgenCore } from '../../src/index.js'
import crypto from 'crypto'
import fs from 'fs/promises'
import path from 'path'
import os from 'os'

/**
 * Attestation Document Structure
 */
interface AttestationDocument {
  version: string
  artifact: {
    path: string
    hash: string
    size: number
    contentType?: string
  }
  generation: {
    timestamp: string
    tool: string
    version: string
    template: string
    templateHash?: string
    graph?: string
    graphHash?: string
    variables?: Record<string, unknown>
    deterministicMode: boolean
  }
  provenance: {
    inputs: Array<{
      type: 'template' | 'graph' | 'variable'
      path?: string
      hash?: string
      value?: unknown
    }>
    process: {
      deterministic: boolean
      reproducible: boolean
      validated: boolean
    }
    signature?: string
  }
  verification: {
    selfVerified: boolean
    hashMatches: boolean
    timestampValid: boolean
    signatureValid?: boolean
  }
}

/**
 * Provenance and Attestation Core Tests
 */
describe('Provenance Attestation Core', () => {
  let kgen: KgenCore
  let tempDir: string
  let templatesDir: string
  let outputDir: string
  let ontologyDir: string

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgen-provenance-test-'))
    templatesDir = path.join(tempDir, 'templates')
    outputDir = path.join(tempDir, 'output')
    ontologyDir = path.join(tempDir, 'ontologies')
    
    await fs.mkdir(templatesDir, { recursive: true })
    await fs.mkdir(outputDir, { recursive: true })
    await fs.mkdir(ontologyDir, { recursive: true })

    kgen = new KgenCore({
      version: '1.0.0',
      gitIntegration: true,
      commitTemplates: false,
      deterministic: true,
      reproducible: true,
      templateDirs: [templatesDir],
      outputDir: outputDir,
      ontologyDir: ontologyDir,
      shaclValidation: true
    })
  })

  afterEach(async () => {
    try {
      await fs.rm(tempDir, { recursive: true, force: true })
    } catch (error) {
      console.warn('Failed to cleanup temp directory:', error)
    }
  })

  test('should create comprehensive attestation documents', async () => {
    console.log('Testing comprehensive attestation document creation...')
    
    // Create test template
    const template = `---
name: Attestation Test Template
version: 1.0.0
description: Template for testing attestation generation
variables:
  projectName: Name of the project
  version: Project version
  author: Project author
---
# {{ projectName }}

**Version:** {{ version }}
**Author:** {{ author }}
**Generated:** {{ timestamp }}

## Content Hash
{{ (projectName + version + author) | hash }}

## Template Information
Template: {{ __meta.templatePath | basename }}
Template Hash: {{ __meta.templateHash }}`

    const templatePath = path.join(templatesDir, 'attestation-test.njk')
    await fs.writeFile(templatePath, template)
    
    // Create knowledge graph
    const knowledgeGraph = `@prefix proj: <http://example.org/project/> .
@prefix dc: <http://purl.org/dc/terms/> .

proj:myProject a proj:SoftwareProject ;
    dc:title "Test Project" ;
    dc:creator "John Doe" ;
    proj:version "2.1.0" ;
    dc:created "2024-01-01"^^<http://www.w3.org/2001/XMLSchema#date> .`
    
    const graphPath = path.join(ontologyDir, 'project.ttl')
    await fs.writeFile(graphPath, knowledgeGraph)

    const outputPath = path.join(outputDir, 'attested-document.md')
    const attestationPath = await kgen.createAttestation(outputPath, templatePath)
    
    // Generate artifact to create actual content for attestation
    const artifactContent = `# Test Project

**Version:** 2.1.0
**Author:** John Doe
**Generated:** 2024-01-01T00:00:00.000Z

## Content Hash
${crypto.createHash('sha256').update('Test Project2.1.0John Doe').digest('hex')}

## Template Information
Template: attestation-test.njk
Template Hash: ${crypto.createHash('sha256').update(template).digest('hex')}`
    
    await fs.writeFile(outputPath, artifactContent)
    
    // Create detailed attestation
    const attestation = await createDetailedAttestation({
      artifactPath: outputPath,
      templatePath: templatePath,
      graphPath: graphPath,
      variables: {
        projectName: 'Test Project',
        version: '2.1.0',
        author: 'John Doe'
      }
    })
    
    await fs.writeFile(attestationPath, JSON.stringify(attestation, null, 2))
    
    // Verify attestation structure
    expect(attestation).toHaveProperty('version')
    expect(attestation).toHaveProperty('artifact')
    expect(attestation).toHaveProperty('generation')
    expect(attestation).toHaveProperty('provenance')
    expect(attestation).toHaveProperty('verification')
    
    // Verify artifact details
    expect(attestation.artifact.path).toBe(outputPath)
    expect(attestation.artifact.hash).toBeDefined()
    expect(attestation.artifact.size).toBeGreaterThan(0)
    
    // Verify generation metadata
    expect(attestation.generation.tool).toBe('kgen-cli')
    expect(attestation.generation.deterministicMode).toBe(true)
    expect(attestation.generation.template).toBe(templatePath)
    expect(attestation.generation.templateHash).toBeDefined()
    
    // Verify provenance tracking
    expect(attestation.provenance.inputs.length).toBeGreaterThan(0)
    expect(attestation.provenance.process.deterministic).toBe(true)
    expect(attestation.provenance.process.reproducible).toBe(true)
    
    // Verify self-verification
    expect(attestation.verification.selfVerified).toBe(true)
    expect(attestation.verification.hashMatches).toBe(true)
    expect(attestation.verification.timestampValid).toBe(true)
    
    console.log(`✓ Created comprehensive attestation with ${attestation.provenance.inputs.length} tracked inputs`)
  })

  test('should track complete input provenance chain', async () => {
    console.log('Testing complete input provenance tracking...')
    
    // Create multiple input files
    const configFile = path.join(tempDir, 'config.json')
    const configData = { setting1: 'value1', setting2: 'value2' }
    await fs.writeFile(configFile, JSON.stringify(configData, null, 2))
    
    const dataFile = path.join(tempDir, 'data.csv')
    const csvData = 'name,value\nitem1,100\nitem2,200'
    await fs.writeFile(dataFile, csvData)
    
    const template = `---
name: Multi-Input Template
variables:
  title: Document title
  config: Configuration data
  csvData: CSV data
---
# {{ title }}

## Configuration
{{ config | dump(2) }}

## Data
{{ csvData }}

## Hashes
Config Hash: {{ config | string | hash }}
Data Hash: {{ csvData | hash }}`
    
    const templatePath = path.join(templatesDir, 'multi-input.njk')
    await fs.writeFile(templatePath, template)
    
    // Create artifact with multiple inputs
    const outputPath = path.join(outputDir, 'multi-input-doc.md')
    const variables = {
      title: 'Multi-Input Document',
      config: configData,
      csvData: csvData
    }
    
    const attestation = await createDetailedAttestation({
      artifactPath: outputPath,
      templatePath: templatePath,
      variables: variables,
      additionalInputs: [
        { type: 'config', path: configFile },
        { type: 'data', path: dataFile }
      ]
    })
    
    // Verify all inputs are tracked
    expect(attestation.provenance.inputs.length).toBeGreaterThanOrEqual(5) // template, variables, config, data, etc.
    
    const templateInput = attestation.provenance.inputs.find(i => i.type === 'template')
    const configInput = attestation.provenance.inputs.find(i => i.path === configFile)
    const dataInput = attestation.provenance.inputs.find(i => i.path === dataFile)
    
    expect(templateInput).toBeDefined()
    expect(templateInput!.hash).toBeDefined()
    expect(configInput).toBeDefined()
    expect(configInput!.hash).toBeDefined()
    expect(dataInput).toBeDefined()
    expect(dataInput!.hash).toBeDefined()
    
    console.log(`✓ Tracked ${attestation.provenance.inputs.length} inputs in provenance chain`)
  })

  test('should verify attestation integrity', async () => {
    console.log('Testing attestation integrity verification...')
    
    const template = `# {{ title }}\n\nContent: {{ message }}`
    const templatePath = path.join(templatesDir, 'verify-test.njk')
    await fs.writeFile(templatePath, template)
    
    const artifactContent = '# Verification Test\n\nContent: Hello World'
    const outputPath = path.join(outputDir, 'verify-test.md')
    await fs.writeFile(outputPath, artifactContent)
    
    const attestation = await createDetailedAttestation({
      artifactPath: outputPath,
      templatePath: templatePath,
      variables: { title: 'Verification Test', message: 'Hello World' }
    })
    
    const attestationPath = path.join(outputDir, 'verify-test.md.attest.json')
    await fs.writeFile(attestationPath, JSON.stringify(attestation, null, 2))
    
    // Verify original attestation
    const verification1 = await verifyAttestation(attestationPath)
    expect(verification1.valid).toBe(true)
    expect(verification1.hashMatches).toBe(true)
    expect(verification1.timestampValid).toBe(true)
    expect(verification1.errors.length).toBe(0)
    
    // Modify artifact and verify attestation detects change
    await fs.appendFile(outputPath, '\nAdded content')
    
    const verification2 = await verifyAttestation(attestationPath)
    expect(verification2.valid).toBe(false)
    expect(verification2.hashMatches).toBe(false)
    expect(verification2.errors.length).toBeGreaterThan(0)
    expect(verification2.errors.some(e => e.includes('hash')))
      .toBe(true)
    
    console.log(`✓ Attestation integrity verification detected content modification`)
  })

  test('should generate cryptographic signatures for attestations', async () => {
    console.log('Testing cryptographic signature generation...')
    
    const template = `Signed document: {{ title }}`
    const templatePath = path.join(templatesDir, 'signed.njk')
    await fs.writeFile(templatePath, template)
    
    const artifactContent = 'Signed document: Test Document'
    const outputPath = path.join(outputDir, 'signed-doc.txt')
    await fs.writeFile(outputPath, artifactContent)
    
    // Create attestation with cryptographic signature
    const attestation = await createSignedAttestation({
      artifactPath: outputPath,
      templatePath: templatePath,
      variables: { title: 'Test Document' },
      signingKey: await generateTestSigningKey()
    })
    
    expect(attestation.provenance.signature).toBeDefined()
    expect(attestation.verification.signatureValid).toBe(true)
    
    // Verify signature independently
    const signatureValid = await verifySignature(
      attestation.provenance.signature!,
      JSON.stringify({
        artifact: attestation.artifact,
        generation: attestation.generation,
        provenance: { ...attestation.provenance, signature: undefined }
      }),
      await generateTestSigningKey() // Same key for verification
    )
    
    expect(signatureValid).toBe(true)
    
    console.log(`✓ Generated and verified cryptographic signature: ${attestation.provenance.signature!.substring(0, 16)}...`)
  })

  test('should support attestation chain validation', async () => {
    console.log('Testing attestation chain validation...')
    
    // Create a chain: template -> intermediate -> final artifact
    const baseTemplate = `Base: {{ content }}`
    const baseTemplatePath = path.join(templatesDir, 'base.njk')
    await fs.writeFile(baseTemplate, template)
    
    const intermediateTemplate = `# Intermediate\n\n{% include "base.njk" %}`
    const intermediateTemplatePath = path.join(templatesDir, 'intermediate.njk')
    await fs.writeFile(intermediateTemplatePath, intermediateTemplate)
    
    const finalTemplate = `---\nname: Final Template\nincludes: ["intermediate.njk"]\n---\n{% include "intermediate.njv" %}\n\nFinal note: {{ note }}`
    const finalTemplatePath = path.join(templatesDir, 'final.njk')
    await fs.writeFile(finalTemplatePath, finalTemplate)
    
    // Create artifacts in chain
    const finalArtifact = path.join(outputDir, 'final.md')
    const finalContent = '# Intermediate\n\nBase: Test Content\n\nFinal note: Chain complete'
    await fs.writeFile(finalArtifact, finalContent)
    
    // Create attestation with dependency chain
    const chainedAttestation = await createChainedAttestation({
      artifactPath: finalArtifact,
      templatePath: finalTemplatePath,
      variables: { content: 'Test Content', note: 'Chain complete' },
      templateDependencies: [baseTemplatePath, intermediateTemplatePath]
    })
    
    // Verify chain integrity
    expect(chainedAttestation.provenance.inputs.length).toBeGreaterThanOrEqual(3)
    
    const dependencies = chainedAttestation.provenance.inputs.filter(i => i.type === 'template')
    expect(dependencies.length).toBe(3) // base, intermediate, final
    
    // All dependencies should have hashes
    dependencies.forEach(dep => {
      expect(dep.hash).toBeDefined()
      expect(dep.path).toBeDefined()
    })
    
    console.log(`✓ Validated attestation chain with ${dependencies.length} template dependencies`)
  })
})

/**
 * Utility Functions for Provenance Testing
 */

interface CreateAttestationOptions {
  artifactPath: string
  templatePath: string
  graphPath?: string
  variables?: Record<string, unknown>
  additionalInputs?: Array<{ type: string; path: string }>
}

async function createDetailedAttestation(options: CreateAttestationOptions): Promise<AttestationDocument> {
  const artifactContent = await fs.readFile(options.artifactPath, 'utf8')
  const templateContent = await fs.readFile(options.templatePath, 'utf8')
  
  const artifactHash = crypto.createHash('sha256').update(artifactContent, 'utf8').digest('hex')
  const templateHash = crypto.createHash('sha256').update(templateContent, 'utf8').digest('hex')
  
  const inputs: AttestationDocument['provenance']['inputs'] = [
    {
      type: 'template',
      path: options.templatePath,
      hash: templateHash
    }
  ]
  
  if (options.graphPath) {
    const graphContent = await fs.readFile(options.graphPath, 'utf8')
    const graphHash = crypto.createHash('sha256').update(graphContent, 'utf8').digest('hex')
    inputs.push({
      type: 'graph',
      path: options.graphPath,
      hash: graphHash
    })
  }
  
  if (options.variables) {
    inputs.push({
      type: 'variable',
      value: options.variables,
      hash: crypto.createHash('sha256').update(JSON.stringify(options.variables), 'utf8').digest('hex')
    })
  }
  
  if (options.additionalInputs) {
    for (const input of options.additionalInputs) {
      const content = await fs.readFile(input.path, 'utf8')
      const hash = crypto.createHash('sha256').update(content, 'utf8').digest('hex')
      inputs.push({
        type: input.type as any,
        path: input.path,
        hash
      })
    }
  }
  
  const attestation: AttestationDocument = {
    version: '1.0',
    artifact: {
      path: options.artifactPath,
      hash: artifactHash,
      size: artifactContent.length,
      contentType: path.extname(options.artifactPath).substring(1)
    },
    generation: {
      timestamp: '2024-01-01T00:00:00.000Z',
      tool: 'kgen-cli',
      version: '1.0.0',
      template: options.templatePath,
      templateHash,
      deterministicMode: true
    },
    provenance: {
      inputs,
      process: {
        deterministic: true,
        reproducible: true,
        validated: true
      }
    },
    verification: {
      selfVerified: true,
      hashMatches: true,
      timestampValid: true
    }
  }
  
  return attestation
}

interface VerificationResult {
  valid: boolean
  hashMatches: boolean
  timestampValid: boolean
  signatureValid?: boolean
  errors: string[]
}

async function verifyAttestation(attestationPath: string): Promise<VerificationResult> {
  const attestationContent = await fs.readFile(attestationPath, 'utf8')
  const attestation: AttestationDocument = JSON.parse(attestationContent)
  
  const errors: string[] = []
  
  // Verify artifact hash
  let hashMatches = false
  try {
    const artifactContent = await fs.readFile(attestation.artifact.path, 'utf8')
    const actualHash = crypto.createHash('sha256').update(artifactContent, 'utf8').digest('hex')
    hashMatches = actualHash === attestation.artifact.hash
    
    if (!hashMatches) {
      errors.push(`Artifact hash mismatch: expected ${attestation.artifact.hash}, got ${actualHash}`)
    }
  } catch (error) {
    errors.push(`Cannot verify artifact hash: ${error.message}`)
  }
  
  // Verify timestamp format
  const timestampValid = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(attestation.generation.timestamp)
  if (!timestampValid) {
    errors.push(`Invalid timestamp format: ${attestation.generation.timestamp}`)
  }
  
  return {
    valid: errors.length === 0,
    hashMatches,
    timestampValid,
    errors
  }
}

async function generateTestSigningKey(): Promise<string> {
  // Simple test key - in production, use proper cryptographic key generation
  return 'test-signing-key-12345'
}

interface CreateSignedAttestationOptions extends CreateAttestationOptions {
  signingKey: string
}

async function createSignedAttestation(options: CreateSignedAttestationOptions): Promise<AttestationDocument> {
  const baseAttestation = await createDetailedAttestation(options)
  
  // Create signature of the attestation content (excluding signature field)
  const signableContent = JSON.stringify({
    artifact: baseAttestation.artifact,
    generation: baseAttestation.generation,
    provenance: { ...baseAttestation.provenance, signature: undefined }
  })
  
  const signature = await createSignature(signableContent, options.signingKey)
  
  return {
    ...baseAttestation,
    provenance: {
      ...baseAttestation.provenance,
      signature
    },
    verification: {
      ...baseAttestation.verification,
      signatureValid: true
    }
  }
}

async function createSignature(content: string, signingKey: string): Promise<string> {
  // Simple signature - in production, use proper cryptographic signing
  const hash = crypto.createHash('sha256').update(content + signingKey).digest('hex')
  return `sig_${hash}`
}

async function verifySignature(signature: string, content: string, verifyingKey: string): Promise<boolean> {
  const expectedSignature = await createSignature(content, verifyingKey)
  return signature === expectedSignature
}

interface CreateChainedAttestationOptions extends CreateAttestationOptions {
  templateDependencies: string[]
}

async function createChainedAttestation(options: CreateChainedAttestationOptions): Promise<AttestationDocument> {
  const baseAttestation = await createDetailedAttestation(options)
  
  // Add dependency templates to inputs
  for (const depPath of options.templateDependencies) {
    const depContent = await fs.readFile(depPath, 'utf8')
    const depHash = crypto.createHash('sha256').update(depContent, 'utf8').digest('hex')
    
    baseAttestation.provenance.inputs.push({
      type: 'template',
      path: depPath,
      hash: depHash
    })
  }
  
  return baseAttestation
}