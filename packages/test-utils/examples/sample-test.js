/**
 * Sample Test Using KGEN Test Utilities
 * 
 * This file demonstrates how to use the test utilities package
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  createProject,
  createKnowledgeGraph,
  createTemplate,
  createArtifact,
  testUtils,
  quickSetup,
  expectValidArtifact,
  expectValidKnowledgeGraph
} from '../index.js';

// Setup test environment for this suite
const { getEnvironment, getMocks } = quickSetup.integration();

describe('KGEN Test Utilities Demo', () => {
  let testEnv;
  let mocks;
  
  beforeEach(() => {
    testEnv = getEnvironment();
    mocks = getMocks();
  });
  
  describe('Project Builder', () => {
    it('should create a basic project configuration', () => {
      const project = createProject()
        .withName('demo-project')
        .withDescription('A demo project for testing')
        .asBasicProject()
        .build();
      
      expect(project.name).toBe('demo-project');
      expect(project.description).toBe('A demo project for testing');
      expect(project.knowledgeGraphs).toContain('knowledge/project.ttl');
      expect(project.templates).toContain('_templates/**/*.njk');
    });
    
    it('should create a CLI project configuration', () => {
      const project = createProject()
        .asCliProject()
        .build();
      
      expect(project.name).toBe('kgen-cli');
      expect(project.knowledgeGraphs).toContain('ontologies/cli.ttl');
      expect(project.output).toBe('src/commands/');
    });
    
    it('should validate project configuration', () => {
      const project = createProject()
        .withName('test')
        .withKnowledgeGraph('test.ttl')
        .withTemplate('template.njk');
      
      const validation = project.validate();
      expect(validation.valid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });
  });
  
  describe('Knowledge Graph Builder', () => {
    it('should create a valid knowledge graph', () => {
      const graph = createKnowledgeGraph()
        .addProject('test:Project', 'Test Project', 'A test project')
        .addArtifact('test:Artifact', 'Test Artifact', 'output.txt', 'test:Project')
        .build();
      
      expectValidKnowledgeGraph(graph);
      expect(graph['@graph']).toHaveLength(2);
      
      const project = graph['@graph'].find(node => node['@type'] === 'kgen:Project');
      expect(project['dct:title']).toBe('Test Project');
    });
    
    it('should create CLI command graph', () => {
      const graph = createKnowledgeGraph()
        .asCliProject()
        .build();
      
      expectValidKnowledgeGraph(graph);
      
      const command = graph['@graph'].find(node => node['@type'] === 'cli:Command');
      expect(command).toBeDefined();
      expect(command['dct:title']).toBe('generate');
    });
  });
  
  describe('Template Builder', () => {
    it('should create a CLI command template', () => {
      const template = createTemplate()
        .asCliCommand()
        .build();
      
      expect(template.name).toBe('cli-command');
      expect(template.path).toBe('_templates/cli/command.njk');
      expect(template.content).toContain('defineCommand');
      expect(template.variables).toContain('command');
    });
    
    it('should render template with context', () => {
      const template = createTemplate()
        .withContent('Hello {{ name }}!')
        .buildWithContext({ name: 'KGEN' });
      
      expect(template.renderedContent).toBe('Hello KGEN!');
    });
  });
  
  describe('Artifact Builder', () => {
    it('should create a text artifact', () => {
      const artifact = createArtifact()
        .asTextFile()
        .build();
      
      expectValidArtifact(artifact);
      expect(artifact.mimeType).toBe('text/plain');
      expect(artifact.hash).toBeDefined();
    });
    
    it('should create a JavaScript module artifact', () => {
      const artifact = createArtifact()
        .asJavaScriptFile()
        .build();
      
      expectValidArtifact(artifact);
      expect(artifact.path).toBe('src/index.js');
      expect(artifact.mimeType).toBe('application/javascript');
      expect(artifact.content).toContain('export default');
    });
    
    it('should validate artifact integrity', () => {
      const artifact = createArtifact()
        .withContent('Test content')
        .build();
      
      const validation = new (await import('../builders/artifact-builder.js')).ArtifactBuilder()
        .withPath(artifact.path)
        .withContent(artifact.content)
        .validate();
      
      expect(validation.valid).toBe(true);
    });
  });
  
  describe('Mock Services', () => {
    it('should mock file system operations', async () => {
      const fs = mocks.filesystem;
      
      // Add test files
      fs.addFile('/test/file.txt', 'Test content');
      
      expect(fs.hasFile('/test/file.txt')).toBe(true);
      expect(fs.getFile('/test/file.txt')).toBe('Test content');
      
      // Test mock fs operations
      await expect(fs.mocks.readFile('/test/file.txt')).resolves.toBe('Test content');
      await expect(fs.mocks.readFile('/nonexistent')).rejects.toThrow('ENOENT');
    });
    
    it('should mock CLI commands', async () => {
      const cli = mocks.cli;
      
      // Set up mock command result
      cli.mockKgenGenerate({ artifacts: ['test.txt'], generated: 1 });
      
      const result = await cli.mocks.exec('kgen generate');
      
      expect(result.exitCode).toBe(0);
      expect(JSON.parse(result.stdout).artifacts).toContain('test.txt');
    });
    
    it('should mock network requests', async () => {
      const network = mocks.network;
      
      // Set up mock API response
      network.setGetResponse('https://api.example.com/test', {
        status: 200,
        data: { message: 'Hello from API' }
      });
      
      const response = await network.mocks.fetch('https://api.example.com/test');
      const data = await response.json();
      
      expect(response.status).toBe(200);
      expect(data.message).toBe('Hello from API');
    });
  });
  
  describe('Test Utilities', () => {
    it('should create temporary directories', async () => {
      const tempDir = await testUtils.createTempDir();
      
      expect(tempDir).toContain('kgen-test');
      // Directory should exist after creation
    });
    
    it('should load test fixtures', async () => {
      // This would load from actual fixture files
      // const fixture = await testUtils.loadFixture('sample-project');
      // expect(fixture).toBeDefined();
    });
    
    it('should provide builder utilities', async () => {
      const project = await testUtils.builders.project();
      const graph = await testUtils.builders.knowledgeGraph();
      const template = await testUtils.builders.template();
      
      expect(project).toBeDefined();
      expect(graph).toBeDefined();
      expect(template).toBeDefined();
    });
    
    it('should wait for conditions', async () => {
      let condition = false;
      
      // Set condition to true after delay
      setTimeout(() => { condition = true; }, 100);
      
      const result = await testUtils.waitFor(() => condition, 1000);
      expect(result).toBe(true);
    });
  });
  
  describe('Integration Test Example', () => {
    it('should test complete KGEN workflow', async () => {
      // 1. Create project configuration
      const project = createProject()
        .withName('integration-test')
        .asBasicProject()
        .build();
      
      // 2. Create knowledge graph
      const knowledgeGraph = createKnowledgeGraph()
        .addProject('test:IntegrationProject', project.name, 'Integration test project')
        .addArtifact('test:ReadmeArtifact', 'README', 'README.md', 'test:IntegrationProject')
        .build();
      
      // 3. Create template
      const template = createTemplate()
        .asReadme()
        .build();
      
      // 4. Mock the generation process
      const cli = mocks.cli;
      cli.mockKgenGenerate({
        artifacts: ['README.md'],
        generated: 1
      });
      
      // 5. Execute generation command
      const result = await cli.mocks.exec('kgen generate');
      
      // 6. Verify results
      expect(result.exitCode).toBe(0);
      const output = JSON.parse(result.stdout);
      expect(output.artifacts).toContain('README.md');
      expect(output.generated).toBe(1);
    });
  });
});

