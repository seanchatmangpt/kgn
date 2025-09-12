import { Before, After, BeforeAll, AfterAll } from '@amiceli/vitest-cucumber';
import { KgenWorld } from './world';
import * as fs from 'fs-extra';
import * as path from 'path';

/**
 * KGEN v1 BDD Test Hooks
 * 
 * Provides setup and teardown for test scenarios,
 * ensuring proper isolation and cleanup between tests.
 */

// Global test setup
BeforeAll(async function() {
  // Ensure test directories exist
  await fs.ensureDir('./test-temp');
  await fs.ensureDir('./test-results');
  
  console.log('🚀 KGEN v1 BDD Test Suite Starting...');
  
  // Validate KGEN CLI is available
  try {
    const { execSync } = require('child_process');
    execSync('node bin/kgen.mjs --version', { stdio: 'pipe' });
    console.log('✅ KGEN CLI validated');
  } catch (error) {
    console.warn('⚠️  KGEN CLI not found, some tests may fail');
  }
});

// Global test teardown
AfterAll(async function() {
  // Clean up test directories
  try {
    const tempDirs = await fs.readdir('./test-temp');
    for (const dir of tempDirs) {
      if (dir.startsWith('kgen-')) {
        await fs.remove(path.join('./test-temp', dir));
      }
    }
  } catch (error) {
    // Ignore cleanup errors
  }
  
  console.log('🧹 KGEN v1 BDD Test Suite Cleanup Complete');
});

// Before each scenario
Before(async function(this: KgenWorld) {
  // Set up fresh context
  this.context = {};
  
  // Create isolated working directory
  await this.setupTempDirectory();
  
  // Record scenario start time
  this.context.executionTime = Date.now();
});

// Before each scenario with @requires-git tag
Before({ tags: '@requires-git' }, async function(this: KgenWorld) {
  // Initialize git repository in temp directory
  if (this.context.workingDirectory) {
    try {
      const { execSync } = require('child_process');
      execSync('git init', { 
        cwd: this.context.workingDirectory, 
        stdio: 'pipe' 
      });
      execSync('git config user.name "Test User"', { 
        cwd: this.context.workingDirectory, 
        stdio: 'pipe' 
      });
      execSync('git config user.email "test@example.com"', { 
        cwd: this.context.workingDirectory, 
        stdio: 'pipe' 
      });
    } catch (error) {
      console.warn('Git initialization failed:', error);
    }
  }
});

// Before each scenario with @requires-templates tag
Before({ tags: '@requires-templates' }, async function(this: KgenWorld) {
  // Create sample template structure
  if (this.context.workingDirectory) {
    const templatesDir = path.join(this.context.workingDirectory, 'templates');
    await fs.ensureDir(templatesDir);
    
    // Create a basic test template
    await this.createFile('templates/test-component.njk', `---
to: src/{{ name }}.js
inject: false
---
// Generated component: {{ name }}
export class {{ name | capitalize }} {
  constructor() {
    this.name = '{{ name }}';
  }
}
`);
  }
});

// Before each scenario with @requires-rdf tag
Before({ tags: '@requires-rdf' }, async function(this: KgenWorld) {
  // Create sample RDF data
  if (this.context.workingDirectory) {
    const rdfContent = `@prefix ex: <http://example.org/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

ex:Person a rdfs:Class ;
  rdfs:label "Person" .

ex:name a rdf:Property ;
  rdfs:domain ex:Person ;
  rdfs:label "name" .

ex:john a ex:Person ;
  ex:name "John Doe" .
`;
    
    await this.createFile('test-graph.ttl', rdfContent);
    this.context.rdfGraph = 'test-graph.ttl';
  }
});

// After each scenario
After(async function(this: KgenWorld) {
  // Clean up generated files and temp directory
  await this.cleanup();
  
  // Log scenario completion time
  if (this.context.executionTime) {
    const duration = Date.now() - this.context.executionTime;
    console.log(`⏱️  Scenario completed in ${duration}ms`);
  }
});

// After failed scenarios
After({ tags: '@failed' }, async function(this: KgenWorld) {
  // Preserve failed scenario artifacts for debugging
  if (this.context.tempDirectory) {
    const failedDir = path.join('./test-results', `failed-${Date.now()}`);
    await fs.ensureDir('./test-results');
    
    try {
      await fs.copy(this.context.tempDirectory, failedDir);
      console.log(`💾 Failed scenario artifacts saved to: ${failedDir}`);
    } catch (error) {
      console.warn('Failed to save scenario artifacts:', error);
    }
  }
  
  // Log failure details
  if (this.context.lastError) {
    console.error('❌ Scenario failed with error:');
    console.error(this.context.lastError);
  }
  
  if (this.context.lastOutput) {
    console.log('📄 Last command output:');
    console.log(this.context.lastOutput);
  }
});