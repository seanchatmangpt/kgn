#!/usr/bin/env node

import { frontmatterV1 } from '../packages/kgen-schemas/src/frontmatter-v1.mjs';
import { FrontmatterValidator } from '../packages/kgen-schemas/src/frontmatter-validator.mjs';
import { createEngine } from '../packages/kgen-core/src/engine.mjs';
import { createAdapterSuite, FsCasAdapter } from '../packages/kgen-adapters/src/index.mjs';
import fs from 'fs';
import yaml from 'js-yaml';

console.log('🧪 KGEN FRONTMATTER TEST SUITE\n');
console.log('=' .repeat(50));

const validator = new FrontmatterValidator();
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
    passed++;
  } catch (error) {
    console.log(`❌ ${name}`);
    console.log(`   Error: ${error.message}`);
    failed++;
  }
}

// Test 1: Validator accepts valid frontmatter
test('Validator accepts valid frontmatter', () => {
  const valid = validator.generateExample();
  const result = validator.validate(valid);
  if (!result.valid) throw new Error('Should be valid');
});

// Test 2: Validator rejects invalid URIs
test('Validator rejects invalid URIs', () => {
  const invalid = {
    ontologies: { main: 'http://example.com' }
  };
  const result = validator.validate(invalid);
  if (result.valid) throw new Error('Should be invalid');
});

// Test 3: Schema parsing works
test('Schema parsing works', () => {
  const fm = validator.generateExample();
  const parsed = frontmatterV1.parse(fm);
  if (!parsed.ontologies) throw new Error('Missing ontologies');
});

// Test 4: Engine accepts frontmatter
test('Engine accepts frontmatter', () => {
  const adapters = createAdapterSuite();
  const ctx = { seed: 'test', tz: 'UTC', toolchain: 'kgen/1.0' };
  const engine = createEngine(adapters, ctx);
  const fm = validator.generateExample();
  const contract = engine.loadContract(fm);
  if (!contract) throw new Error('Contract not loaded');
});

// Test 5: CAS integration works
test('CAS integration works', async () => {
  const adapters = createAdapterSuite();
  const content = 'test content';
  const hash = adapters.cas.put(content);
  const retrieved = adapters.cas.get(hash);
  if (retrieved.toString() !== content) throw new Error('CAS retrieval failed');
});

// Test 6: Full roundtrip
test('Full frontmatter roundtrip', () => {
  const original = validator.generateExample();
  const yamlStr = yaml.dump(original);
  const parsed = yaml.load(yamlStr);
  const validated = validator.validate(parsed);
  if (!validated.valid) throw new Error('Roundtrip failed');
});

// Test 7: Empty sections handled
test('Empty sections handled gracefully', () => {
  const empty = { ontologies: {}, shapes: {}, queries: {} };
  const result = validator.validate(empty);
  if (!result.valid) throw new Error('Empty should be valid');
});

// Test 8: Missing sections get defaults
test('Missing sections get defaults', () => {
  const partial = { ontologies: {} };
  const result = validator.validate(partial);
  if (!result.normalized.shapes) throw new Error('Should add default shapes');
  if (!result.normalized.queries) throw new Error('Should add default queries');
});

console.log('\n' + '=' .repeat(50));
console.log(`\n📊 TEST RESULTS: ${passed} passed, ${failed} failed\n`);

if (failed === 0) {
  console.log('🎉 ALL FRONTMATTER TESTS PASSING!');
  process.exit(0);
} else {
  console.log('⚠️  Some tests failed. Check implementation.');
  process.exit(1);
}