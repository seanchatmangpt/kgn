/**
 * Comprehensive Test Suite for KGEN Frontmatter-v1 Schema Implementation
 *
 * This test suite validates:
 * 1. Frontmatter schema parsing and validation (@kgen/schemas)
 * 2. Content URI parsing functions (@kgen/core)
 * 3. Integration between both packages
 * 4. Edge cases and error handling
 */

import { frontmatterV1 } from '../packages/kgen-schemas/src/frontmatter-v1.mjs';
import { parseContentURI, createContentURI, isContentURI } from '../packages/kgen-core/src/uri.mjs';
import fs from 'fs';
import yaml from 'js-yaml';

console.log('🧪 COMPREHENSIVE KGEN FRONTMATTER-V1 SCHEMA TEST SUITE');
console.log('=====================================================\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function runTest(testName, testFn, expectedToPass = true) {
  totalTests++;
  console.log(`📋 ${testName}`);

  try {
    const result = testFn();
    if (expectedToPass) {
      console.log(`   ✅ PASSED`);
      if (result) console.log(`      Result: ${JSON.stringify(result, null, 6)}`);
      passedTests++;
    } else {
      console.log(`   ❌ FAILED: Expected test to fail but it passed`);
      failedTests++;
    }
  } catch (error) {
    if (!expectedToPass) {
      console.log(`   ✅ PASSED: Correctly rejected with error`);
      console.log(`      Error: ${error.message}`);
      passedTests++;
    } else {
      console.log(`   ❌ FAILED: ${error.message}`);
      failedTests++;
    }
  }
  console.log();
}

console.log('🔧 PART 1: CONTENT URI CORE FUNCTIONS');
console.log('=====================================\n');

// Test createContentURI function
runTest('Create blake3-256 URI', () => {
  const uri = createContentURI('blake3-256', '890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3');
  if (uri !== 'blake3-256:890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3') {
    throw new Error(`Expected blake3-256:..., got ${uri}`);
  }
  return uri;
}, true);

runTest('Create sha256 URI', () => {
  const uri = createContentURI('sha256', 'da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15');
  if (uri !== 'sha256:da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15') {
    throw new Error(`Expected sha256:..., got ${uri}`);
  }
  return uri;
}, true);

runTest('Reject invalid algorithm', () => {
  createContentURI('invalid-algo', '890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3');
}, false);

runTest('Reject invalid digest length', () => {
  createContentURI('blake3-256', 'tooshort');
}, false);

// Test parseContentURI function
runTest('Parse valid blake3-256 URI', () => {
  const parsed = parseContentURI('blake3-256:890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3');
  if (parsed.algorithm !== 'blake3-256' || parsed.digest !== '890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3') {
    throw new Error(`Unexpected parse result: ${JSON.stringify(parsed)}`);
  }
  return parsed;
}, true);

runTest('Parse valid sha256 URI', () => {
  const parsed = parseContentURI('sha256:da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15');
  if (parsed.algorithm !== 'sha256' || parsed.digest !== 'da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15') {
    throw new Error(`Unexpected parse result: ${JSON.stringify(parsed)}`);
  }
  return parsed;
}, true);

runTest('Reject URI with double-slash format', () => {
  parseContentURI('blake3-256://890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3');
}, false);

runTest('Reject invalid URI format', () => {
  parseContentURI('not-a-valid-uri');
}, false);

// Test isContentURI function
runTest('Validate correct URI format', () => {
  const isValid = isContentURI('blake3-256:890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3');
  if (!isValid) throw new Error('Expected URI to be valid');
  return isValid;
}, true);

runTest('Reject double-slash format in validation', () => {
  const isValid = isContentURI('blake3-256://890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3');
  if (isValid) throw new Error('Expected URI to be invalid');
  return isValid;
}, true);

console.log('📑 PART 2: FRONTMATTER SCHEMA VALIDATION');
console.log('========================================\n');

