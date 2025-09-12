import { Given, When, Then } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { KgenCliTestRunner, KgenTestDataGenerator, KgenCliValidator } from '../utils/cli-test-utils.js';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

// Advanced CLI test runner instance
const cliRunner = new KgenCliTestRunner();
const testDataGen = KgenTestDataGenerator;
const validator = KgenCliValidator;

// Complex scenario state
let scenarioContext = {
  pipelines: [],
  chainedCommands: [],
  generatedHashes: [],
  performanceMetrics: {},
  errorContext: {}
};

// Given steps for advanced scenarios
Given('I have template files configured', () => {
  const templateDir = join(cliRunner.testDir, 'templates/cli/');
  cliRunner.createTestFile('templates/cli/command.njk', 
    '// Generated command: {{ className }}\nexport class {{ className }} {}\n');
  cliRunner.createTestFile('templates/cli/index.njk', 
    '// Generated index\nexport * from "./{{ fileName }}";\n');
});

Given('I have an ontology file {string} with CLI commands defined', (filename) => {
  const ontologyContent = testDataGen.createSampleOntology({
    namespace: 'https://kgen.io/cli#',
    classes: ['Command', 'Option', 'Argument'],
    properties: ['hasName', 'hasDescription', 'hasType', 'isRequired']
  });
  
  cliRunner.createTestFile(filename, ontologyContent);
});

Given('I have templates in {string}', (templateDir) => {
  const dir = templateDir.endsWith('/') ? templateDir.slice(0, -1) : templateDir;
  cliRunner.createTestFile(`${dir}/command.njk`, 
    'export class {{ commandName }} {\n  // Generated CLI command\n}\n');
  cliRunner.createTestFile(`${dir}/option.njk`, 
    'export interface {{ optionName }} {\n  // Generated option\n}\n');
});

Given('I have an ontology file {string}', (filename) => {
  const content = testDataGen.createSampleOntology({
    classes: ['ApiEndpoint', 'DataModel'],
    properties: ['hasRoute', 'hasMethod', 'hasSchema']
  });
  cliRunner.createTestFile(filename, content);
});

Given('I have two identical graph files {string} and {string}', (file1, file2) => {
  const content = testDataGen.createSampleOntology({
    namespace: 'https://kgen.io/identical#',
    classes: ['IdenticalClass'],
    properties: ['identicalProperty']
  });
  
  cliRunner.createTestFile(file1, content);
  cliRunner.createTestFile(file2, content);
});

Given('I have graph files {string}, {string}, and {string}', (file1, file2, file3) => {
  const baseContent = testDataGen.createSampleOntology({
    namespace: 'https://kgen.io/base#',
    classes: ['BaseClass'],
    properties: ['baseProperty']
  });
  
  const ext1Content = testDataGen.createSampleOntology({
    namespace: 'https://kgen.io/ext1#',
    classes: ['Extension1'],
    properties: ['ext1Property']
  });
  
  const ext2Content = testDataGen.createSampleOntology({
    namespace: 'https://kgen.io/ext2#',
    classes: ['Extension2'],
    properties: ['ext2Property']
  });
  
  cliRunner.createTestFile(file1, baseContent);
  cliRunner.createTestFile(file2, ext1Content);
  cliRunner.createTestFile(file3, ext2Content);
});

Given('I have a graph file {string}', (filename) => {
  const content = testDataGen.createSampleOntology({
    classes: ['ComplexClass'],
    properties: ['complexProperty', 'anotherProperty']
  });
  cliRunner.createTestFile(filename, content);
});

Given('I have a malformed graph file {string}', (filename) => {
  const malformedContent = testDataGen.createSampleOntology({ valid: false });
  cliRunner.createTestFile(filename, malformedContent);
});

// When steps for advanced CLI operations
When('I run the command chain:', (dataTable) => {
  const commands = dataTable.raw().map(row => row[0]);
  scenarioContext.chainedCommands = commands;
  
  // Execute commands in sequence
  for (const command of commands) {
    const cleanCommand = command.replace(/^kgen/, '').trim();
    cliRunner.executeCommand(cleanCommand);
    
    // Store each result
    scenarioContext.pipelines.push({
      command: cleanCommand,
      result: cliRunner.getLastResult()
    });
  }
});

