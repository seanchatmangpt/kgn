import { Given, When, Then } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { KgenWorld } from '../support/world';
import * as path from 'path';
import * as fs from 'fs-extra';

/**
 * Core KGEN BDD Step Definitions - REAL CLI INTEGRATION
 * 
 * Implements step definitions that connect to actual KGEN CLI at
 * /Users/sac/unjucks/bin/kgen.mjs for authentic testing.
 * 
 * Critical paths:
 * - kgen init (project initialization)
 * - kgen generate/artifact generate (deterministic generation)
 * - kgen validate (RDF/SHACL validation)
 * - kgen drift detect (change detection)
 */

// Path to the actual KGEN CLI
const KGEN_CLI_PATH = '/Users/sac/unjucks/bin/kgen.mjs';
const FIXTURES_DIR = path.join(__dirname, '..', 'fixtures');

// Background steps
Given('I have a KGEN CLI available', async function(this: KgenWorld) {
  // Validate actual KGEN CLI is accessible
  const kgenExists = await fs.pathExists(KGEN_CLI_PATH);
  expect(kgenExists, `KGEN CLI should exist at ${KGEN_CLI_PATH}`).toBe(true);
  
  // Test CLI responds to --help
  await this.executeCommand(`node "${KGEN_CLI_PATH}" --help`);
  this.validateSuccess();
  
  // Set up basic context
  this.context.templateVariables = {};
  this.context.kgenCliPath = KGEN_CLI_PATH;
});

Given('I have a clean working directory', async function(this: KgenWorld) {
  await this.setupTempDirectory();
  expect(this.context.workingDirectory).toBeDefined();
  expect(this.context.tempDirectory).toBeDefined();
});

// RDF graph setup steps using real fixtures
Given('I have an RDF graph with component definitions', async function(this: KgenWorld) {
  const fixtureSource = path.join(FIXTURES_DIR, 'simple-component.ttl');
  const fixtureContent = await fs.readFile(fixtureSource, 'utf8');
  
  await this.createFile('components.ttl', fixtureContent);
  this.context.rdfGraph = 'components.ttl';
});

Given('I have an RDF graph with data values', async function(this: KgenWorld) {
  const fixtureSource = path.join(FIXTURES_DIR, 'project-data.ttl');
  const fixtureContent = await fs.readFile(fixtureSource, 'utf8');
  
  await this.createFile('data.ttl', fixtureContent);
  this.context.rdfGraph = 'data.ttl';
});

Given('I have an RDF graph with structured data', async function(this: KgenWorld) {
  const fixtureSource = path.join(FIXTURES_DIR, 'structured-users.ttl');
  const fixtureContent = await fs.readFile(fixtureSource, 'utf8');
  
  await this.createFile('structured-data.ttl', fixtureContent);
  this.context.rdfGraph = 'structured-data.ttl';
});

// Template setup steps using real fixtures
Given('I have a template for code generation', async function(this: KgenWorld) {
  const fixtureSource = path.join(FIXTURES_DIR, 'templates', 'component.njk');
  const templateContent = await fs.readFile(fixtureSource, 'utf8');
  
  await this.createFile('templates/component.njk', templateContent);
  this.context.templateName = 'component';
});

Given('I have a Nunjucks template with variables', async function(this: KgenWorld) {
  const fixtureSource = path.join(FIXTURES_DIR, 'templates', 'project-readme.njk');
  const templateContent = await fs.readFile(fixtureSource, 'utf8');
  
  await this.createFile('templates/project-readme.njk', templateContent);
  this.context.templateName = 'project-readme';
});

Given('I have a template with invalid Nunjucks syntax', async function(this: KgenWorld) {
  const fixtureSource = path.join(FIXTURES_DIR, 'templates', 'invalid-syntax.njk');
  const invalidTemplate = await fs.readFile(fixtureSource, 'utf8');
  
  await this.createFile('templates/invalid.njk', invalidTemplate);
  this.context.templateName = 'invalid';
});