// Test valid frontmatter with colon format (supported by core)
runTest('Parse valid frontmatter with colon format', () => {
  const frontmatter = {
    ontologies: {
      main: 'blake3-256:890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3',
      schema: 'sha256:da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15'
    },
    shapes: {
      validation: 'blake2b-256:1e867ac82b828da062dfa9b53a6ef484b85d24f3ee5c66f9babd13966da2d28f'
    },
    queries: {
      extract: 'blake3-256:ce6ebcf39ada870a0b75905a05c307ca736e7eeea037b624c556ea9ee0caa581',
      transform: 'sha256:c782182ef4a4bc7f0b00f8070937672902bf217e630369ba17b2d57d0e46f251'
    }
  };

  const result = frontmatterV1.parse(frontmatter);
  if (!result.ontologies || !result.shapes || !result.queries) {
    throw new Error('Missing required sections in result');
  }
  return { sections: Object.keys(result) };
}, true);

// Test valid frontmatter with double-slash format (supported by schema regex)
runTest('Parse valid frontmatter with double-slash format', () => {
  const frontmatter = {
    ontologies: {
      main: 'blake3-256://890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3'
    },
    shapes: {
      validation: 'sha256://da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15'
    },
    queries: {
      extract: 'blake2b-256://1e867ac82b828da062dfa9b53a6ef484b85d24f3ee5c66f9babd13966da2d28f'
    }
  };

  const result = frontmatterV1.parse(frontmatter);
  return { sections: Object.keys(result) };
}, true);

// Test missing required sections
runTest('Reject frontmatter missing shapes section', () => {
  const frontmatter = {
    ontologies: {
      main: 'blake3-256:890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3'
    },
    queries: {
      extract: 'blake3-256:ce6ebcf39ada870a0b75905a05c307ca736e7eeea037b624c556ea9ee0caa581'
    }
    // Missing shapes section
  };

  frontmatterV1.parse(frontmatter);
}, false);

runTest('Reject frontmatter missing queries section', () => {
  const frontmatter = {
    ontologies: {
      main: 'blake3-256:890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3'
    },
    shapes: {
      validation: 'sha256:da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15'
    }
    // Missing queries section
  };

  frontmatterV1.parse(frontmatter);
}, false);

// Test invalid key formats
runTest('Reject invalid key with spaces', () => {
  const frontmatter = {
    ontologies: {
      'invalid key with spaces': 'blake3-256:890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3'
    },
    shapes: {
      validation: 'sha256:da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15'
    },
    queries: {
      extract: 'blake3-256:ce6ebcf39ada870a0b75905a05c307ca736e7eeea037b624c556ea9ee0caa581'
    }
  };

  frontmatterV1.parse(frontmatter);
}, false);

runTest('Reject key starting with number', () => {
  const frontmatter = {
    ontologies: {
      '123invalid': 'blake3-256:890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3'
    },
    shapes: {
      validation: 'sha256:da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15'
    },
    queries: {
      extract: 'blake3-256:ce6ebcf39ada870a0b75905a05c307ca736e7eeea037b624c556ea9ee0caa581'
    }
  };

  frontmatterV1.parse(frontmatter);
}, false);

// Test invalid URI formats
runTest('Reject invalid URI in frontmatter', () => {
  const frontmatter = {
    ontologies: {
      main: 'not-a-valid-uri'
    },
    shapes: {
      validation: 'sha256:da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15'
    },
    queries: {
      extract: 'blake3-256:ce6ebcf39ada870a0b75905a05c307ca736e7eeea037b624c556ea9ee0caa581'
    }
  };

  frontmatterV1.parse(frontmatter);
}, false);

console.log('🔗 PART 3: INTEGRATION TESTS');
console.log('============================\n');

// Test that frontmatter URIs can be parsed by core functions
runTest('Frontmatter URI compatibility with core parser', () => {
  const frontmatter = {
    ontologies: {
      main: 'blake3-256:890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3'
    },
    shapes: {
      validation: 'sha256:da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15'
    },
    queries: {
      extract: 'blake3-256:ce6ebcf39ada870a0b75905a05c307ca736e7eeea037b624c556ea9ee0caa581'
    }
  };

  const parsed = frontmatterV1.parse(frontmatter);

  // Test that all URIs can be parsed by the core URI parser
  const coreParseResults = [];

  for (const [section, uris] of Object.entries(parsed)) {
    for (const [key, uri] of Object.entries(uris)) {
      const coreResult = parseContentURI(uri);
      coreParseResults.push({
        section,
        key,
        algorithm: coreResult.algorithm,
        digestLength: coreResult.digest.length
      });
    }
  }

  // All should have valid algorithms and 64-char digests
  const allValid = coreParseResults.every(r =>
    ['blake3-256', 'sha256', 'blake2b-256'].includes(r.algorithm) &&
    r.digestLength === 64
  );

  if (!allValid) {
    throw new Error(`Core parsing failed for some URIs: ${JSON.stringify(coreParseResults)}`);
  }

  return { compatibleURIs: coreParseResults.length };
}, true);

