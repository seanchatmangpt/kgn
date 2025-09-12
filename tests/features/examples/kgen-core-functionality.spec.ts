/**
 * KGEN Core Functionality BDD Tests
 * Implementation example for the core functionality feature file
 */

import { describe, it, expect } from 'vitest'
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber'
import path from 'path'

// Load the feature file
const feature = await loadFeature(path.join(__dirname, '../core/kgen-core-functionality.feature'))

describeFeature(feature, ({ Scenario, ScenarioOutline }) => {

  Scenario('Deterministic Artifact Generation', ({ Given, When, Then, And }) => {
    let projectPath: string
    let templatePath: string
    let firstHash: string
    let secondHash: string
    let artifactPath: string

    Given('a clean KGEN project directory named {string}', (projectName: string) => {
      projectPath = globalThis.kgenTestUtils.createTestProject(projectName)
      expect(globalThis.kgenTestUtils.fileExists(path.join(projectPath, 'kgen.config.js'))).toBe(true)
    })

    And('the directory contains a {string} file', (filename: string) => {
      // Files are created by createTestProject utility
      const filePath = path.join(projectPath, filename)
      expect(globalThis.kgenTestUtils.fileExists(filePath)).toBe(true)
    })

    And('the directory contains a knowledge graph file at {string}', (graphPath: string) => {
      const content = `
@prefix ex: <http://example.org/> .
@prefix dct: <http://purl.org/dc/terms/> .

ex:project a ex:Project ;
    dct:title "Test Project" ;
    dct:description "A test project for deterministic generation" ;
    ex:version "1.0.0" .
`
      globalThis.kgenTestUtils.createKnowledgeGraph(projectPath, path.basename(graphPath), content.trim())
    })

    And('the directory contains a SHACL rules file at {string}', (rulesPath: string) => {
      const content = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.org/> .
@prefix dct: <http://purl.org/dc/terms/> .

ex:ProjectShape a sh:NodeShape ;
    sh:targetClass ex:Project ;
    sh:property [
        sh:path dct:title ;
        sh:minCount 1 ;
        sh:datatype xsd:string ;
    ] .
`
      globalThis.kgenTestUtils.createShaclShapes(projectPath, path.basename(rulesPath), content.trim())
    })

    And('the directory contains a templates folder at {string}', (templatesPath: string) => {
      const templateDir = path.join(projectPath, templatesPath)
      expect(globalThis.kgenTestUtils.fileExists(templateDir)).toBe(true)
    })

    Given('the template {string} exists', (templatePath: string) => {
      const content = `
{# Component Template #}
// Generated component for {{ project.title }}
export class {{ project.title | camelCase }}Component {
    constructor() {
        this.version = '{{ project.version }}';
        this.description = '{{ project.description }}';
    }
    
    getInfo() {
        return {
            version: this.version,
            description: this.description
        };
    }
}
`
      globalThis.kgenTestUtils.createTemplate(projectPath, templatePath.replace('_templates/', ''), content.trim())
    })

    When('I run the KGEN command {string} and capture the output file path', (command: string) => {
      const result = globalThis.kgenTestUtils.runKgenCommand(command, projectPath)
      expect(result.exitCode).toBe(0)
      
      // Capture the generated artifact path
      artifactPath = path.join(projectPath, 'generated', 'component.js') // Assuming default output
      expect(globalThis.kgenTestUtils.fileExists(artifactPath)).toBe(true)
    })

    And('I record the SHA256 hash of the generated artifact', () => {
      firstHash = globalThis.kgenTestUtils.calculateFileHash(artifactPath)
      globalThis.kgenTestUtils.storeArtifactHash(artifactPath, firstHash)
      expect(firstHash).toMatch(/^[a-f0-9]{64}$/) // Valid SHA256 hash
    })

    And('I run the KGEN command {string} a second time', (command: string) => {
      // Wait a moment to ensure any timing-based differences
      globalThis.kgenTestUtils.sleep(10)
      
      const result = globalThis.kgenTestUtils.runKgenCommand(command, projectPath)
      expect(result.exitCode).toBe(0)
    })

    And('I record the SHA256 hash of the second generated artifact', () => {
      secondHash = globalThis.kgenTestUtils.calculateFileHash(artifactPath)
      expect(secondHash).toMatch(/^[a-f0-9]{64}$/) // Valid SHA256 hash
    })

    Then('the first hash must be identical to the second hash', () => {
      expect(firstHash).toBe(secondHash)
      console.log(`✅ Deterministic generation verified: ${firstHash}`)
    })
  })

  Scenario('Provenance Attestation', ({ Given, When, Then, And }) => {
    let projectPath: string
    let attestationPath: string

    Given('a clean KGEN project directory named {string}', (projectName: string) => {
      projectPath = globalThis.kgenTestUtils.createTestProject(projectName)
    })

    // ... other Given steps from background (reused)

    Given('the template {string} exists', (templatePath: string) => {
      const content = `
# Deployment Configuration
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ project.title | kebabCase }}
  labels:
    version: "{{ project.version }}"
spec:
  replicas: 3
  selector:
    matchLabels:
      app: {{ project.title | kebabCase }}
  template:
    metadata:
      labels:
        app: {{ project.title | kebabCase }}
    spec:
      containers:
      - name: app
        image: "{{ project.title | kebabCase }}:{{ project.version }}"
        ports:
        - containerPort: 8080
`
      globalThis.kgenTestUtils.createTemplate(projectPath, templatePath.replace('_templates/', ''), content.trim())
    })

    When('I run the KGEN command {string}', (command: string) => {
      const result = globalThis.kgenTestUtils.runKgenCommand(command, projectPath)
      expect(result.exitCode).toBe(0)
    })

    Then('an attestation file with a {string} extension must be created alongside the artifact', (extension: string) => {
      const artifactPath = path.join(projectPath, 'generated', 'deployment.yml')
      attestationPath = artifactPath + extension
      
      expect(globalThis.kgenTestUtils.fileExists(attestationPath)).toBe(true)
    })

    And('the attestation file must be valid JSON', () => {
      const attestationContent = globalThis.kgenTestUtils.readFile(attestationPath)
      expect(globalThis.kgenTestUtils.validateJson(attestationContent)).toBe(true)
    })

    And('the attestation JSON must contain a {string} matching the hash of {string}', (jsonPath: string, sourceFile: string) => {
      const attestationContent = globalThis.kgenTestUtils.readFile(attestationPath)
      const attestation = JSON.parse(attestationContent)
      
      const sourceFilePath = path.join(projectPath, sourceFile)
      const expectedHash = globalThis.kgenTestUtils.calculateFileHash(sourceFilePath)
      
      // Navigate JSON path (simplified for this example)
      const pathParts = jsonPath.split('.')
      let value = attestation
      for (const part of pathParts) {
        value = value[part]
      }
      
      expect(value).toBe(expectedHash)
    })

    And('the attestation JSON must contain a {string} matching the hash of the generated artifact', (jsonPath: string) => {
      const attestationContent = globalThis.kgenTestUtils.readFile(attestationPath)
      const attestation = JSON.parse(attestationContent)
      
      const artifactPath = path.join(projectPath, 'generated', 'deployment.yml')
      const expectedHash = globalThis.kgenTestUtils.calculateFileHash(artifactPath)
      
      // Navigate JSON path (simplified for this example)
      const pathParts = jsonPath.split('.')
      let value = attestation
      for (const part of pathParts) {
        value = value[part]
      }
      
      expect(value).toBe(expectedHash)
    })
  })

  Scenario('Semantic Drift Detection in CI/CD', ({ Given, When, Then, And }) => {
    let projectPath: string
    let graphPath: string

    Given('a set of artifacts has been generated from {string}', (knowledgeGraph: string) => {
      projectPath = globalThis.kgenTestUtils.createTestProject('drift-test')
      graphPath = path.join(projectPath, knowledgeGraph)
      
      // First generate artifacts to establish baseline
      const result = globalThis.kgenTestUtils.runKgenCommand('artifact generate --graph ' + knowledgeGraph, projectPath)
      expect(result.exitCode).toBe(0)
    })

    And('a project lockfile exists', () => {
      // Lockfile should be created by the generate command
      const lockfilePath = path.join(projectPath, 'kgen.lock')
      expect(globalThis.kgenTestUtils.fileExists(lockfilePath)).toBe(true)
    })

    When('I make a semantic change to the {string} file', (filename: string) => {
      const filePath = path.join(projectPath, filename)
      let content = globalThis.kgenTestUtils.readFile(filePath)
      
      // Make a semantic change (modify version)
      content = content.replace('ex:version "1.0.0"', 'ex:version "2.0.0"')
      globalThis.kgenTestUtils.writeFile(filePath, content)
    })

    And('I run the KGEN command {string}', (command: string) => {
      // This step is handled in the Then clause
    })

    Then('the command must exit with code 3', () => {
      const result = globalThis.kgenTestUtils.runKgenCommand('artifact drift ./generated --exit-code', projectPath)
      expect(result.exitCode).toBe(3)
    })
  })

  ScenarioOutline('Multi-Format Artifact Generation (Office & LaTeX)', ({ Given, When, Then, And }) => {
    let projectPath: string

    Given('the template {string} exists', (templatePath: string) => {
      projectPath = globalThis.kgenTestUtils.createTestProject('multi-format-test')
      
      // Create appropriate template content based on the type
      let content = ''
      if (templatePath.includes('.docx.njk')) {
        content = 'Word document template for {{ project.title }}'
      } else if (templatePath.includes('.tex.njk')) {
        content = `
\\documentclass{article}
\\title{{ '{' + project.title + '}' }}
\\author{{ '{' + project.author + '}' }}
\\begin{document}
\\maketitle
{{ project.description }}
\\end{document}
`
      }
      
      globalThis.kgenTestUtils.createTemplate(projectPath, templatePath.replace('_templates/', ''), content.trim())
    })

    When('I run the KGEN command {string}', (command: string) => {
      const result = globalThis.kgenTestUtils.runKgenCommand(command, projectPath)
      expect(result.exitCode).toBe(0)
    })

    Then('an artifact with the extension {string} must be generated', (extension: string) => {
      const generatedDir = path.join(projectPath, 'generated')
      const files = require('fs').readdirSync(generatedDir)
      const matchingFile = files.find((file: string) => file.endsWith(extension))
      
      expect(matchingFile).toBeDefined()
    })

    And('the generated artifact file must not be empty', () => {
      const generatedDir = path.join(projectPath, 'generated')
      const files = require('fs').readdirSync(generatedDir)
      const artifactFile = files[0] // Take the first file
      const artifactPath = path.join(generatedDir, artifactFile)
      
      expect(globalThis.kgenTestUtils.fileIsEmpty(artifactPath)).toBe(false)
    })
  })

})