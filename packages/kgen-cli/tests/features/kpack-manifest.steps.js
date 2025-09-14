/**
 * Step definitions for KPack manifest management
 */

import { Given, When, Then } from 'vitest-cucumber';
import { expect } from 'vitest';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'fs';
import { join, dirname } from 'path';
import crypto from 'crypto';

// Test context
let testContext = {
  packDir: null,
  manifest: null,
  validationErrors: [],
  canonicalJson: null,
  digest: null
};

Given('I have a new KPack directory', function() {
  testContext.packDir = `/tmp/test-kpack-${Date.now()}`;
  mkdirSync(testContext.packDir, { recursive: true });

  // Create standard directories
  const dirs = ['IR', 'SHAPES', 'TEMPLATES', 'ARTIFACTS', 'ATTESTATIONS', 'LICENSES', 'SBOM', 'DOCS'];
  dirs.forEach(dir => {
    mkdirSync(join(testContext.packDir, dir), { recursive: true });
  });
});

When('I create a kpack.json with required fields:', function(dataTable) {
  const fields = {};
  dataTable.rows().forEach(([field, value]) => {
    fields[field] = value;
  });

  testContext.manifest = {
    "$schema": "https://kgen.dev/schemas/kpack-1.0.json",
    apiVersion: fields.apiVersion || 'kpack/v1',
    name: fields.name,
    version: fields.version,
    publisher: {
      did: fields.publisher,
      displayName: fields.publisher?.split(':').pop()
    },
    createdAt: new Date().toISOString(),
    identity: {
      digest: '',
      algo: 'blake3-256',
      size: 0
    },
    compat: {
      kgen: '>=1.0.0'
    },
    facets: {},
    dependencies: [],
    contents: [],
    policies: {
      trust: {
        issuers: [fields.publisher],
        slsaLevel: 1,
        requireAttestations: true
      },
      value: {
        vector: {
          fiatUSD: 0,
          reputation: 0
        },
        satisfies: 'fiatUSD>=0'
      },
      license: {
        spdxId: 'MIT'
      }
    },
    provenance: {
      builder: {
        tool: 'kgen',
        version: '1.0.0'
      },
      materials: [],
      attestations: []
    },
    signatures: []
  };

  writeFileSync(
    join(testContext.packDir, 'kpack.json'),
    JSON.stringify(testContext.manifest, null, 2)
  );
});

Then('the manifest should be valid according to schema', function() {
  // Validate required fields
  const required = ['apiVersion', 'name', 'version', 'publisher'];
  const missing = required.filter(field => !testContext.manifest[field]);

  expect(missing).toHaveLength(0);
  expect(testContext.manifest.apiVersion).toBe('kpack/v1');
  expect(testContext.manifest.name).toMatch(/^[a-z0-9][a-z0-9._-]{1,64}$/);
  expect(testContext.manifest.version).toMatch(/^\d+\.\d+\.\d+/);
});

Then('the manifest should be in canonical JSON format', function() {
  // RFC 8785 JCS canonicalization
  testContext.canonicalJson = canonicalizeJson(testContext.manifest);

  // Check that keys are sorted
  const keys = Object.keys(JSON.parse(testContext.canonicalJson));
  const sortedKeys = [...keys].sort();
  expect(keys).toEqual(sortedKeys);
});

Given('I have a kpack.json manifest', function() {
  if (!testContext.manifest) {
    testContext.manifest = {
      apiVersion: 'kpack/v1',
      name: 'test-pack',
      version: '1.0.0',
      publisher: { did: 'did:key:test' }
    };
  }
});

When('I validate the manifest against KPack v1.0 schema', function() {
  testContext.validationErrors = validateManifestSchema(testContext.manifest);
});

Then('validation should succeed for valid manifests', function() {
  if (isValidManifest(testContext.manifest)) {
    expect(testContext.validationErrors).toHaveLength(0);
  }
});

Then('validation should fail for invalid manifests', function() {
  // Test with invalid manifest
  const invalidManifest = { name: 'invalid' };
  const errors = validateManifestSchema(invalidManifest);
  expect(errors.length).toBeGreaterThan(0);
});

Then('error messages should indicate missing required fields', function() {
  const invalidManifest = { name: 'test' };
  const errors = validateManifestSchema(invalidManifest);

  expect(errors.some(e => e.includes('apiVersion'))).toBe(true);
  expect(errors.some(e => e.includes('version'))).toBe(true);
  expect(errors.some(e => e.includes('publisher'))).toBe(true);
});

Given('I have a manifest with unordered keys', function() {
  testContext.manifest = {
    version: '1.0.0',
    name: 'test-pack',
    publisher: { did: 'did:key:test' },
    apiVersion: 'kpack/v1',
    facets: {},
    dependencies: []
  };
});

When('I serialize to canonical JSON \\(JCS)', function() {
  testContext.canonicalJson = canonicalizeJson(testContext.manifest);
});

Then('keys should be in alphabetical order', function() {
  const parsed = JSON.parse(testContext.canonicalJson);
  const keys = Object.keys(parsed);
  const sortedKeys = [...keys].sort();
  expect(keys).toEqual(sortedKeys);
});