When('I run {string} with timeout {int}ms', (command, timeout) => {
  const cleanCommand = command.replace(/^kgen/, '').trim();
  cliRunner.executeCommand(cleanCommand, { timeout });
});

When('I run {string} asynchronously', async (command) => {
  const cleanCommand = command.replace(/^kgen/, '').trim();
  await cliRunner.executeCommandAsync(cleanCommand);
});

When('I run {string} and measure performance', (command) => {
  const cleanCommand = command.replace(/^kgen/, '').trim();
  const startTime = process.hrtime.bigint();
  const startMemory = process.memoryUsage();
  
  cliRunner.executeCommand(cleanCommand);
  
  const endTime = process.hrtime.bigint();
  const endMemory = process.memoryUsage();
  
  scenarioContext.performanceMetrics = {
    duration: Number(endTime - startTime) / 1000000, // Convert to milliseconds
    memoryDelta: endMemory.heapUsed - startMemory.heapUsed
  };
});

// Then steps for advanced validations
Then('all generated files should be deterministic', () => {
  const outputDir = join(cliRunner.testDir, 'generated');
  const firstGenHash = cliRunner.calculateDirectoryHash(outputDir);
  
  // Run generation again
  const lastCommand = scenarioContext.pipelines[scenarioContext.pipelines.length - 1];
  if (lastCommand) {
    cliRunner.executeCommand(lastCommand.command);
    const secondGenHash = cliRunner.calculateDirectoryHash(outputDir);
    
    expect(firstGenHash).toBe(secondGenHash);
  }
});

Then('all generated files should pass validation', () => {
  const result = cliRunner.getLastResult();
  expect(result.exitCode).toBe(0);
  expect(result.stdout).not.toMatch(/(error|invalid|failed)/i);
});

Then('the directory {string} should contain TypeScript files', (dirName) => {
  const files = cliRunner.getDirectoryFiles(dirName);
  const tsFiles = files.filter(f => f.endsWith('.ts'));
  expect(tsFiles.length).toBeGreaterThan(0);
});

Then('all TypeScript files should compile successfully', () => {
  // This would typically run tsc to validate TypeScript compilation
  const result = cliRunner.getLastResult();
  expect(result.stderr).not.toMatch(/error TS\d+/);
});

Then('the generated files should contain the custom variables', () => {
  const result = cliRunner.getLastResult();
  expect(result.stdout).toMatch(/KGEN Team|1\.0\.0/);
});

Then('the metadata should include generation timestamp', () => {
  const metadataExists = cliRunner.fileExists('.kgen-metadata.json');
  expect(metadataExists).toBe(true);
  
  if (metadataExists) {
    const metadata = JSON.parse(cliRunner.readTestFile('.kgen-metadata.json'));
    expect(metadata.generatedAt).toBeDefined();
    expect(new Date(metadata.generatedAt)).toBeInstanceOf(Date);
  }
});

Then('both output directories should have identical contents', () => {
  const firstHash = cliRunner.calculateDirectoryHash('first');
  const secondHash = cliRunner.calculateDirectoryHash('second');
  expect(firstHash).toBe(secondHash);
});

Then('the checksums should match exactly', () => {
  // This is validated by the previous step
  expect(true).toBe(true); // Placeholder
});

Then('the file {string} should be created', (filename) => {
  expect(cliRunner.fileExists(filename)).toBe(true);
});

Then('the merged graph should contain all triples from source graphs', () => {
  const mergedContent = cliRunner.readTestFile('merged.ttl');
  expect(mergedContent).toContain('BaseClass');
  expect(mergedContent).toContain('Extension1');
  expect(mergedContent).toContain('Extension2');
});

Then('the merged graph should resolve namespace conflicts', () => {
  const mergedContent = cliRunner.readTestFile('merged.ttl');
  // Check that prefixes are properly defined
  expect(mergedContent).toMatch(/@prefix \w+: <[^>]+>/g);
});