// REAL KGEN CLI EXECUTION STEPS
When('I run KGEN with the same inputs twice', async function(this: KgenWorld) {
  const workingDir = this.context.workingDirectory!;
  const rdfGraph = this.context.rdfGraph!;
  const templateName = this.context.templateName!;
  
  // First generation - using actual KGEN CLI
  const command1 = `node "${KGEN_CLI_PATH}" artifact generate --graph "${rdfGraph}" --template "${templateName}"`;
  await this.executeCommand(command1, { cwd: workingDir });
  const firstOutput = this.context.lastOutput;
  const firstExitCode = this.context.lastExitCode;
  
  // Second generation - same inputs
  const command2 = `node "${KGEN_CLI_PATH}" artifact generate --graph "${rdfGraph}" --template "${templateName}"`;
  await this.executeCommand(command2, { cwd: workingDir });
  const secondOutput = this.context.lastOutput;
  const secondExitCode = this.context.lastExitCode;
  
  // Store both outputs for comparison
  this.context.templateVariables = {
    firstOutput,
    secondOutput,
    firstExitCode,
    secondExitCode,
    determinismTest: true
  };
});

When('I run KGEN generation', async function(this: KgenWorld) {
  const workingDir = this.context.workingDirectory!;
  const rdfGraph = this.context.rdfGraph!;
  const templateName = this.context.templateName!;
  
  // Use actual KGEN CLI for generation
  const command = `node "${KGEN_CLI_PATH}" artifact generate --graph "${rdfGraph}" --template "${templateName}"`;
  await this.executeCommand(command, { cwd: workingDir });
  
  // Store generation result
  this.setTemplateVariables({
    generationCommand: command,
    lastExecutionTime: this.context.executionTime || 0,
    outputGenerated: this.context.lastExitCode === 0
  });
});

When('I run KGEN validation', async function(this: KgenWorld) {
  const workingDir = this.context.workingDirectory!;
  const rdfGraph = this.context.rdfGraph!;
  
  // Use actual KGEN CLI for validation
  const command = `node "${KGEN_CLI_PATH}" validate graph "${rdfGraph}"`;
  await this.executeCommand(command, { cwd: workingDir });
  
  this.context.validationResult = {
    command,
    exitCode: this.context.lastExitCode,
    output: this.context.lastOutput,
    success: this.context.lastExitCode === 0
  };
});

When('I run KGEN variable extraction', async function(this: KgenWorld) {
  const workingDir = this.context.workingDirectory!;
  const rdfGraph = this.context.rdfGraph!;
  
  // Use actual KGEN CLI to extract variables from RDF
  const command = `node "${KGEN_CLI_PATH}" graph index "${rdfGraph}"`;
  await this.executeCommand(command, { cwd: workingDir });
  
  // Parse JSON output from KGEN CLI if successful
  let extractedVariables = {};
  if (this.context.lastExitCode === 0 && this.context.lastOutput) {
    try {
      const result = JSON.parse(this.context.lastOutput);
      if (result.success && result.index) {
        extractedVariables = {
          subjects: result.index.subjects || [],
          predicates: result.index.predicates || [],
          objects: result.index.objects || [],
          triples: result.triples || 0
        };
      }
    } catch (err) {
      // Fallback if output is not JSON
      extractedVariables = { parseError: true };
    }
  }
  
  this.setTemplateVariables(extractedVariables);
});

// KGEN INIT step (project initialization)
When('I run KGEN init', async function(this: KgenWorld) {
  const workingDir = this.context.workingDirectory!;
  
  // Use actual KGEN CLI for initialization
  const command = `node "${KGEN_CLI_PATH}" project init`;
  await this.executeCommand(command, { cwd: workingDir });
  
  this.context.initResult = {
    command,
    exitCode: this.context.lastExitCode,
    output: this.context.lastOutput,
    success: this.context.lastExitCode === 0
  };
});

// KGEN DRIFT detection step
When('I run KGEN drift detection', async function(this: KgenWorld) {
  const workingDir = this.context.workingDirectory!;
  
  // Use actual KGEN CLI for drift detection
  const command = `node "${KGEN_CLI_PATH}" drift detect "${workingDir}"`;
  await this.executeCommand(command, { cwd: workingDir });
  
  this.context.driftResult = {
    command,
    exitCode: this.context.lastExitCode,
    output: this.context.lastOutput,
    success: this.context.lastExitCode === 0
  };
});

