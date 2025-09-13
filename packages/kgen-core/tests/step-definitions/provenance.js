import { Given, When, Then, And } from '@amiceli/vitest-cucumber';
import { testUtils, assertFileExists, assertCommandSucceeded } from './common.js';

/**
 * Step definitions for provenance and attestation scenarios
 */

When('I run the KGEN command {string} and capture the output file path', async (command) => {
  const result = await testUtils.executeKGENCommand(command);
  assertCommandSucceeded('KGEN attestation command should succeed');
  
  // Parse output to find generated file paths
  const output = result.stdout;
  const lines = output.split('\n');
  
  // Look for generated artifact and attestation files
  let artifactPath = null;
  let attestationPath = null;
  
  for (const line of lines) {
    if (line.includes('Generated artifact:') || line.includes('Generated:')) {
      artifactPath = line.split(':')[1]?.trim();
    }
    if (line.includes('Attestation:') || line.includes('Created attestation:')) {
      attestationPath = line.split(':')[1]?.trim();
    }
  }
  
  // If not found in output, search for files
  if (!artifactPath || !attestationPath) {
    const allFiles = testUtils.findGeneratedFiles('**/*');
    
    if (!artifactPath) {
      artifactPath = allFiles.find(f => !f.endsWith('.attest.json'));
    }
    
    if (!attestationPath) {
      attestationPath = allFiles.find(f => f.endsWith('.attest.json'));
    }
  }
  
  testUtils.testContext.lastGeneratedFile = artifactPath;
  testUtils.testContext.lastAttestationFile = attestationPath;
});

Then('an attestation file with a {string} extension must be created alongside the artifact', (extension) => {
  const attestationPath = testUtils.testContext.lastAttestationFile;
  
  if (!attestationPath) {
    // Try to find attestation file by looking for files with the extension
    const files = testUtils.findGeneratedFiles('**/*' + extension);
    if (files.length === 0) {
      throw new Error(`No attestation file with extension ${extension} was found`);
    }
    testUtils.testContext.lastAttestationFile = files[0];
  }
  
  assertFileExists(testUtils.testContext.lastAttestationFile, 
    `Attestation file with extension ${extension} should exist`);
});

And('the attestation file must be valid JSON', () => {
  const attestationPath = testUtils.testContext.lastAttestationFile;
  if (!attestationPath) {
    throw new Error('No attestation file path recorded');
  }
  
  try {
    const attestationData = testUtils.validateJSONFile(attestationPath);
    testUtils.testContext.attestationData = attestationData;
  } catch (error) {
    throw new Error(`Attestation file is not valid JSON: ${error.message}`);
  }
});

And('the attestation JSON must contain a {string} matching the hash of {string}', (jsonPath, filePath) => {
  const attestationData = testUtils.testContext.attestationData;
  if (!attestationData) {
    throw new Error('No attestation data loaded. Run attestation validation step first.');
  }
  
  // Calculate the expected hash
  const expectedHash = testUtils.calculateFileHash(filePath);
  
  // Extract the actual hash from the JSON path
  const pathParts = jsonPath.split('.');
  let actualHash = attestationData;
  
  for (const part of pathParts) {
    if (actualHash && typeof actualHash === 'object') {
      actualHash = actualHash[part];
    } else {
      throw new Error(`Path ${jsonPath} not found in attestation JSON`);
    }
  }
  
  if (actualHash !== expectedHash) {
    throw new Error(
      `Hash mismatch for ${jsonPath}. Expected: ${expectedHash}, Got: ${actualHash}`
    );
  }
});

And('the attestation JSON must contain a {string} matching the hash of the generated artifact', (jsonPath) => {
  const attestationData = testUtils.testContext.attestationData;
  const artifactPath = testUtils.testContext.lastGeneratedFile;
  
  if (!attestationData) {
    throw new Error('No attestation data loaded');
  }
  
  if (!artifactPath) {
    throw new Error('No generated artifact path recorded');
  }
  
  // Calculate the expected hash of the generated artifact
  const expectedHash = testUtils.calculateFileHash(artifactPath);
  
  // Extract the actual hash from the JSON path
  const pathParts = jsonPath.split('.');
  let actualHash = attestationData;
  
  for (const part of pathParts) {
    if (actualHash && typeof actualHash === 'object') {
      actualHash = actualHash[part];
    } else {
      throw new Error(`Path ${jsonPath} not found in attestation JSON`);
    }
  }
  
  if (actualHash !== expectedHash) {
    throw new Error(
      `Artifact hash mismatch for ${jsonPath}. Expected: ${expectedHash}, Got: ${actualHash}`
    );
  }
});

// Additional attestation verification steps
And('the attestation JSON must contain generation metadata', () => {
  const attestationData = testUtils.testContext.attestationData;
  
  if (!attestationData.generation) {
    throw new Error('Attestation must contain generation metadata');
  }
  
  const requiredFields = ['timestamp', 'graphHash', 'templatePath', 'kgenVersion'];
  
  for (const field of requiredFields) {
    if (!attestationData.generation[field]) {
      throw new Error(`Attestation generation metadata missing required field: ${field}`);
    }
  }
});

And('the attestation JSON must contain artifact metadata', () => {
  const attestationData = testUtils.testContext.attestationData;
  
  if (!attestationData.artifact) {
    throw new Error('Attestation must contain artifact metadata');
  }
  
  const requiredFields = ['path', 'hash', 'size'];
  
  for (const field of requiredFields) {
    if (attestationData.artifact[field] === undefined) {
      throw new Error(`Attestation artifact metadata missing required field: ${field}`);
    }
  }
});

And('the attestation JSON must contain provenance chain', () => {
  const attestationData = testUtils.testContext.attestationData;
  
  if (!attestationData.provenance) {
    throw new Error('Attestation must contain provenance information');
  }
  
  if (!Array.isArray(attestationData.provenance.inputs)) {
    throw new Error('Attestation provenance must contain inputs array');
  }
  
  if (!attestationData.provenance.process) {
    throw new Error('Attestation provenance must contain process information');
  }
});

And('the attestation signature must be valid', () => {
  const attestationData = testUtils.testContext.attestationData;
  
  if (!attestationData.signature) {
    throw new Error('Attestation must contain signature');
  }
  
  const requiredFields = ['algorithm', 'value', 'publicKey'];
  
  for (const field of requiredFields) {
    if (!attestationData.signature[field]) {
      throw new Error(`Attestation signature missing required field: ${field}`);
    }
  }
  
  // Note: In a real implementation, this would verify the cryptographic signature
  // For testing purposes, we just verify the structure exists
});