/**
 * Example of using the test case builder
 */
describe('Test Case Builder Demo', () => {
  it('should create BDD-style test cases', () => {
    const testCase = testUtils.builders.testCase()
      .withName('User creates new project')
      .given('user has KGEN CLI installed')
      .when('user runs "kgen init my-project"')
      .then('a new project directory should be created')
      .withTimeout(10000)
      .build();
    
    expect(testCase.name).toBe('User creates new project');
    expect(testCase.given).toBe('user has KGEN CLI installed');
    expect(testCase.when).toBe('user runs "kgen init my-project"');
    expect(testCase.then).toBe('a new project directory should be created');
  });
});

/**
 * Example performance test
 */
describe('Performance Testing', () => {
  const { performance } = quickSetup;
  
  it('should benchmark knowledge graph parsing', async () => {
    const iterations = 100;
    const results = [];
    
    for (let i = 0; i < iterations; i++) {
      const start = performance.now();
      
      const graph = createKnowledgeGraph()
        .asComplexProject()
        .build();
      
      expectValidKnowledgeGraph(graph);
      
      const end = performance.now();
      results.push(end - start);
    }
    
    const averageTime = results.reduce((a, b) => a + b) / results.length;
    const maxTime = Math.max(...results);
    const minTime = Math.min(...results);
    
    console.log(`Knowledge Graph Creation Performance:`);
    console.log(`  Average: ${averageTime.toFixed(2)}ms`);
    console.log(`  Min: ${minTime.toFixed(2)}ms`);
    console.log(`  Max: ${maxTime.toFixed(2)}ms`);
    
    // Assert reasonable performance
    expect(averageTime).toBeLessThan(10); // Should be fast
    expect(maxTime).toBeLessThan(50); // No outliers
  }, 30000);
});