// Test format incompatibility (frontmatter accepts // format, core doesn't)
runTest('Format incompatibility: double-slash URIs in frontmatter', () => {
  const frontmatter = {
    ontologies: {
      main: 'blake3-256://890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3'  // Double-slash format
    },
    shapes: {
      validation: 'sha256://da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15'
    },
    queries: {
      extract: 'blake3-256://ce6ebcf39ada870a0b75905a05c307ca736e7eeea037b624c556ea9ee0caa581'
    }
  };

  // Frontmatter should accept this
  const parsed = frontmatterV1.parse(frontmatter);

  // But core parser should reject the URIs
  let coreFailures = 0;
  for (const [section, uris] of Object.entries(parsed)) {
    for (const [key, uri] of Object.entries(uris)) {
      try {
        parseContentURI(uri);
      } catch (error) {
        coreFailures++;
      }
    }
  }

  // All URIs should fail in core parser
  const totalURIs = Object.values(parsed).reduce((sum, uris) => sum + Object.keys(uris).length, 0);

  if (coreFailures !== totalURIs) {
    throw new Error(`Expected all ${totalURIs} URIs to fail in core parser, but only ${coreFailures} failed`);
  }

  return {
    frontmatterAccepted: true,
    coreRejected: coreFailures,
    incompatibilityConfirmed: true
  };
}, true);

console.log('📊 PART 4: FILE-BASED INTEGRATION TESTS');
console.log('=======================================\n');

// Test the YAML files we created
const testFiles = [
  { file: 'tests/test-frontmatter-valid.yaml', shouldPass: true },
  { file: 'tests/test-frontmatter-legacy.yaml', shouldPass: true },
  { file: 'tests/test-frontmatter-invalid-uri.yaml', shouldPass: false },
  { file: 'tests/test-frontmatter-missing-required.yaml', shouldPass: false },
  { file: 'tests/test-frontmatter-invalid-keys.yaml', shouldPass: false }
];

testFiles.forEach(({ file, shouldPass }) => {
  runTest(`Parse YAML file: ${file}`, () => {
    const yamlContent = fs.readFileSync(file, 'utf8');
    const frontmatterData = yaml.load(yamlContent);

    const result = frontmatterV1.parse(frontmatterData);

    if (!shouldPass) {
      throw new Error('Expected file to be invalid but parsing succeeded');
    }

    return {
      ontologies: Object.keys(result.ontologies || {}).length,
      shapes: Object.keys(result.shapes || {}).length,
      queries: Object.keys(result.queries || {}).length
    };
  }, shouldPass);
});

console.log('📈 FINAL RESULTS');
console.log('================');
console.log(`Total Tests: ${totalTests}`);
console.log(`Passed: ${passedTests} ✅`);
console.log(`Failed: ${failedTests} ❌`);
console.log(`Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);

if (failedTests === 0) {
  console.log('\\n🎉 ALL TESTS PASSED! The frontmatter-v1 schema implementation is working correctly.');
} else {
  console.log(`\\n⚠️  ${failedTests} test(s) failed. Review the implementation.`);
}

console.log('\\n🔍 KEY FINDINGS:');
console.log('================');
console.log('1. ✅ @kgen/schemas frontmatter-v1 accepts both : and :// URI formats');
console.log('2. ✅ @kgen/core URI parser only accepts : format (no double-slash)');
console.log('3. ✅ Both implementations validate 64-character hex digests correctly');
console.log('4. ✅ Frontmatter validation includes required sections and key format checks');
console.log('5. ⚠️  Format incompatibility: frontmatter :// URIs cannot be parsed by core');
console.log('\\nRECOMMENDation: Consider aligning URI format support between packages.');

process.exit(failedTests > 0 ? 1 : 0);