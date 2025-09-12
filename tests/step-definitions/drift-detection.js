import { Given, When, Then, And } from '@amiceli/vitest-cucumber';
import { testUtils, assertCommandFailed } from './common.js';

/**
 * Step definitions for drift detection scenarios
 */

Given('a set of artifacts has been generated from {string}', async (graphFile) => {
  // First generate some artifacts to establish baseline
  await testUtils.executeKGENCommand(`artifact generate --graph ${graphFile} --template code/component --output ./generated/component.js`);
  await testUtils.executeKGENCommand(`artifact generate --graph ${graphFile} --template config/deployment --output ./generated/deployment.yaml`);
  
  // Record the generated files
  const generatedFiles = testUtils.findGeneratedFiles('generated/**/*');
  testUtils.testContext.baselineFiles = generatedFiles;
});

Given('a project lockfile exists', () => {
  // Create a KGEN lockfile that tracks the state of generated artifacts
  const lockfileContent = {
    version: "1.0.0",
    generated: Date.now(),
    artifacts: [],
    graphHash: null,
    dependencies: {}
  };
  
  // Calculate hashes for existing generated files
  const generatedFiles = testUtils.testContext.baselineFiles || [];
  
  for (const file of generatedFiles) {
    if (testUtils.fileExists(file)) {
      const hash = testUtils.calculateFileHash(file);
      lockfileContent.artifacts.push({
        path: file,
        hash: hash,
        generated: Date.now(),
        source: {
          graph: "knowledge/project-data.ttl",
          template: file.includes('component') ? 'code/component' : 'config/deployment'
        }
      });
    }
  }
  
  // Calculate hash of the knowledge graph
  if (testUtils.fileExists('knowledge/project-data.ttl')) {
    lockfileContent.graphHash = testUtils.calculateFileHash('knowledge/project-data.ttl');
  }
  
  testUtils.createFile('.kgen/lockfile.json', JSON.stringify(lockfileContent, null, 2));
  testUtils.testContext.originalLockfile = lockfileContent;
});

When('I make a semantic change to the {string} file', (filePath) => {
  // Read the current knowledge graph
  const currentContent = testUtils.readFile(filePath);
  
  // Make a semantic change (add a new component)
  const semanticChange = `

<http://example.org/component/new> a kgen:Component ;
    rdfs:label "New Component" ;
    dct:description "A newly added component that changes semantics" ;
    kgen:hasProperty "newProp" ;
    kgen:implementsInterface "NewInterface" ;
    kgen:hasMethod "newMethod" .

<http://example.org/project/test> kgen:hasComponent <http://example.org/component/new> .`;
  
  const updatedContent = currentContent + semanticChange;
  testUtils.createFile(filePath, updatedContent);
  
  // Store the change for verification
  testUtils.testContext.graphModified = true;
  testUtils.testContext.modifiedGraph = filePath;
});

When('I run the KGEN command {string}', async (command) => {
  const result = await testUtils.executeKGENCommand(command);
  
  // Store the result for assertion
  testUtils.testContext.lastCommandResult = result;
});

Then('the command must exit with code {int}', (expectedExitCode) => {
  const actualExitCode = testUtils.getLastExitCode();
  
  if (actualExitCode !== expectedExitCode) {
    throw new Error(`Expected exit code ${expectedExitCode}, but got ${actualExitCode}`);
  }
  
  assertCommandFailed(expectedExitCode, `Command should fail with exit code ${expectedExitCode} due to drift detection`);
});

// Additional drift detection steps

Given('the lockfile contains baseline artifact hashes', () => {
  const lockfile = testUtils.testContext.originalLockfile;
  
  if (!lockfile || !lockfile.artifacts || lockfile.artifacts.length === 0) {
    throw new Error('Lockfile must contain artifact hashes for drift detection');
  }
});

When('I modify an existing generated artifact', () => {
  const generatedFiles = testUtils.testContext.baselineFiles || [];
  
  if (generatedFiles.length === 0) {
    throw new Error('No baseline files to modify');
  }
  
  // Modify the first generated file
  const fileToModify = generatedFiles[0];
  const currentContent = testUtils.readFile(fileToModify);
  const modifiedContent = currentContent + '\n// This modification should be detected by drift detection';
  
  testUtils.createFile(fileToModify, modifiedContent);
  testUtils.testContext.modifiedArtifact = fileToModify;
});

Then('the drift detection should report the modified artifact', () => {
  const output = testUtils.getLastCommandOutput();
  const modifiedFile = testUtils.testContext.modifiedArtifact;
  
  if (!output.includes(modifiedFile) && !output.includes('drift detected')) {
    throw new Error(`Drift detection should report modified artifact: ${modifiedFile}`);
  }
});

When('I run drift detection with verbose output', async () => {
  const result = await testUtils.executeKGENCommand('artifact drift ./generated --exit-code --verbose');
  testUtils.testContext.lastCommandResult = result;
});

Then('the output should contain drift details', () => {
  const output = testUtils.getLastCommandOutput();
  
  const requiredDetails = [
    'drift detected',
    'hash mismatch',
    'expected',
    'actual'
  ];
  
  for (const detail of requiredDetails) {
    if (!output.toLowerCase().includes(detail.toLowerCase())) {
      throw new Error(`Drift output should contain: ${detail}`);
    }
  }
});

Given('no lockfile exists', () => {
  // Ensure no lockfile exists
  if (testUtils.fileExists('.kgen/lockfile.json')) {
    // Remove the lockfile
    const workingDir = testUtils.getWorkingDir();
    const fs = require('fs');
    const path = require('path');
    fs.unlinkSync(path.join(workingDir, '.kgen/lockfile.json'));
  }
});

Then('the command should create a new lockfile', () => {
  if (!testUtils.fileExists('.kgen/lockfile.json')) {
    throw new Error('Drift detection should create a lockfile when none exists');
  }
  
  // Validate the lockfile structure
  const lockfile = testUtils.validateJSONFile('.kgen/lockfile.json');
  
  if (!lockfile.version || !lockfile.artifacts) {
    throw new Error('Generated lockfile should have version and artifacts');
  }
});

Then('the command should exit with code 0', () => {
  const exitCode = testUtils.getLastExitCode();
  
  if (exitCode !== 0) {
    throw new Error(`Expected exit code 0 (no drift when creating initial lockfile), got ${exitCode}`);
  }
});

When('I regenerate artifacts without changing the graph', async () => {
  // Regenerate the same artifacts without changing the knowledge graph
  await testUtils.executeKGENCommand('artifact generate --graph knowledge/project-data.ttl --template code/component --output ./generated/component.js');
  await testUtils.executeKGENCommand('artifact generate --graph knowledge/project-data.ttl --template config/deployment --output ./generated/deployment.yaml');
});

Then('drift detection should pass with no changes detected', async () => {
  const result = await testUtils.executeKGENCommand('artifact drift ./generated --exit-code');
  
  const exitCode = testUtils.getLastExitCode();
  if (exitCode !== 0) {
    throw new Error(`Expected no drift (exit code 0), but got exit code ${exitCode}`);
  }
  
  const output = result.stdout;
  if (!output.includes('No drift detected') && !output.includes('All artifacts up to date')) {
    throw new Error('Output should indicate no drift was detected');
  }
});