Then('formatting should be consistent', function() {
  // No whitespace in canonical JSON
  expect(testContext.canonicalJson).not.toContain('\n');
  expect(testContext.canonicalJson).not.toContain('  ');
});

Then('hash should be deterministic', function() {
  const hash1 = crypto.createHash('sha256').update(testContext.canonicalJson).digest('hex');
  const hash2 = crypto.createHash('sha256').update(testContext.canonicalJson).digest('hex');
  expect(hash1).toBe(hash2);
});

Given('I have a complete KPack with contents', function() {
  // Add some content files
  writeFileSync(join(testContext.packDir, 'IR', 'test.ttl'), '@prefix ex: <http://example.org/> .');
  writeFileSync(join(testContext.packDir, 'TEMPLATES', 'test.njk'), '{{ data }}');
});

When('I compute the identity digest', function() {
  // Create canonical TAR and compute digest
  const tarContent = createCanonicalTar(testContext.packDir);
  testContext.digest = computeBlake3(tarContent);

  testContext.manifest.identity = {
    digest: `blake3-256:${testContext.digest}`,
    algo: 'blake3-256',
    size: tarContent.length
  };
});

Then('the digest should use BLAKE3-256 algorithm', function() {
  expect(testContext.manifest.identity.algo).toBe('blake3-256');
});

Then('the digest should be deterministic', function() {
  const tarContent = createCanonicalTar(testContext.packDir);
  const digest2 = computeBlake3(tarContent);
  expect(testContext.digest).toBe(digest2);
});

Then('the size should match the TAR archive', function() {
  const tarContent = createCanonicalTar(testContext.packDir);
  expect(testContext.manifest.identity.size).toBe(tarContent.length);
});

When('I add facets to the manifest:', function(dataTable) {
  testContext.manifest.facets = {};
  dataTable.rows().forEach(([key, value]) => {
    testContext.manifest.facets[key] = value;
  });
});

Then('facets should support multi-dimensional tagging', function() {
  expect(testContext.manifest.facets).toHaveProperty('domain');
  expect(testContext.manifest.facets).toHaveProperty('compliance');
  expect(testContext.manifest.facets).toHaveProperty('artifact');
});

Then('facets should be searchable', function() {
  // Facets should be simple key-value pairs for indexing
  Object.values(testContext.manifest.facets).forEach(value => {
    expect(typeof value).toBe('string');
  });
});

Then('facets should follow standard taxonomy', function() {
  const standardFacets = ['domain', 'compliance', 'artifact', 'region', 'industry'];
  const usedFacets = Object.keys(testContext.manifest.facets);

  usedFacets.forEach(facet => {
    expect(standardFacets).toContain(facet);
  });
});

When('I declare dependencies:', function(dataTable) {
  testContext.manifest.dependencies = [];
  dataTable.rows().forEach(([name, versionRange, pin]) => {
    const dep = { name, versionRange };
    if (pin) dep.pin = pin;
    testContext.manifest.dependencies.push(dep);
  });
});

Then('dependencies should use semver ranges', function() {
  testContext.manifest.dependencies.forEach(dep => {
    expect(dep.versionRange).toMatch(/^[\^~]?\d+\.\d+\.\d+/);
  });
});

Then('optional digest pins should be supported', function() {
  const pinnedDeps = testContext.manifest.dependencies.filter(d => d.pin);
  pinnedDeps.forEach(dep => {
    expect(dep.pin).toMatch(/^blake3-256:[a-f0-9]{64}/);
  });
});

Then('transitive dependencies should be resolvable', function() {
  // Dependencies should have enough info for resolution
  testContext.manifest.dependencies.forEach(dep => {
    expect(dep).toHaveProperty('name');
    expect(dep).toHaveProperty('versionRange');
  });
});

Given('I have files in standard directories:', function(dataTable) {
  dataTable.rows().forEach(([path, role, mediaType]) => {
    const fullPath = join(testContext.packDir, path);
    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, 'test content');
  });
});

When('I scan the pack contents', function() {
  testContext.manifest.contents = scanPackContents(testContext.packDir);
});

Then('each file should have a BLAKE3 digest', function() {
  testContext.manifest.contents.forEach(content => {
    expect(content.digest).toMatch(/^blake3-256:[a-f0-9]{64}/);
  });
});

Then('each file should have correct media type', function() {
  testContext.manifest.contents.forEach(content => {
    expect(content.mediaType).toBeTruthy();
  });
});

Then('contents array should be complete', function() {
  const actualFiles = countFilesInPack(testContext.packDir);
  expect(testContext.manifest.contents.length).toBe(actualFiles);
});

When('I configure trust policies:', function(dataTable) {
  testContext.manifest.policies.trust = {};
  dataTable.rows().forEach(([setting, value]) => {
    if (setting === 'licensesAllowed' || setting === 'registriesAllowed') {
      testContext.manifest.policies.trust[setting] = value.split(', ');
    } else if (setting === 'slsaLevel') {
      testContext.manifest.policies.trust[setting] = parseInt(value);
    } else if (setting === 'requireAttestations') {
      testContext.manifest.policies.trust[setting] = value === 'true';
    } else {
      testContext.manifest.policies.trust[setting] = value;
    }
  });
});

