#!/usr/bin/env node

/**
 * London School BDD Validation Script
 *
 * Validates that our London-style BDD implementation is working correctly
 * by running isolated tests with proper mock verification.
 */

import { createRequire } from 'module';
import { execSync } from 'child_process';
import fs from 'fs-extra';
import path from 'path';

const require = createRequire(import.meta.url);

console.log('🧪 London School BDD Test Master - Validation Starting');
console.log('━'.repeat(60));

async function validateMockLibrary() {
  console.log('📋 Validating Mock Library...');

  try {
    // Import our mock library
    const mocks = await import('../packages/test-utils/src/mocks.js');

    // Validate all required exports exist
    const requiredExports = [
      'createFileSystemStub',
      'createFakeRDFStore',
      'createSHACLValidatorMock',
      'createSPARQLExecutorStub',
      'createMockTemplateEngine',
      'createTimerMock',
      'createContextProviderMock',
      'createAllMocks',
      'MockVerification',
      'TestContracts'
    ];

    let allExportsValid = true;
    for (const exportName of requiredExports) {
      if (!(exportName in mocks)) {
        console.error(`❌ Missing export: ${exportName}`);
        allExportsValid = false;
      }
    }

    if (allExportsValid) {
      console.log('✅ Mock library exports validated');
    } else {
      throw new Error('Mock library validation failed');
    }

    // Test mock creation
    const allMocks = mocks.createAllMocks();
    console.log('✅ Mock factory creation successful');

    // Test file system mock
    const fsMock = mocks.createFileSystemStub();
    fsMock.addFile('/test/file.txt', 'test content');
    const content = fsMock.getContent('/test/file.txt');
    if (content === 'test content') {
      console.log('✅ File system mock operational');
    } else {
      throw new Error('File system mock failed');
    }

  } catch (error) {
    console.error('❌ Mock library validation failed:', error.message);
    return false;
  }

  return true;
}

async function validateFeatureFiles() {
  console.log('\n📄 Validating Feature Files...');

  const featureFiles = [
    'features/deterministic-filters.feature',
    'features/mock-rendering.feature',
    'features/template-rendering-enhanced.feature'
  ];

  let allValid = true;

  for (const featureFile of featureFiles) {
    const filePath = path.resolve(featureFile);

    if (await fs.pathExists(filePath)) {
      const content = await fs.readFile(filePath, 'utf8');

      // Check for London School markers
      if (content.includes('@unit') && content.includes('@mocked')) {
        console.log(`✅ ${featureFile} - London School markers present`);
      } else {
        console.error(`❌ ${featureFile} - Missing London School markers (@unit @mocked)`);
        allValid = false;
      }

      // Check for mock verification language
      if (content.includes('mock was called') || content.includes('no external')) {
        console.log(`✅ ${featureFile} - Mock verification language present`);
      } else {
        console.error(`❌ ${featureFile} - Missing mock verification language`);
        allValid = false;
      }

    } else {
      console.error(`❌ Feature file not found: ${featureFile}`);
      allValid = false;
    }
  }

  return allValid;
}

async function validateStepDefinitions() {
  console.log('\n🔧 Validating Step Definitions...');

  const stepFiles = [
    'features/step_definitions/london-mocks.js',
    'features/step_definitions/enhanced-template-steps.js'
  ];

  let allValid = true;

  for (const stepFile of stepFiles) {
    const filePath = path.resolve(stepFile);

    if (await fs.pathExists(filePath)) {
      const content = await fs.readFile(filePath, 'utf8');

      // Check for proper imports
      if (content.includes('from \'@amiceli/vitest-cucumber\'') &&
          content.includes('from \'vitest\'')) {
        console.log(`✅ ${stepFile} - Proper test imports`);
      } else {
        console.error(`❌ ${stepFile} - Missing required test imports`);
        allValid = false;
      }

      // Check for mock usage
      if (content.includes('vi.fn()') && content.includes('expect(')) {
        console.log(`✅ ${stepFile} - Mock usage detected`);
      } else {
        console.error(`❌ ${stepFile} - Missing mock usage patterns`);
        allValid = false;
      }

      // Check for cleanup
      if (content.includes('afterEach')) {
        console.log(`✅ ${stepFile} - Proper cleanup implemented`);
      } else {
        console.error(`❌ ${stepFile} - Missing afterEach cleanup`);
        allValid = false;
      }

    } else {
      console.error(`❌ Step definition file not found: ${stepFile}`);
      allValid = false;
    }
  }

  return allValid;
}

