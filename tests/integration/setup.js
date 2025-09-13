// KGEN v1.0 Integration Test Setup
// Agent #9: Integration Test Strategist
//
// Global setup for integration tests that validates real system requirements

import fs from 'fs-extra';
import path from 'path';
import os from 'os';
import { beforeAll, afterAll } from 'vitest';

// Global test state
let globalTempDir;
let testStartTime;

beforeAll(async () => {
  testStartTime = Date.now();
  console.log('🚀 Starting KGEN v1.0 Integration Test Suite');

  // Create global temporary directory for integration tests
  globalTempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgen-integration-'));
  process.env.KGEN_INTEGRATION_TEMP = globalTempDir;

  // Verify system requirements
  await validateSystemRequirements();

  // Set up test fixtures
  await setupTestFixtures();

  // Validate package structure
  await validatePackageStructure();

  console.log(`✅ Integration test environment ready at: ${globalTempDir}`);
});

afterAll(async () => {
  const testDuration = Date.now() - testStartTime;
  console.log(`🎯 Integration tests completed in ${testDuration}ms`);

  // Clean up global temp directory
  if (globalTempDir && await fs.pathExists(globalTempDir)) {
    await fs.remove(globalTempDir);
  }

  // Generate test summary
  await generateTestSummary();
});

async function validateSystemRequirements() {
  console.log('🔍 Validating system requirements...');

  // Check Node.js version
  const nodeVersion = process.version;
  const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);

  if (majorVersion < 18) {
    throw new Error(`Node.js 18+ required, found ${nodeVersion}`);
  }

  // Check if running in CI environment
  const isCI = process.env.CI === 'true';
  if (isCI) {
    console.log('📋 Running in CI environment');

    // Set CI-specific configurations
    process.env.KGEN_TEST_TIMEOUT = '60000';
    process.env.KGEN_TEST_VERBOSE = 'false';
  } else {
    console.log('💻 Running in local development environment');
    process.env.KGEN_TEST_VERBOSE = 'true';
  }

  // Verify filesystem permissions
  const testDir = path.join(os.tmpdir(), 'kgen-permission-test');
  try {
    await fs.ensureDir(testDir);
    await fs.writeFile(path.join(testDir, 'test.txt'), 'test');
    await fs.remove(testDir);
  } catch (error) {
    throw new Error(`Filesystem permission error: ${error.message}`);
  }

  console.log('✅ System requirements validated');
}

async function setupTestFixtures() {
  console.log('📁 Setting up test fixtures...');

  const fixturesDir = path.join(globalTempDir, 'fixtures');
  await fs.ensureDir(fixturesDir);

  // Copy test data if it exists
  const testDataDir = path.join(process.cwd(), 'tests/test-data');
  if (await fs.pathExists(testDataDir)) {
    await fs.copy(testDataDir, path.join(fixturesDir, 'test-data'));
  } else {
    // Create minimal test fixtures
    await createMinimalTestFixtures(fixturesDir);
  }

  // Set global fixture path
  process.env.KGEN_TEST_FIXTURES = fixturesDir;

  console.log('✅ Test fixtures ready');
}

async function validatePackageStructure() {
  console.log('📦 Validating KGEN package structure...');

  const packagesDir = path.join(process.cwd(), 'packages');

  if (!(await fs.pathExists(packagesDir))) {
    throw new Error('Packages directory not found. Are you running from the KGEN root?');
  }

  // Check for required packages
  const requiredPackages = [
    'kgen-core',
    'kgen-cli',
    'kgen-templates',
    'kgen-rules',
    'test-utils'
  ];

  const packageStatus = {};

  for (const pkg of requiredPackages) {
    const pkgPath = path.join(packagesDir, pkg);
    const exists = await fs.pathExists(pkgPath);
    packageStatus[pkg] = exists ? '🟢' : '🔴';

    if (exists) {
      // Check for package.json
      const pkgJson = path.join(pkgPath, 'package.json');
      if (await fs.pathExists(pkgJson)) {
        const config = await fs.readJSON(pkgJson);
        console.log(`  ${packageStatus[pkg]} ${pkg} v${config.version || '0.0.0'}`);
      } else {
        console.log(`  🟡 ${pkg} (no package.json)`);
      }
    } else {
      console.log(`  ${packageStatus[pkg]} ${pkg} (missing)`);
    }
  }

  // Set package status for tests
  process.env.KGEN_PACKAGE_STATUS = JSON.stringify(packageStatus);

  console.log('✅ Package structure validated');
}

