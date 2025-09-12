/**
 * KGEN v1 BDD Test Environment Setup
 * 
 * Configures the test environment with necessary global variables,
 * path resolution, and environment-specific settings for BDD tests.
 */

import { beforeAll, afterAll } from 'vitest';
import * as path from 'path';
import * as fs from 'fs-extra';
import * as os from 'os';

// Environment configuration
export const TEST_CONFIG = {
  // Timeout settings
  DEFAULT_TIMEOUT: 30000,
  CLI_TIMEOUT: 10000,
  FILE_OPERATION_TIMEOUT: 5000,
  
  // Path settings
  KGEN_CLI_PATH: path.resolve('./bin/kgen.mjs'),
  TEST_TEMP_DIR: path.resolve('./test-temp'),
  TEST_RESULTS_DIR: path.resolve('./test-results'),
  TEMPLATES_DIR: path.resolve('./templates'),
  
  // CLI settings
  KGEN_CMD: process.platform === 'win32' ? 'node bin/kgen.mjs' : './bin/kgen.mjs',
  
  // Test data patterns
  GENERATED_FILE_PATTERNS: [
    '**/*.js',
    '**/*.ts',
    '**/*.json',
    '**/*.md',
    '**/kgen.lock.json',
    '**/*.attest.json'
  ],
  
  // Validation patterns
  ATTESTATION_REQUIRED_FIELDS: [
    'kgenVersion',
    'timestamp',
    'determinismHash',
    'provenanceChain',
    'fileHashes'
  ],
  
  LOCK_FILE_REQUIRED_FIELDS: [
    'version',
    'timestamp',
    'templates',
    'dependencies',
    'checksum'
  ]
};

// Global test environment setup
beforeAll(async () => {
  console.log('🔧 Setting up KGEN v1 BDD test environment...');
  
  // Ensure required directories exist
  await fs.ensureDir(TEST_CONFIG.TEST_TEMP_DIR);
  await fs.ensureDir(TEST_CONFIG.TEST_RESULTS_DIR);
  
  // Validate KGEN CLI exists and is executable
  try {
    const kgenExists = await fs.pathExists(TEST_CONFIG.KGEN_CLI_PATH);
    if (!kgenExists) {
      console.warn(`⚠️  KGEN CLI not found at: ${TEST_CONFIG.KGEN_CLI_PATH}`);
      console.warn('Some BDD tests may fail. Please ensure KGEN is built.');
    } else {
      console.log(`✅ KGEN CLI found at: ${TEST_CONFIG.KGEN_CLI_PATH}`);
    }
  } catch (error) {
    console.warn('Error validating KGEN CLI:', error);
  }
  
  // Set environment variables for consistent test execution
  process.env.NODE_ENV = 'test';
  process.env.KGEN_TEST_MODE = 'true';
  process.env.KGEN_DISABLE_TELEMETRY = 'true';
  process.env.FORCE_COLOR = '0'; // Disable color output for consistent assertions
  
  // Platform-specific settings
  if (process.platform === 'win32') {
    // Windows-specific environment setup
    process.env.KGEN_SHELL = 'cmd';
  } else {
    // Unix-like systems
    process.env.KGEN_SHELL = 'bash';
  }
  
  console.log(`📊 Test environment configured:`);
  console.log(`   Platform: ${process.platform}`);
  console.log(`   Node.js: ${process.version}`);
  console.log(`   Working Directory: ${process.cwd()}`);
  console.log(`   Temp Directory: ${TEST_CONFIG.TEST_TEMP_DIR}`);
  console.log(`   Results Directory: ${TEST_CONFIG.TEST_RESULTS_DIR}`);
});

// Global test environment teardown
afterAll(async () => {
  console.log('🧹 Cleaning up KGEN v1 BDD test environment...');
  
  try {
    // Clean up old temp directories (keep last 5 for debugging)
    const tempContents = await fs.readdir(TEST_CONFIG.TEST_TEMP_DIR);
    const kgenTempDirs = tempContents
      .filter(name => name.startsWith('kgen-'))
      .sort()
      .slice(0, -5); // Keep last 5
    
    for (const dir of kgenTempDirs) {
      await fs.remove(path.join(TEST_CONFIG.TEST_TEMP_DIR, dir));
    }
    
    console.log(`🗑️  Cleaned up ${kgenTempDirs.length} old temp directories`);
  } catch (error) {
    console.warn('Error during environment cleanup:', error);
  }
});

// Utility functions for test scenarios
export const TestUtils = {
  /**
   * Get platform-specific KGEN command
   */
  getKgenCommand(): string {
    return TEST_CONFIG.KGEN_CMD;
  },
  
  /**
   * Generate unique test identifier
   */
  generateTestId(): string {
    return `kgen-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  },
  
  /**
   * Get temporary directory for current test
   */
  getTempDirectory(testId?: string): string {
    const id = testId || this.generateTestId();
    return path.join(TEST_CONFIG.TEST_TEMP_DIR, id);
  },
  
  /**
   * Validate required tools are available
   */
  async validateRequiredTools(): Promise<{ git: boolean; node: boolean; kgen: boolean }> {
    const results = { git: false, node: false, kgen: false };
    
    try {
      const { execSync } = require('child_process');
      
      // Check Git
      try {
        execSync('git --version', { stdio: 'pipe' });
        results.git = true;
      } catch { /* ignore */ }
      
      // Check Node.js
      try {
        execSync('node --version', { stdio: 'pipe' });
        results.node = true;
      } catch { /* ignore */ }
      
      // Check KGEN
      try {
        execSync(`${TEST_CONFIG.KGEN_CMD} --version`, { stdio: 'pipe' });
        results.kgen = true;
      } catch { /* ignore */ }
    } catch (error) {
      console.warn('Error validating tools:', error);
    }
    
    return results;
  },
  
  /**
   * Create sample RDF graph for testing
   */
  createSampleRDF(): string {
    return `@prefix ex: <http://example.org/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .

ex:Component a rdfs:Class ;
  rdfs:label "Component" ;
  rdfs:comment "A reusable software component" .

ex:name a rdf:Property ;
  rdfs:domain ex:Component ;
  rdfs:label "component name" .

ex:description a rdf:Property ;
  rdfs:domain ex:Component ;
  rdfs:label "component description" .

ex:ButtonComponent a ex:Component ;
  ex:name "Button" ;
  ex:description "A clickable button component" .

ex:InputComponent a ex:Component ;
  ex:name "Input" ;
  ex:description "A text input field component" .
`;
  }
};

// Export configuration for use in step definitions
export default TEST_CONFIG;