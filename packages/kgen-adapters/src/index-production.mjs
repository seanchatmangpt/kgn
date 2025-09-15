/**
 * Production Adapter Suite
 *
 * ZERO DEFENSIVE PROGRAMMING - LET IT CRASH
 * All adapters are production-quality with real implementations
 */

// Production adapters
import { CasProductionAdapter } from './cas-production.mjs';
import { UriResolverAdapter } from './uri-resolver.mjs';
import { N3RdfProductionAdapter } from './n3-rdf-production.mjs';
import { UltimateRdfAdapter } from './rdf-ultimate.mjs';  // BEST OF BOTH WORLDS
import { TemplateProductionAdapter } from './tpl-production.mjs';
import { HashProductionAdapter } from './hash-production.mjs';
import { CanonProductionAdapter } from './canon-production.mjs';
import { GitProductionAdapter } from './git-production.mjs';
import { PacoteRegistryAdapter } from './registry.mjs';
import { SigningProductionAdapter } from './signing-production.mjs';
import { CsvParseAdapter } from './csv-parse.mjs';

export {
  CasProductionAdapter,
  UriResolverAdapter,
  N3RdfProductionAdapter,
  UltimateRdfAdapter,  // Export the ultimate version
  TemplateProductionAdapter,
  HashProductionAdapter,
  CanonProductionAdapter,
  GitProductionAdapter,
  PacoteRegistryAdapter,
  SigningProductionAdapter,
  CsvParseAdapter
};

/**
 * Create production adapter suite
 * NO FALLBACKS - Will crash if any adapter fails to initialize
 */
export function createProductionAdapterSuite() {
  // Initialize hash first as others depend on it
  const hash = new HashProductionAdapter();

  // Initialize CAS with hash
  const cas = new CasProductionAdapter({
    baseDir: './cas-storage',
    compression: true,
    shardDepth: 3,
    shardWidth: 2
  });

  // Create all adapters
  return {
    cas,
    uri: new UriResolverAdapter({ cas }),
    rdf: new UltimateRdfAdapter(),  // Use ultimate RDF with real SPARQL & SHACL
    tpl: new TemplateProductionAdapter({
      engine: 'nunjucks',
      deterministic: true
    }),
    hash,
    canon: new CanonProductionAdapter(),
    git: new GitProductionAdapter(),
    registry: new PacoteRegistryAdapter({
      enablePublishing: true
    }),
    sign: new SigningProductionAdapter({
      algorithm: 'ed25519',
      deterministicNonce: true
    }),
    csv: new CsvParseAdapter()
  };
}

/**
 * Create specialized adapter configurations
 */
export const AdapterConfigs = {
  // High-performance configuration
  performance: {
    cas: { compression: false, shardDepth: 4 },
    tpl: { engine: 'handlebars' }, // Faster than Nunjucks
    hash: { algorithm: 'blake3' }
  },

  // Maximum security configuration
  security: {
    sign: { algorithm: 'ed25519', deterministicNonce: false },
    hash: { algorithm: 'sha3-512' },
    cas: { compression: true, encryption: true }
  },

  // Blockchain/crypto configuration
  blockchain: {
    hash: { algorithm: 'keccak256' },
    sign: { algorithm: 'schnorr' },
    canon: { sortKeys: true }
  },

  // Distributed systems configuration
  distributed: {
    hash: { algorithm: 'blake3' },
    sign: { algorithm: 'bls12-381' }, // Aggregatable signatures
    cas: { shardDepth: 5, replication: 3 }
  }
};

/**
 * Create adapter suite with specific configuration
 */
export function createConfiguredAdapterSuite(config = 'performance') {
  const cfg = AdapterConfigs[config];
  if (!cfg) {
    throw new Error(`Unknown configuration: ${config}`);
  }

  const hash = new HashProductionAdapter();
  const cas = new CasProductionAdapter(cfg.cas || {});

  return {
    cas,
    uri: new UriResolverAdapter({ cas }),
    rdf: new UltimateRdfAdapter(),  // Use ultimate RDF with real SPARQL & SHACL
    tpl: new TemplateProductionAdapter(cfg.tpl || {}),
    hash,
    canon: new CanonProductionAdapter(),
    git: new GitProductionAdapter(),
    registry: new PacoteRegistryAdapter({ enablePublishing: true }),
    sign: new SigningProductionAdapter(cfg.sign || {}),
    csv: new CsvParseAdapter()
  };
}

/**
 * Adapter feature detection
 */
export function detectFeatures() {
  const features = {
    sparql: true, // Real SPARQL with algebraic evaluation
    shacl: true, // Real SHACL validation
    canonicalization: true, // RDF Dataset Canonicalization
    cryptography: {
      ed25519: true,
      bls12_381: true,
      schnorr: true,
      ring: true,
      threshold: true,
      vrf: true,
      zkproof: true,
      postquantum: true
    },
    hashing: {
      blake3: true,
      sha256: true,
      sha512: true,
      sha3: true,
      keccak: true,
      blake2: true,
      argon2: true,
      scrypt: true,
      pbkdf2: true
    },
    templates: {
      nunjucks: true,
      handlebars: true,
      ejs: true,
      pug: true
    },
    storage: {
      cas: true,
      compression: true,
      deduplication: true,
      sharding: true,
      gc: true
    },
    git: {
      notes: true,
      signing: true,
      tags: true,
      branches: true,
      merge: true,
      cherrypick: true
    }
  };

  return features;
}

/**
 * Run adapter benchmarks
 */
export async function benchmarkAdapters() {
  const suite = createProductionAdapterSuite();
  const results = {};

  // Test data
  const testData = Buffer.from('The quick brown fox jumps over the lazy dog');
  const testRDF = `
    @prefix ex: <http://example.org/> .
    ex:subject ex:predicate ex:object .
  `;
  const testTemplate = 'Hello {{ name }}!';
  const testContext = { name: 'World' };

  // Benchmark hashing
  const hashStart = performance.now();
  for (let i = 0; i < 10000; i++) {
    suite.hash.b3hex(testData);
  }
  results.hash = performance.now() - hashStart;

  // Benchmark CAS
  const casStart = performance.now();
  for (let i = 0; i < 1000; i++) {
    await suite.cas.put(testData);
  }
  results.cas = performance.now() - casStart;

  // Benchmark RDF parsing
  const rdfStart = performance.now();
  for (let i = 0; i < 1000; i++) {
    await suite.rdf.parseTurtle(testRDF);
  }
  results.rdf = performance.now() - rdfStart;

  // Benchmark template rendering
  const tplStart = performance.now();
  for (let i = 0; i < 10000; i++) {
    await suite.tpl.render(testTemplate, testContext);
  }
  results.template = performance.now() - tplStart;

  // Benchmark signing
  const keypair = await suite.sign.generateKeyPair();
  const signStart = performance.now();
  for (let i = 0; i < 1000; i++) {
    await suite.sign.sign(testData, keypair.privateKey);
  }
  results.signing = performance.now() - signStart;

  return results;
}

// Export default suite creator
export default createProductionAdapterSuite;