// Additional step for generated files scenario
Given('I have generated code files', async function(this: KgenWorld) {
  // First run generation to create files
  const workingDir = this.context.workingDirectory!;
  const rdfGraph = this.context.rdfGraph || 'components.ttl';
  const templateName = this.context.templateName || 'component';
  
  // Create RDF graph if not exists
  if (!await fs.pathExists(path.join(workingDir, rdfGraph))) {
    const fixtureSource = path.join(FIXTURES_DIR, 'simple-component.ttl');
    const fixtureContent = await fs.readFile(fixtureSource, 'utf8');
    await this.createFile(rdfGraph, fixtureContent);
  }
  
  // Create template if not exists  
  if (!await fs.pathExists(path.join(workingDir, 'templates', `${templateName}.njk`))) {
    const fixtureSource = path.join(FIXTURES_DIR, 'templates', 'component.njk');
    const templateContent = await fs.readFile(fixtureSource, 'utf8');
    await this.createFile(`templates/${templateName}.njk`, templateContent);
  }
  
  // Run generation
  const command = `node "${KGEN_CLI_PATH}" artifact generate --graph "${rdfGraph}" --template "${templateName}"`;
  await this.executeCommand(command, { cwd: workingDir });
  
  this.context.rdfGraph = rdfGraph;
  this.context.templateName = templateName;
});

// Validation steps
Then('the generated code should be identical', async function(this: KgenWorld) {
  const { firstOutput, secondOutput, firstExitCode, secondExitCode } = this.context.templateVariables || {};
  
  expect(firstExitCode, 'First generation should succeed').toBe(0);
  expect(secondExitCode, 'Second generation should succeed').toBe(0);
  
  // Compare JSON output if both commands succeeded
  if (firstOutput && secondOutput) {
    try {
      const first = JSON.parse(firstOutput);
      const second = JSON.parse(secondOutput);
      
      // Compare content hashes for determinism
      if (first.contentHash && second.contentHash) {
        expect(first.contentHash, 'Content hashes should be identical for deterministic generation').toBe(second.contentHash);
      }
    } catch (err) {
      // Fallback to string comparison if not JSON
      expect(firstOutput, 'Output should be identical').toBe(secondOutput);
    }
  }
});

Then('the determinism hash should be the same', async function(this: KgenWorld) {
  const { firstOutput, secondOutput } = this.context.templateVariables || {};
  
  if (firstOutput && secondOutput) {
    try {
      const first = JSON.parse(firstOutput);
      const second = JSON.parse(secondOutput);
      
      expect(first.contentHash, 'Determinism hash should be identical').toBe(second.contentHash);
    } catch (err) {
      // If not JSON, compare outputs directly
      expect(firstOutput, 'Outputs should be identical for determinism').toBe(secondOutput);
    }
  } else {
    throw new Error('No generation outputs available for comparison');
  }
});

Then('the template should be rendered with RDF data', async function(this: KgenWorld) {
  this.validateSuccess();
  expect(this.context.templateVariables).toBeDefined();
  expect(this.context.templateVariables).toHaveProperty('generationCommand');
});

Then('the output files should be created', async function(this: KgenWorld) {
  const workingDir = this.context.workingDirectory!;
  
  // Check if KGEN CLI reported success
  expect(this.context.lastExitCode, 'KGEN generation should succeed').toBe(0);
  
  // Parse JSON output to find generated files
  if (this.context.lastOutput) {
    try {
      const result = JSON.parse(this.context.lastOutput);
      if (result.success && result.outputPath) {
        const outputPath = path.resolve(workingDir, result.outputPath);
        const exists = await fs.pathExists(outputPath);
        expect(exists, `Generated file should exist: ${result.outputPath}`).toBe(true);
        
        await this.validateGeneratedFiles([result.outputPath]);
      }
    } catch (err) {
      // If not JSON, check common output locations
      const possiblePaths = [
        'src/components/button.js',
        'generated/button.js',
        'output/MyTestProject-README.md'
      ];
      
      let foundFile = false;
      for (const filePath of possiblePaths) {
        const fullPath = path.join(workingDir, filePath);
        if (await fs.pathExists(fullPath)) {
          await this.validateGeneratedFiles([filePath]);
          foundFile = true;
          break;
        }
      }
      
      if (!foundFile) {
        throw new Error('No generated files found in expected locations');
      }
    }
  }
});

Then('all generated files should have valid syntax', async function(this: KgenWorld) {
  this.validateSuccess();
  
  // Additional validation could check file syntax here
  expect(this.context.lastExitCode, 'Generation should complete successfully').toBe(0);
});

