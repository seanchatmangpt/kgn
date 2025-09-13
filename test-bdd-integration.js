#!/usr/bin/env node

/**
 * Quick BDD Integration Test
 * 
 * Tests that our step definitions can successfully connect to and execute
 * the real KGEN CLI for core operations.
 */

import fs from 'fs-extra';
import path from 'path';
import { execSync } from 'child_process';

const KGEN_CLI_PATH = '/Users/sac/unjucks/bin/kgen.mjs';
const FIXTURES_DIR = path.join(process.cwd(), 'features', 'fixtures');

// Helper function to parse KGEN CLI output (filters out trace messages)
function parseKgenOutput(output) {
  const lines = output.split('\n');
  const jsonStartIndex = lines.findIndex(line => line.trim().startsWith('{'));
  
  if (jsonStartIndex >= 0) {
    const jsonLines = lines.slice(jsonStartIndex);
    const jsonContent = jsonLines.join('\n').trim();
    try {
      return JSON.parse(jsonContent);
    } catch (err) {
      console.log('   🐛 JSON parsing error:', err.message);
      console.log('   🐛 Content:', jsonContent.substring(0, 100) + '...');
      return null;
    }
  }
  
  return null;
}

async function testKgenCliIntegration() {
  console.log('🧪 Testing KGEN CLI Integration...\n');
  
  let testsPassed = 0;
  let testsTotal = 0;
  
  // Test 1: CLI availability
  testsTotal++;
  console.log('1. Testing CLI availability...');
  try {
    const helpOutput = execSync(`node "${KGEN_CLI_PATH}" --help`, { encoding: 'utf8' });
    if (helpOutput.includes('KGEN - Knowledge Graph Engine')) {
      console.log('   ✅ KGEN CLI is accessible and responsive');
      testsPassed++;
    } else {
      console.log('   ❌ KGEN CLI responded but with unexpected output');
    }
  } catch (error) {
    console.log(`   ❌ KGEN CLI not accessible: ${error.message}`);
  }
  
  // Test 2: Graph operations
  testsTotal++;
  console.log('\n2. Testing graph operations...');
  try {
    const testGraphPath = path.join(FIXTURES_DIR, 'simple-component.ttl');
    if (await fs.pathExists(testGraphPath)) {
      const hashOutput = execSync(`node "${KGEN_CLI_PATH}" graph hash "${testGraphPath}"`, { encoding: 'utf8' });
      const hashResult = parseKgenOutput(hashOutput);
      
      if (hashResult && hashResult.success && hashResult.result && hashResult.result.hash) {
        console.log(`   ✅ Graph hashing works: ${hashResult.result.hash.substring(0, 16)}...`);
        testsPassed++;
      } else {
        console.log('   ❌ Graph hashing failed or returned invalid result');
        console.log('   🐛 Parsed result:', hashResult);
      }
    } else {
      console.log('   ❌ Test fixture not found');
    }
  } catch (error) {
    console.log(`   ❌ Graph hashing failed: ${error.message}`);
  }
  
  // Test 3: Template discovery
  testsTotal++;
  console.log('\n3. Testing template operations...');
  try {
    // Create temporary directory with templates
    const tempDir = path.join(process.cwd(), 'test-temp', `kgen-${Date.now()}`);
    await fs.ensureDir(path.join(tempDir, '_templates'));
    
    // Copy template fixture
    const templateSource = path.join(FIXTURES_DIR, 'templates', 'component.njk');
    const templateDest = path.join(tempDir, '_templates', 'component.njk');
    await fs.copy(templateSource, templateDest);
    
    const templatesOutput = execSync(`node "${KGEN_CLI_PATH}" templates ls`, { 
      cwd: tempDir,
      encoding: 'utf8' 
    });
    const templatesResult = parseKgenOutput(templatesOutput);
    
    if (templatesResult && templatesResult.success) {
      console.log(`   ✅ Template discovery works: found ${templatesResult.count || templatesResult.templates?.length || 0} templates`);
      testsPassed++;
    } else {
      console.log('   ❌ Template discovery failed');
      console.log('   🐛 Parsed result:', templatesResult);
    }
    
    // Cleanup
    await fs.remove(tempDir);
  } catch (error) {
    console.log(`   ❌ Template operations failed: ${error.message}`);
  }
  
  // Test 4: Artifact generation
  testsTotal++;
  console.log('\n4. Testing artifact generation...');
  try {
    // Create temporary directory
    const tempDir = path.join(process.cwd(), 'test-temp', `kgen-gen-${Date.now()}`);
    await fs.ensureDir(path.join(tempDir, '_templates'));
    
    // Copy fixtures
    const graphSource = path.join(FIXTURES_DIR, 'simple-component.ttl');
    const templateSource = path.join(FIXTURES_DIR, 'templates', 'component.njk');
    const graphDest = path.join(tempDir, 'components.ttl');
    const templateDest = path.join(tempDir, '_templates', 'component.njk');
    
    await fs.copy(graphSource, graphDest);
    await fs.copy(templateSource, templateDest);
    
    const generateOutput = execSync(`node "${KGEN_CLI_PATH}" artifact generate --graph "components.ttl" --template "component"`, { 
      cwd: tempDir,
      encoding: 'utf8' 
    });
    const generateResult = parseKgenOutput(generateOutput);
    
    if (generateResult && generateResult.success && generateResult.outputPath) {
      const generatedFilePath = path.join(tempDir, generateResult.outputPath);
      const generatedExists = await fs.pathExists(generatedFilePath);
      
      if (generatedExists) {
        console.log(`   ✅ Artifact generation works: created ${generateResult.outputPath}`);
        testsPassed++;
      } else {
        console.log('   ❌ Artifact generation reported success but file not found');
      }
    } else {
      console.log('   ❌ Artifact generation failed');
      console.log('   🐛 Parsed result:', generateResult);
    }
    
    // Cleanup
    await fs.remove(tempDir);
  } catch (error) {
    console.log(`   ❌ Artifact generation failed: ${error.message}`);
  }
  
  // Test 5: RDF indexing (variable extraction)
  testsTotal++;
  console.log('\n5. Testing RDF indexing...');
  try {
    const testGraphPath = path.join(FIXTURES_DIR, 'structured-users.ttl');
    if (await fs.pathExists(testGraphPath)) {
      const indexOutput = execSync(`node "${KGEN_CLI_PATH}" graph index "${testGraphPath}"`, { encoding: 'utf8' });
      const indexResult = parseKgenOutput(indexOutput);
      
      if (indexResult && indexResult.success && indexResult.triples > 0) {
        console.log(`   ✅ RDF indexing works: found ${indexResult.triples} triples`);
        testsPassed++;
      } else {
        console.log('   ❌ RDF indexing failed or returned no data');
        console.log('   🐛 Parsed result:', indexResult);
      }
    } else {
      console.log('   ❌ Test fixture not found');
    }
  } catch (error) {
    console.log(`   ❌ RDF indexing failed: ${error.message}`);
  }
  
  // Results summary
  console.log('\n' + '='.repeat(50));
  console.log(`📊 BDD Integration Test Results: ${testsPassed}/${testsTotal} passed`);
  
  if (testsPassed === testsTotal) {
    console.log('🎉 All tests passed! BDD step definitions should work correctly with real KGEN CLI.');
    process.exit(0);
  } else {
    console.log(`⚠️  ${testsTotal - testsPassed} tests failed. Check KGEN CLI integration.`);
    process.exit(1);
  }
}

// Run the test
testKgenCliIntegration().catch(error => {
  console.error('💥 Integration test crashed:', error);
  process.exit(1);
});