async function createMinimalTestFixtures(fixturesDir) {
  console.log('🔨 Creating minimal test fixtures...');

  // Create test-data directory
  const testDataDir = path.join(fixturesDir, 'test-data');
  await fs.ensureDir(testDataDir);

  // Create sample RDF graph
  const sampleGraph = `
@prefix ex: <http://example.org/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .

ex:SampleProject a ex:Project ;
  rdfs:label "Sample Project" ;
  dct:title "KGEN Integration Test Project" ;
  ex:version "1.0.0" ;
  ex:description "A sample project for KGEN integration testing" .

ex:SampleComponent a ex:Component ;
  rdfs:label "Sample Component" ;
  ex:name "SampleComponent" ;
  ex:type "javascript" ;
  ex:belongsTo ex:SampleProject .
`;

  await fs.writeFile(path.join(testDataDir, 'sample-project.ttl'), sampleGraph);

  // Create sample SHACL constraints
  const sampleShacl = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.org/> .
@prefix dct: <http://purl.org/dc/terms/> .

ex:ProjectShape a sh:NodeShape ;
  sh:targetClass ex:Project ;
  sh:property [
    sh:path dct:title ;
    sh:minCount 1 ;
    sh:datatype xsd:string ;
    sh:message "Project must have a title" ;
  ] .
`;

  await fs.writeFile(path.join(testDataDir, 'sample-shacl.ttl'), sampleShacl);

  // Create sample templates directory
  const templatesDir = path.join(testDataDir, 'sample-templates');
  await fs.ensureDir(templatesDir);

  // Create basic component template
  const componentTemplate = `// Generated by KGEN v1.0
// Component: {{ component.name }}
// Project: {{ project.name }}

class {{ component.name }} {
  constructor() {
    this.name = "{{ component.name }}";
    this.version = "{{ project.version }}";
    this.type = "{{ component.type }}";
  }

  toString() {
    return \`\${this.name} v\${this.version}\`;
  }
}

module.exports = {{ component.name }};
`;

  await fs.writeFile(path.join(templatesDir, 'component.njk'), componentTemplate);

  console.log('✅ Minimal test fixtures created');
}

async function generateTestSummary() {
  const summaryPath = path.join(process.cwd(), 'test-results/integration-summary.json');

  const summary = {
    timestamp: new Date().toISOString(),
    duration: Date.now() - testStartTime,
    environment: {
      node: process.version,
      platform: process.platform,
      ci: process.env.CI === 'true'
    },
    packages: JSON.parse(process.env.KGEN_PACKAGE_STATUS || '{}'),
    fixtures: process.env.KGEN_TEST_FIXTURES
  };

  await fs.ensureDir(path.dirname(summaryPath));
  await fs.writeJSON(summaryPath, summary, { spaces: 2 });

  console.log(`📊 Integration test summary saved to: ${summaryPath}`);
}

// Export test utilities for use in integration tests
export const integrationUtils = {
  getTempDir: () => globalTempDir,
  getFixturesDir: () => process.env.KGEN_TEST_FIXTURES,
  getPackageStatus: () => JSON.parse(process.env.KGEN_PACKAGE_STATUS || '{}'),

  // Helper to create isolated test directories
  createTestDir: async (name) => {
    const testDir = path.join(globalTempDir, 'tests', name);
    await fs.ensureDir(testDir);
    return testDir;
  },

  // Helper to copy fixtures to test directory
  copyFixtures: async (testDir, fixtures = []) => {
    const fixturesDir = process.env.KGEN_TEST_FIXTURES;

    for (const fixture of fixtures) {
      const srcPath = path.join(fixturesDir, fixture);
      const destPath = path.join(testDir, path.basename(fixture));

      if (await fs.pathExists(srcPath)) {
        await fs.copy(srcPath, destPath);
      }
    }
  }
};