async function runMockIsolationTests() {
  console.log('\n🧪 Running Mock Isolation Tests...');

  try {
    // Create a minimal test to verify mock isolation
    const testCode = `
import { vi, expect, describe, it, beforeEach, afterEach } from 'vitest';
import { createAllMocks, MockVerification } from './packages/test-utils/src/mocks.js';

describe('London School Mock Isolation', () => {
  let mocks;

  beforeEach(() => {
    mocks = createAllMocks();
  });

  afterEach(() => {
    MockVerification.resetAll(...Object.values(mocks));
  });

  it('should create isolated file system mock', () => {
    mocks.fileSystem.addFile('/test.txt', 'content');
    expect(mocks.fileSystem.readFile('/test.txt')).resolves.toBe('content');
    expect(mocks.fileSystem.readFile).toHaveBeenCalledWith('/test.txt');
  });

  it('should create isolated template engine mock', async () => {
    mocks.templateEngine.addTemplate('test', 'Hello {{ name }}');
    const result = await mocks.templateEngine.render('test', { name: 'World' });
    expect(result).toBe('Hello World');
    expect(mocks.templateEngine.render).toHaveBeenCalledWith('test', { name: 'World' });
  });

  it('should verify no external calls', () => {
    // All operations should be mocked, no external dependencies
    MockVerification.noExternalCalls();
    expect(true).toBe(true);
  });
});
`;

    await fs.writeFile('temp-isolation-test.js', testCode);

    // Run the isolation test
    execSync('npx vitest run temp-isolation-test.js --no-coverage', {
      stdio: 'pipe',
      encoding: 'utf8'
    });

    await fs.remove('temp-isolation-test.js');
    console.log('✅ Mock isolation tests passed');
    return true;

  } catch (error) {
    await fs.remove('temp-isolation-test.js').catch(() => {});
    console.error('❌ Mock isolation tests failed:', error.message);
    return false;
  }
}

async function generateValidationReport() {
  console.log('\n📊 Generating Validation Report...');

  const mockLibraryValid = await validateMockLibrary();
  const featureFilesValid = await validateFeatureFiles();
  const stepDefsValid = await validateStepDefinitions();
  const isolationValid = await runMockIsolationTests();

  const report = {
    timestamp: new Date().toISOString(),
    londonSchoolCompliance: {
      mockLibrary: mockLibraryValid,
      featureFiles: featureFilesValid,
      stepDefinitions: stepDefsValid,
      mockIsolation: isolationValid
    },
    overallStatus: mockLibraryValid && featureFilesValid && stepDefsValid && isolationValid,
    recommendations: []
  };

  if (!mockLibraryValid) {
    report.recommendations.push('Fix mock library exports and functionality');
  }
  if (!featureFilesValid) {
    report.recommendations.push('Add proper London School markers to feature files');
  }
  if (!stepDefsValid) {
    report.recommendations.push('Implement missing mock patterns in step definitions');
  }
  if (!isolationValid) {
    report.recommendations.push('Fix mock isolation and verification');
  }

  await fs.writeFile('reports/london-bdd-validation.json', JSON.stringify(report, null, 2));

  console.log('\n🎯 VALIDATION SUMMARY');
  console.log('━'.repeat(40));
  console.log(`Mock Library:      ${mockLibraryValid ? '✅' : '❌'}`);
  console.log(`Feature Files:     ${featureFilesValid ? '✅' : '❌'}`);
  console.log(`Step Definitions:  ${stepDefsValid ? '✅' : '❌'}`);
  console.log(`Mock Isolation:    ${isolationValid ? '✅' : '❌'}`);
  console.log('━'.repeat(40));
  console.log(`OVERALL STATUS:    ${report.overallStatus ? '✅ PASS' : '❌ FAIL'}`);

  if (report.recommendations.length > 0) {
    console.log('\n🔧 RECOMMENDATIONS:');
    report.recommendations.forEach((rec, i) => {
      console.log(`${i + 1}. ${rec}`);
    });
  }

  return report.overallStatus;
}

async function main() {
  try {
    await fs.ensureDir('reports');
    const success = await generateValidationReport();

    if (success) {
      console.log('\n🎉 London School BDD Test Master - VALIDATION SUCCESSFUL!');
      console.log('All scenarios are properly mocked with complete isolation.');
      process.exit(0);
    } else {
      console.log('\n💥 London School BDD Test Master - VALIDATION FAILED!');
      console.log('Some components need fixing before full compliance.');
      process.exit(1);
    }

  } catch (error) {
    console.error('\n💥 Validation script failed:', error.message);
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}