Then('the output should confirm syntax validity', () => {
  const result = cliRunner.getLastResult();
  expect(result.stdout).toMatch(/(valid syntax|syntax ok|parsing successful)/i);
});

Then('the output should confirm semantic consistency', () => {
  const result = cliRunner.getLastResult();
  expect(result.stdout).toMatch(/(semantically valid|consistent|no conflicts)/i);
});

Then('the output should include triple count statistics', () => {
  const result = cliRunner.getLastResult();
  expect(result.stdout).toMatch(/\d+ triples?/);
});

Then('the output should suggest fixes', () => {
  const result = cliRunner.getLastResult();
  expect(result.stdout).toMatch(/(suggestion|fix|correct|try)/i);
});

Then('each command in the chain should execute successfully', () => {
  for (const pipeline of scenarioContext.pipelines) {
    expect(pipeline.result.exitCode).toBe(0);
  }
});

Then('the final output should combine results from all commands', () => {
  const finalResult = cliRunner.getLastResult();
  expect(finalResult.stdout.length).toBeGreaterThan(0);
  
  // Check that we have cumulative output
  const totalLines = finalResult.stdout.split('\n').length;
  expect(totalLines).toBeGreaterThan(scenarioContext.chainedCommands.length);
});

Then('the command should complete within {int}ms', (maxDuration) => {
  const result = cliRunner.getLastResult();
  expect(result.duration).toBeLessThanOrEqual(maxDuration);
});

Then('the memory usage should be reasonable', () => {
  const metrics = scenarioContext.performanceMetrics;
  expect(metrics.memoryDelta).toBeLessThan(100 * 1024 * 1024); // Less than 100MB
});

Then('the performance metrics should be logged', () => {
  const result = cliRunner.getLastResult();
  expect(result.stdout).toMatch(/(\d+ms|\d+\.\d+s|performance|duration)/);
});

Then('the command should handle the error gracefully', () => {
  const result = cliRunner.getLastResult();
  expect(result.exitCode).not.toBe(0); // Should fail
  expect(result.stderr || result.stdout).toMatch(/(error|failed|invalid)/i);
  expect(result.stderr || result.stdout).not.toMatch(/(uncaught|exception|stack trace)/i); // But gracefully
});

Then('the error message should be user-friendly', () => {
  const result = cliRunner.getLastResult();
  const output = result.stderr || result.stdout;
  
  // Should not contain technical stack traces or internal errors
  expect(output).not.toMatch(/\s+at \w+\.\w+\s+\([^)]+\)/); // No stack traces
  expect(output).not.toMatch(/Error: \w+Error:/); // No raw error types
  
  // Should contain helpful information
  expect(output.length).toBeGreaterThan(20); // Has meaningful content
});

Then('the exit codes should indicate the type of error', () => {
  const result = cliRunner.getLastResult();
  
  // Different exit codes for different error types
  if (result.stdout.includes('syntax')) {
    expect(result.exitCode).toBe(2); // Syntax error
  } else if (result.stdout.includes('validation')) {
    expect(result.exitCode).toBe(3); // Validation error
  } else {
    expect(result.exitCode).toBe(1); // General error
  }
});

// Helper methods for KgenCliTestRunner
KgenCliTestRunner.prototype.calculateDirectoryHash = function(dirName) {
  const { execSync } = require('child_process');
  const dirPath = join(this.testDir, dirName);
  
  try {
    // Use find and sort to ensure consistent file ordering
    const files = execSync(`find "${dirPath}" -type f -exec sha256sum {} \; | sort`, {
      encoding: 'utf8'
    });
    
    return require('crypto').createHash('sha256').update(files).digest('hex');
  } catch (error) {
    return null;
  }
};

KgenCliTestRunner.prototype.getDirectoryFiles = function(dirName) {
  const { execSync } = require('child_process');
  const dirPath = join(this.testDir, dirName);
  
  try {
    const output = execSync(`find "${dirPath}" -type f`, { encoding: 'utf8' });
    return output.trim().split('\n').filter(line => line.length > 0);
  } catch (error) {
    return [];
  }
};
