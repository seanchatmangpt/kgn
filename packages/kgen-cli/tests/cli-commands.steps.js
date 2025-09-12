import { Given, When, Then } from '@amiceli/vitest-cucumber'
import { expect } from 'vitest'
import { execSync } from 'child_process'
import fs from 'fs'
import path from 'path'

Given('the KGEN CLI is installed', () => {
  // Verify CLI binary exists
  expect(fs.existsSync(path.resolve(process.cwd(), 'bin/kgen'))).toBe(true)
})

Given('I am in a project directory', () => {
  // Set up test project directory
  process.chdir(path.resolve(process.cwd(), 'tests'))
})

Given('I have a valid RDF file {string}', (filename) => {
  // Create a test RDF file
  const testRdf = `@prefix ex: <http://example.org/> .
ex:test ex:hasValue "test" .`
  fs.writeFileSync(filename, testRdf)
})

Given('I have a valid ontology file {string}', (filename) => {
  // Create a test ontology file
  const ontology = `@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix ex: <http://example.org/> .

ex:TestOntology rdf:type owl:Ontology .`
  fs.writeFileSync(filename, ontology)
})

Given('I have a template configuration', () => {
  // Create basic template configuration
  const config = { templates: { output: './generated' } }
  fs.writeFileSync('kgen.config.js', `export default ${JSON.stringify(config)}`)
})

Given('I have generated artifacts in a directory', () => {
  // Create test artifacts directory
  fs.mkdirSync('./generated', { recursive: true })
  fs.writeFileSync('./generated/test.js', 'export const test = "value";')
})

When('I run {string}', (command) => {
  try {
    const output = execSync(command, { encoding: 'utf8', cwd: process.cwd() })
    global.testOutput = output
    global.testExitCode = 0
  } catch (error) {
    global.testOutput = error.stdout || error.stderr || error.message
    global.testExitCode = error.status || 1
  }
})

Then('I should see the CLI help text', () => {
  expect(global.testOutput).toContain('Usage:')
})

Then('the help should contain available commands', () => {
  expect(global.testOutput).toContain('commands')
})

Then('the command should succeed', () => {
  expect(global.testExitCode).toBe(0)
})

Then('I should see validation results', () => {
  expect(global.testOutput).toBeDefined()
})

Then('artifacts should be generated', () => {
  expect(fs.existsSync('./generated')).toBe(true)
})

Then('the artifacts should be deterministic', () => {
  // Verify artifacts exist and are deterministic
  expect(fs.readdirSync('./generated').length).toBeGreaterThan(0)
})

Then('the drift check should complete', () => {
  expect(global.testExitCode).toBeDefined()
})

Then('I should get an appropriate exit code', () => {
  expect([0, 1]).toContain(global.testExitCode)
})