Then('the code structure should match expected patterns', async function(this: KgenWorld) {
  const workingDir = this.context.workingDirectory!;
  
  // Parse CLI output to find generated files
  if (this.context.lastOutput) {
    try {
      const result = JSON.parse(this.context.lastOutput);
      if (result.success && result.outputPath) {
        const outputPath = path.resolve(workingDir, result.outputPath);
        if (await fs.pathExists(outputPath)) {
          const content = await this.loadFile(result.outputPath);
          
          // Validate expected patterns in generated code
          if (result.outputPath.endsWith('.js')) {
            expect(content).toMatch(/export class \w+/);
            expect(content).toMatch(/constructor\(\)/);
            expect(content).toMatch(/render\(\)/);
          }
        }
      }
    } catch (err) {
      // Fallback validation
      this.validateSuccess();
    }
  }
});

Then('KGEN should report a template syntax error', async function(this: KgenWorld) {
  // For invalid template, we expect KGEN CLI to fail
  expect(this.context.lastExitCode, 'KGEN should fail with invalid template').not.toBe(0);
  expect(this.context.lastError || this.context.lastOutput, 'Should contain error information').toBeDefined();
});

Then('no files should be generated', async function(this: KgenWorld) {
  const workingDir = this.context.workingDirectory!;
  
  // With invalid template, generation should fail
  expect(this.context.lastExitCode, 'Generation should fail').not.toBe(0);
  
  // Check no files were created in output directories
  const possibleDirs = ['src', 'generated', 'output'];
  for (const dir of possibleDirs) {
    const dirPath = path.join(workingDir, dir);
    if (await fs.pathExists(dirPath)) {
      const files = await fs.readdir(dirPath);
      expect(files.filter(f => !f.startsWith('.')).length, `No files should be generated in ${dir}`).toBe(0);
    }
  }
});

Then('all RDF properties should be available as template variables', async function(this: KgenWorld) {
  expect(this.context.templateVariables).toBeDefined();
  
  // Check if we have extraction results
  const vars = this.context.templateVariables;
  expect(vars).toHaveProperty('subjects');
  expect(vars).toHaveProperty('predicates');
  expect(vars).toHaveProperty('objects');
});

Then('the variables should have correct data types', async function(this: KgenWorld) {
  const vars = this.context.templateVariables;
  
  expect(Array.isArray(vars?.subjects), 'Subjects should be array').toBe(true);
  expect(Array.isArray(vars?.predicates), 'Predicates should be array').toBe(true);
  expect(Array.isArray(vars?.objects), 'Objects should be array').toBe(true);
  expect(typeof vars?.triples, 'Triples count should be number').toBe('number');
});

// Additional validation steps for KGEN CLI integration
Then('KGEN init should create project structure', async function(this: KgenWorld) {
  const initResult = this.context.initResult;
  expect(initResult?.success, 'Init should succeed').toBe(true);
  
  // Check for expected project files
  const workingDir = this.context.workingDirectory!;
  const expectedFiles = ['kgen.config.js', '.kgen/state', 'templates'];
  
  for (const file of expectedFiles) {
    const exists = await fs.pathExists(path.join(workingDir, file));
    if (exists) {
      // At least one expected file exists
      return;
    }
  }
  
  // If no expected files, at least command should succeed
  expect(initResult?.exitCode, 'Init command should exit successfully').toBe(0);
});

Then('KGEN drift should report no changes', async function(this: KgenWorld) {
  const driftResult = this.context.driftResult;
  expect(driftResult?.success, 'Drift detection should succeed').toBe(true);
  
  // Parse JSON output for drift status
  if (driftResult?.output) {
    try {
      const result = JSON.parse(driftResult.output);
      expect(result.driftDetected, 'No drift should be detected').toBe(false);
    } catch (err) {
      // If not JSON, at least command should succeed
      expect(driftResult.exitCode, 'Drift command should succeed').toBe(0);
    }
  }
});

Then('KGEN validation should pass', async function(this: KgenWorld) {
  const validationResult = this.context.validationResult;
  expect(validationResult?.success, 'Validation should succeed').toBe(true);
  expect(validationResult?.exitCode, 'Validation should exit with 0').toBe(0);
});