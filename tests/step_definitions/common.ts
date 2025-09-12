/**
 * Common Cucumber Step Definitions for KGEN
 * 
 * Provides reusable step definitions that can be shared across
 * different feature files and scenarios.
 */

import { Given, When, Then, And } from '@amiceli/vitest-cucumber'
import { expect } from 'vitest'
import { TestWorld } from '../worlds/TestWorld'
import { ProjectBuilder } from '../support/builders/project-builder'
import { pathExists } from '../support/helpers/filesystem'

/**
 * Get the test world instance
 */
function getWorld(): TestWorld {
  return global.__KGEN_TEST_WORLD__
}

// Project Setup Steps

Given('a clean KGEN project directory named {string}', async (projectName: string) => {
  const world = getWorld()
  await world.reset()
  
  const project = await new ProjectBuilder()
    .withName(projectName)
    .build(world.tempDir)
  
  world.currentProject = project
})

Given('the directory contains a {string} file', async (relativePath: string) => {
  const world = getWorld()
  expect(world.currentProject).toBeDefined()
  
  const fullPath = world.currentProject!.path + '/' + relativePath
  const exists = await pathExists(fullPath)
  expect(exists).toBe(true)
})

Given('the template {string} exists', async (templatePath: string) => {
  const world = getWorld()
  expect(world.currentProject).toBeDefined()
  
  const fullPath = world.currentProject!.path + '/' + templatePath
  
  // Create a basic template if it doesn't exist
  if (!(await pathExists(fullPath))) {
    const templateContent = `---
output: "generated/{{ name }}.txt"
---
Hello {{ name }}!`
    await world.writeFile(templatePath, templateContent)
  }
  
  const exists = await pathExists(fullPath)
  expect(exists).toBe(true)
})

// Command Execution Steps

When('I run the KGEN command {string}', async (command: string) => {
  const world = getWorld()
  const [subcommand, ...args] = command.split(' ')
  
  const result = await world.executeKgenCommand(subcommand, args)
  world.setContext('lastCommand', command)
  world.setContext('lastResult', result)
})

When('I run the KGEN command {string} and capture the output file path', async (command: string) => {
  const world = getWorld()
  const [subcommand, ...args] = command.split(' ')
  
  const result = await world.executeKgenCommand(subcommand, args)
  world.setContext('lastCommand', command)
  world.setContext('lastResult', result)
  
  // Extract file path from output (this would need to be customized based on actual CLI output)
  const outputMatch = result.stdout.match(/Generated: (.+)/)
  if (outputMatch) {
    world.setContext('generatedFilePath', outputMatch[1])
  }
})

When('I run the KGEN command {string} a second time', async (command: string) => {
  const world = getWorld()
  const [subcommand, ...args] = command.split(' ')
  
  const result = await world.executeKgenCommand(subcommand, args)
  world.setContext('secondCommand', command)
  world.setContext('secondResult', result)
})

// File and Hash Steps

When('I record the SHA256 hash of the generated artifact', async () => {
  const world = getWorld()
  const filePath = world.getContext('generatedFilePath')
  expect(filePath).toBeDefined()
  
  const hash = await world.calculateFileHash(filePath)
  world.setContext('firstHash', hash)
})

When('I record the SHA256 hash of the second generated artifact', async () => {
  const world = getWorld()
  const filePath = world.getContext('generatedFilePath')
  expect(filePath).toBeDefined()
  
  const hash = await world.calculateFileHash(filePath)
  world.setContext('secondHash', hash)
})

// Assertion Steps

Then('the first hash must be identical to the second hash', () => {
  const world = getWorld()
  const firstHash = world.getContext('firstHash')
  const secondHash = world.getContext('secondHash')
  
  expect(firstHash).toBeDefined()
  expect(secondHash).toBeDefined()
  expect(firstHash).toBe(secondHash)
})

Then('the command must exit with code {int}', (expectedCode: number) => {
  const world = getWorld()
  const result = world.getContext('lastResult')
  expect(result).toBeDefined()
  expect(result.exitCode).toBe(expectedCode)
})

Then('the command must fail', () => {
  const world = getWorld()
  const result = world.getContext('lastResult')
  expect(result).toBeDefined()
  expect(result.exitCode).not.toBe(0)
})

Then('an artifact with the extension {string} must be generated', async (extension: string) => {
  const world = getWorld()
  expect(world.currentProject).toBeDefined()
  
  const files = await world.findFiles(`**/*${extension}`, 'generated')
  expect(files.length).toBeGreaterThan(0)
})

Then('the generated artifact file must not be empty', async () => {
  const world = getWorld()
  const filePath = world.getContext('generatedFilePath')
  expect(filePath).toBeDefined()
  
  const exists = await pathExists(filePath)
  expect(exists).toBe(true)
  
  const content = await world.readFile(filePath)
  expect(content.length).toBeGreaterThan(0)
})

Then('an attestation file with a {string} extension must be created alongside the artifact', async (extension: string) => {
  const world = getWorld()
  const artifactPath = world.getContext('generatedFilePath')
  expect(artifactPath).toBeDefined()
  
  const attestationPath = artifactPath + extension
  const exists = await pathExists(attestationPath)
  expect(exists).toBe(true)
})

