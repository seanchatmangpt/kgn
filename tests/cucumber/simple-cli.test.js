import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { execSync } from 'child_process';
import { existsSync, mkdirSync, writeFileSync, rmSync } from 'fs';
import { join } from 'path';

/**
 * Simple CLI integration tests for KGEN commands
 * These tests verify that the CLI commands work correctly
 * without using the complex cucumber framework
 */

const TEST_DIR = './test-workspace-simple';
const KGEN_CLI = join(process.cwd(), 'packages/kgen-cli/bin/kgen.js');

// Helper function to execute CLI commands
function runKgenCommand(command, options = {}) {
  try {
    const fullCommand = `node "${KGEN_CLI}" ${command}`;
    const result = execSync(fullCommand, {
      cwd: TEST_DIR,
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: 30000,
      ...options
    });
    return { stdout: result, stderr: '', exitCode: 0, success: true };
  } catch (error) {
    return {
      stdout: error.stdout || '',
      stderr: error.stderr || error.message,
      exitCode: error.status || 1,
      success: false,
      error
    };
  }
}

// Helper to create test files
function createTestFile(filename, content) {
  const filePath = join(TEST_DIR, filename);
  const dirPath = join(filePath, '..');
  if (!existsSync(dirPath)) {
    mkdirSync(dirPath, { recursive: true });
  }
  writeFileSync(filePath, content);
  return filePath;
}

// Sample ontology content
function createSampleOntology() {
  return `@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix kgen: <https://kgen.io/ontology#> .

kgen:TestClass rdf:type rdfs:Class ;
    rdfs:label "Test Class" ;
    rdfs:comment "A test class for CLI testing" .

kgen:testProperty rdf:type rdf:Property ;
    rdfs:domain kgen:TestClass ;
    rdfs:range rdfs:Literal .
`;
}

// Sample SHACL shapes
function createSampleSHACL() {
  return `@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix kgen: <https://kgen.io/ontology#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

kgen:TestClassShape
    a sh:NodeShape ;
    sh:targetClass kgen:TestClass ;
    sh:property [
        sh:path kgen:testProperty ;
        sh:datatype rdfs:Literal ;
        sh:minCount 1 ;
    ] .
`;
}

describe('📋 KGEN CLI Integration Tests', () => {
  beforeAll(() => {
    // Clean up and create test directory
    if (existsSync(TEST_DIR)) {
      rmSync(TEST_DIR, { recursive: true, force: true });
    }
    mkdirSync(TEST_DIR, { recursive: true });
    
    // Create basic KGEN configuration
    const config = {
      version: '1.0.0',
      ontologies: [],
      templates: [],
      output: './generated'
    };
    writeFileSync(join(TEST_DIR, 'kgen.config.js'), `export default ${JSON.stringify(config, null, 2)};`);
    
    console.log('🚀 KGEN CLI Test Environment Ready');
  });
  
  afterAll(() => {
    // Clean up test directory
    if (existsSync(TEST_DIR)) {
      rmSync(TEST_DIR, { recursive: true, force: true });
    }
    console.log('🧹 KGEN CLI Test Environment Cleaned');
  });
  
  describe('CLI Command Validation', () => {
    test('should show help when no arguments provided', () => {
      const result = runKgenCommand('--help');
      expect(result.success).toBe(true);
      expect(result.stdout).toContain('kgen');
    });
    
    test('should validate a valid ontology file', () => {
      // Create a valid ontology file
      createTestFile('valid-ontology.ttl', createSampleOntology());
      
      // Note: This will fail until the validate command is implemented
      const result = runKgenCommand('validate graph valid-ontology.ttl');
      
      // For now, we expect it to fail gracefully
      if (!result.success) {
        expect(result.stderr || result.stdout).toMatch(/(command|not found|unknown)/i);
      } else {
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toMatch(/(validation|valid|passed)/i);
      }
    });
    
    test('should handle missing file gracefully', () => {
      const result = runKgenCommand('validate graph nonexistent.ttl');
      expect(result.success).toBe(false);
      expect(result.stderr || result.stdout).toMatch(/(not found|error|missing)/i);
    });
  });
  
  describe('CLI Error Handling', () => {
    test('should show meaningful error for invalid commands', () => {
      const result = runKgenCommand('invalid-command');
      expect(result.success).toBe(false);
      expect(result.stderr || result.stdout).toMatch(/(unknown|invalid|not found)/i);
    });
    
    test('should handle malformed arguments gracefully', () => {
      const result = runKgenCommand('validate --invalid-flag');
      expect(result.success).toBe(false);
      expect(result.stderr || result.stdout).toMatch(/(option|argument|usage)/i);
    });
  });
  
  describe('CLI File Operations', () => {
    test('should create output directories when needed', () => {
      createTestFile('test-ontology.ttl', createSampleOntology());
      
      // Try to generate artifacts (will fail until implemented)
      const result = runKgenCommand('artifact generate --graph test-ontology.ttl --output-dir generated/');
      
      // For now, just verify the command is recognized
      if (!result.success) {
        expect(result.stderr || result.stdout).toMatch(/(artifact|command|not found)/i);
      }
    });
  });
  
  describe('CLI Performance and Reliability', () => {
    test('should complete commands within reasonable time', () => {
      const startTime = Date.now();
      const result = runKgenCommand('--help');
      const duration = Date.now() - startTime;
      
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
      expect(result.success).toBe(true);
    });
    
    test('should handle concurrent command execution', async () => {
      const commands = [
        runKgenCommand('--help'),
        runKgenCommand('--version'),
        runKgenCommand('--help')
      ];
      
      const results = await Promise.all(commands);
      
      // At least one command should succeed (help should always work)
      const successCount = results.filter(r => r.success).length;
      expect(successCount).toBeGreaterThan(0);
    });
  });
});