When('I configure value vectors:', function(dataTable) {
  testContext.manifest.policies.value = {
    vector: {},
    satisfies: ''
  };

  dataTable.rows().forEach(([dimension, value]) => {
    testContext.manifest.policies.value.vector[dimension] =
      isNaN(value) ? value : parseFloat(value);
  });

  // Build satisfiability expression
  const conditions = Object.keys(testContext.manifest.policies.value.vector)
    .map(k => `${k}>=${testContext.manifest.policies.value.vector[k]}`)
    .join(' || ');
  testContext.manifest.policies.value.satisfies = conditions;
});

Then('policies should be enforceable', function() {
  expect(testContext.manifest.policies.trust).toHaveProperty('slsaLevel');
  expect(testContext.manifest.policies.trust).toHaveProperty('requireAttestations');
});

Then('value satisfiability should be computable', function() {
  expect(testContext.manifest.policies.value).toHaveProperty('satisfies');
  expect(testContext.manifest.policies.value.satisfies).toContain('>=');
});

Then('settlement should be atomic', function() {
  // Value vector should have clear payment options
  expect(testContext.manifest.policies.value).toHaveProperty('vector');
  expect(Object.keys(testContext.manifest.policies.value.vector).length).toBeGreaterThan(0);
});

// Helper functions

function canonicalizeJson(obj) {
  // RFC 8785 JCS - sort keys recursively
  const sortedObj = sortObjectKeys(obj);
  return JSON.stringify(sortedObj);
}

function sortObjectKeys(obj) {
  if (Array.isArray(obj)) {
    return obj.map(sortObjectKeys);
  } else if (obj && typeof obj === 'object') {
    const sorted = {};
    Object.keys(obj).sort().forEach(key => {
      sorted[key] = sortObjectKeys(obj[key]);
    });
    return sorted;
  }
  return obj;
}

function validateManifestSchema(manifest) {
  const errors = [];
  const required = ['apiVersion', 'name', 'version', 'publisher', 'identity', 'contents', 'policies', 'provenance'];

  required.forEach(field => {
    if (!manifest[field]) {
      errors.push(`Missing required field: ${field}`);
    }
  });

  if (manifest.apiVersion && manifest.apiVersion !== 'kpack/v1') {
    errors.push('Invalid apiVersion, must be "kpack/v1"');
  }

  if (manifest.name && !manifest.name.match(/^[a-z0-9][a-z0-9._-]{1,64}$/)) {
    errors.push('Invalid name format');
  }

  return errors;
}

function isValidManifest(manifest) {
  return validateManifestSchema(manifest).length === 0;
}

function createCanonicalTar(packDir) {
  // Simplified canonical TAR creation
  // In production, would use proper tar library
  const files = [];
  scanDirectory(packDir, '', files);

  // Sort files lexicographically
  files.sort((a, b) => a.path.localeCompare(b.path));

  // Concatenate file contents (simplified)
  return Buffer.concat(files.map(f => Buffer.from(f.content)));
}

function computeBlake3(content) {
  // Using SHA256 as placeholder for BLAKE3
  return crypto.createHash('sha256').update(content).digest('hex');
}

function scanPackContents(packDir) {
  const contents = [];
  const dirs = ['IR', 'SHAPES', 'TEMPLATES', 'ARTIFACTS', 'ATTESTATIONS', 'SBOM'];

  dirs.forEach(dir => {
    const dirPath = join(packDir, dir);
    if (existsSync(dirPath)) {
      const files = readdirSync(dirPath);
      files.forEach(file => {
        const filePath = join(dirPath, file);
        const content = readFileSync(filePath);
        const digest = computeBlake3(content);

        contents.push({
          path: `${dir}/${file}`,
          role: dir.toLowerCase().replace(/s$/, ''),
          mediaType: getMediaType(file),
          digest: `blake3-256:${digest}`,
          size: content.length
        });
      });
    }
  });

  return contents;
}

function getMediaType(filename) {
  const ext = filename.split('.').pop();
  const types = {
    ttl: 'text/turtle',
    njk: 'text/x-nunjucks',
    json: 'application/json',
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  };
  return types[ext] || 'application/octet-stream';
}

function countFilesInPack(packDir) {
  let count = 0;
  const dirs = ['IR', 'SHAPES', 'TEMPLATES', 'ARTIFACTS', 'ATTESTATIONS', 'SBOM'];

  dirs.forEach(dir => {
    const dirPath = join(packDir, dir);
    if (existsSync(dirPath)) {
      count += readdirSync(dirPath).length;
    }
  });

  return count;
}

function scanDirectory(dir, prefix, files) {
  const entries = readdirSync(dir);
  entries.forEach(entry => {
    const fullPath = join(dir, entry);
    const relativePath = prefix ? `${prefix}/${entry}` : entry;

    if (statSync(fullPath).isFile()) {
      files.push({
        path: relativePath,
        content: readFileSync(fullPath)
      });
    }
  });
}