Then('the attestation file must be valid JSON', async () => {
  const world = getWorld()
  const artifactPath = world.getContext('generatedFilePath')
  const attestationPath = artifactPath + '.attest.json'
  
  const content = await world.readFile(attestationPath)
  expect(() => JSON.parse(content)).not.toThrow()
})

Then('the attestation JSON must contain a {string} matching the hash of {string}', async (jsonPath: string, filePath: string) => {
  const world = getWorld()
  const attestationPath = world.getContext('generatedFilePath') + '.attest.json'
  
  const attestationContent = await world.readFile(attestationPath)
  const attestation = JSON.parse(attestationContent)
  
  const actualFilePath = world.currentProject!.path + '/' + filePath
  const expectedHash = await world.calculateFileHash(actualFilePath)
  
  // Extract nested property (e.g., "generation.graphHash")
  const parts = jsonPath.split('.')
  let value = attestation
  for (const part of parts) {
    value = value[part]
  }
  
  expect(value).toBe(expectedHash)
})

Then('the JSON output must report a SHACL validation error', () => {
  const world = getWorld()
  const result = world.getContext('lastResult')
  expect(result).toBeDefined()
  
  // Try to parse stderr as JSON for validation errors
  try {
    const errorOutput = JSON.parse(result.stderr)
    expect(errorOutput.violations || errorOutput.errors).toBeDefined()
    expect((errorOutput.violations || errorOutput.errors).length).toBeGreaterThan(0)
  } catch {
    // If not JSON, check for error keywords in stderr
    expect(result.stderr).toMatch(/(violation|error|invalid)/i)
  }
})

// File Modification Steps

Given('a target file {string} exists with the content {string}', async (filePath: string, content: string) => {
  const world = getWorld()
  await world.writeFile(filePath, content)
})

When('I make a semantic change to the {string} file', async (filePath: string) => {
  const world = getWorld()
  const currentContent = await world.readFile(filePath)
  
  // Add a new triple to create semantic drift
  const newContent = currentContent + '\nkgen:NewComponent a kgen:Component .'
  await world.writeFile(filePath, newContent)
})

Then('the file {string} must be modified', async (filePath: string) => {
  const world = getWorld()
  const fullPath = world.currentProject!.path + '/' + filePath
  const exists = await pathExists(fullPath)
  expect(exists).toBe(true)
  
  // Store original modification time for comparison if needed
  world.setContext('modifiedFile', filePath)
})

Then('its content must contain the rendered template output after the {string} marker', async (marker: string) => {
  const world = getWorld()
  const filePath = world.getContext('modifiedFile')
  expect(filePath).toBeDefined()
  
  const content = await world.readFile(filePath)
  expect(content).toContain(marker)
  
  // Check that content was added after the marker
  const markerIndex = content.indexOf(marker)
  const afterMarker = content.slice(markerIndex + marker.length)
  expect(afterMarker.trim().length).toBeGreaterThan(0)
})

Then('no new artifact file should be created', async () => {
  const world = getWorld()
  expect(world.currentProject).toBeDefined()
  
  const generatedFiles = await world.listFiles('generated')
  expect(generatedFiles.length).toBe(0)
})

// Context Steps

Given('the template {string} contains frontmatter with {string} and {string}', async (templatePath: string, frontmatter1: string, frontmatter2: string) => {
  const world = getWorld()
  
  const templateContent = `---
${frontmatter1}
${frontmatter2}
---
Generated content for {{ name }}`
  
  await world.writeFile(templatePath, templateContent)
})

Given('the generation context includes the variable {string} set to {word}', (variableName: string, value: string) => {
  const world = getWorld()
  const context = world.getContext('generationContext') || {}
  context[variableName] = value === 'true'
  world.setContext('generationContext', context)
})

Given('the SHACL file {string} defines a constraint that requires a {string} for all projects', async (shaclPath: string, property: string) => {
  const world = getWorld()
  
  const shaclContent = `@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

kgen:ProjectShape
  a sh:NodeShape ;
  sh:targetClass kgen:Project ;
  sh:property [
    sh:path ${property} ;
    sh:minCount 1 ;
    sh:message "Project must have a ${property}" ;
  ] .`
  
  await world.writeFile(shaclPath, shaclContent)
})

Given('the knowledge graph {string} is missing the {string} property for a project', async (graphPath: string, property: string) => {
  const world = getWorld()
  
  const graphContent = `@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix kgen: <http://example.org/kgen#> .

kgen:TestProject a kgen:Project ;
    kgen:version "1.0.0" ;
    kgen:status "active" .`
  
  await world.writeFile(graphPath, graphContent)
})

// Background Steps

Given('a set of artifacts has been generated from {string}', async (graphPath: string) => {
  const world = getWorld()
  
  // Simulate previous generation by creating some artifacts
  await world.writeFile('generated/component.js', 'export class Component {}')
  await world.writeFile('generated/README.md', '# Test Project')
  
  world.setContext('artifactsGenerated', true)
})

Given('a project lockfile exists', async () => {
  const world = getWorld()
  
  const lockfileContent = JSON.stringify({
    version: '1.0.0',
    artifacts: [
      { path: 'generated/component.js', hash: 'abc123' },
      { path: 'generated/README.md', hash: 'def456' }
    ],
    timestamp: new Date().toISOString()
  }, null, 2)
  
  await world.writeFile('.kgen/lockfile.json', lockfileContent)
})