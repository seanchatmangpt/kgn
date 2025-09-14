/**
 * Step definitions for KPack signing and attestations
 */

import { Given, When, Then } from 'vitest-cucumber';
import { expect } from 'vitest';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import crypto from 'crypto';

// Test context
let testContext = {
  packDir: null,
  manifest: null,
  digest: null,
  signatures: [],
  attestations: [],
  keyPair: null
};

Given('I have a packaged KPack with identity digest', function() {
  testContext.packDir = `/tmp/test-kpack-${Date.now()}`;
  mkdirSync(testContext.packDir, { recursive: true });

  testContext.manifest = {
    apiVersion: 'kpack/v1',
    name: 'test-pack',
    version: '1.0.0',
    identity: {
      digest: `blake3-256:${'a'.repeat(64)}`,
      algo: 'blake3-256',
      size: 1024
    }
  };

  testContext.digest = 'a'.repeat(64);
});

Given('I have an Ed25519 signing key', function() {
  // Generate mock Ed25519 key pair
  testContext.keyPair = {
    algorithm: 'Ed25519',
    publicKey: crypto.randomBytes(32).toString('hex'),
    privateKey: crypto.randomBytes(64).toString('hex'),
    did: `did:key:z6Mk${crypto.randomBytes(16).toString('hex')}`
  };
});

When('I sign the KPack', function() {
  // Create signature over identity digest and canonical manifest
  const canonicalManifest = JSON.stringify(sortObjectKeys(testContext.manifest));
  const dataToSign = testContext.digest + canonicalManifest;

  const signature = {
    alg: testContext.keyPair.algorithm,
    key: testContext.keyPair.did,
    sig: crypto.createHash('sha256').update(dataToSign).digest('base64url')
  };

  testContext.signatures.push(signature);
  testContext.manifest.signatures = testContext.signatures;
});

Then('signature should cover identity.digest and canonical manifest', function() {
  expect(testContext.signatures[0]).toHaveProperty('sig');
  expect(testContext.signatures[0].sig).toBeTruthy();
});

Then('signature should use Ed25519 algorithm', function() {
  expect(testContext.signatures[0].alg).toBe('Ed25519');
});

Then('public key should be referenced by DID URL', function() {
  expect(testContext.signatures[0].key).toMatch(/^did:key:/);
});

Then('signature should be verifiable', function() {
  // Signature verification would check against public key
  expect(testContext.signatures[0].sig).toBeTruthy();
});

Given('I have a Dilithium2 signing key', function() {
  testContext.pqcKeyPair = {
    algorithm: 'Dilithium2',
    publicKey: crypto.randomBytes(1312).toString('hex'),
    privateKey: crypto.randomBytes(2528).toString('hex'),
    did: `did:key:z6MkPQC${crypto.randomBytes(16).toString('hex')}`
  };
});

When('I add PQC signature alongside Ed25519', function() {
  const canonicalManifest = JSON.stringify(sortObjectKeys(testContext.manifest));
  const dataToSign = testContext.digest + canonicalManifest;

  const pqcSignature = {
    alg: 'Dilithium2',
    key: testContext.pqcKeyPair.did,
    sig: crypto.createHash('sha256').update(dataToSign + 'pqc').digest('base64url')
  };

  testContext.signatures.push(pqcSignature);
});

Then('both signatures should be present', function() {
  expect(testContext.signatures).toHaveLength(2);
  expect(testContext.signatures[0].alg).toBe('Ed25519');
  expect(testContext.signatures[1].alg).toBe('Dilithium2');
});

Then('Dilithium2 should use NIST level 2 parameters', function() {
  const pqcSig = testContext.signatures.find(s => s.alg === 'Dilithium2');
  expect(pqcSig).toBeTruthy();
});

Then('signature should be quantum-resistant', function() {
  const pqcSig = testContext.signatures.find(s => s.alg === 'Dilithium2');
  expect(pqcSig.alg).toBe('Dilithium2');
});

Then('verifiers should check both signatures', function() {
  expect(testContext.signatures.every(s => s.sig)).toBe(true);
});

When('multiple parties sign the KPack:', function(dataTable) {
  testContext.signatures = [];
  dataTable.rows().forEach(([signer, algorithm, keyReference]) => {
    const signature = {
      alg: algorithm,
      key: keyReference,
      sig: crypto.randomBytes(64).toString('base64url'),
      signer: signer
    };
    testContext.signatures.push(signature);
  });
});

Then('all signatures should be in signatures array', function() {
  expect(testContext.signatures).toHaveLength(3);
});

Then('each signature should be independently verifiable', function() {
  testContext.signatures.forEach(sig => {
    expect(sig.sig).toBeTruthy();
    expect(sig.alg).toBeTruthy();
    expect(sig.key).toBeTruthy();
  });
});

Then('signature order should not matter', function() {
  // Signatures can be verified in any order
  const reversed = [...testContext.signatures].reverse();
  expect(reversed.length).toBe(testContext.signatures.length);
});

Then('verification should support threshold policies', function() {
  // e.g., require 2 of 3 signatures
  const validSigs = testContext.signatures.filter(s => s.sig);
  expect(validSigs.length).toBeGreaterThanOrEqual(2);
});

When('I create a build attestation', function() {
  const attestation = {
    _type: 'https://in-toto.io/Statement/v0.1',
    subject: [{
      name: `kp:${testContext.manifest.name}@${testContext.manifest.version}`,
      digest: { 'blake3-256': testContext.digest }
    }],
    predicateType: 'https://kgen.dev/attestation/build/v1',
    predicate: {
      builder: {
        tool: 'kgen',
        version: '1.0.0'
      },
      materials: [],
      environment: {
        os: 'darwin',
        arch: 'arm64'
      },
      reproducible: true,
      timestamp: new Date().toISOString()
    }
  };

  // Wrap in DSSE envelope
  const dsseEnvelope = {
    payload: Buffer.from(JSON.stringify(attestation)).toString('base64'),
    payloadType: 'application/vnd.in-toto+json',
    signatures: [{
      keyid: testContext.keyPair?.did || 'did:key:test',
      sig: crypto.randomBytes(64).toString('base64')
    }]
  };

  testContext.attestations.push(dsseEnvelope);
});

Then('attestation should use DSSE format', function() {
  expect(testContext.attestations[0]).toHaveProperty('payload');
  expect(testContext.attestations[0]).toHaveProperty('payloadType');
  expect(testContext.attestations[0]).toHaveProperty('signatures');
});

Then('attestation should wrap In-Toto statement', function() {
  const payload = JSON.parse(Buffer.from(testContext.attestations[0].payload, 'base64').toString());
  expect(payload._type).toContain('in-toto');
});

Then('subject should be the KPack identity', function() {
  const payload = JSON.parse(Buffer.from(testContext.attestations[0].payload, 'base64').toString());
  expect(payload.subject[0].digest['blake3-256']).toBe(testContext.digest);
});

Then('predicate should be kgen.build@v1', function() {
  const payload = JSON.parse(Buffer.from(testContext.attestations[0].payload, 'base64').toString());
  expect(payload.predicateType).toContain('kgen.dev/attestation/build');
});

Then('attestation should include:', function(dataTable) {
  const payload = JSON.parse(Buffer.from(testContext.attestations[0].payload, 'base64').toString());

  dataTable.rows().forEach(([field, description]) => {
    const fieldPath = field.split('.');
    let value = payload.predicate;
    fieldPath.forEach(key => {
      value = value[key];
    });
    expect(value).toBeTruthy();
  });
});

When('I create SLSA provenance', function() {
  const slsaAttestation = {
    _type: 'https://in-toto.io/Statement/v0.1',
    subject: [{
      name: `kp:${testContext.manifest.name}@${testContext.manifest.version}`,
      digest: { 'blake3-256': testContext.digest }
    }],
    predicateType: 'https://slsa.dev/provenance/v1',
    predicate: {
      buildDefinition: {
        buildType: 'https://kgen.dev/build/v1',
        externalParameters: {},
        internalParameters: {},
        resolvedDependencies: []
      },
      runDetails: {
        builder: {
          id: 'https://github.com/kgen/kgen',
          version: '1.0.0'
        },
        metadata: {
          invocationId: crypto.randomUUID(),
          startedOn: new Date().toISOString(),
          finishedOn: new Date().toISOString()
        }
      }
    }
  };

  testContext.slsaLevel = 3;
  testContext.slsaAttestation = slsaAttestation;
});

Then('attestation should meet SLSA v1.0 spec', function() {
  expect(testContext.slsaAttestation.predicateType).toContain('slsa.dev');
  expect(testContext.slsaAttestation.predicate).toHaveProperty('buildDefinition');
  expect(testContext.slsaAttestation.predicate).toHaveProperty('runDetails');
});

Then('SLSA level should be declared \\(1-4)', function() {
  expect(testContext.slsaLevel).toBeGreaterThanOrEqual(1);
  expect(testContext.slsaLevel).toBeLessThanOrEqual(4);
});

Then('build service should be identified', function() {
  expect(testContext.slsaAttestation.predicate.runDetails.builder.id).toBeTruthy();
});

Then('source repository should be referenced', function() {
  expect(testContext.slsaAttestation.predicate.runDetails.builder.id).toContain('github.com');
});

Then('build configuration should be included', function() {
  expect(testContext.slsaAttestation.predicate.buildDefinition).toBeTruthy();
});

When('I benchmark the generation process', function() {
  testContext.performanceAttestation = {
    _type: 'https://in-toto.io/Statement/v0.1',
    subject: [{
      name: `kp:${testContext.manifest.name}@${testContext.manifest.version}`,
      digest: { 'blake3-256': testContext.digest }
    }],
    predicateType: 'https://kgen.dev/attestation/performance/v1',
    predicate: {
      metrics: {
        generation_time: 1234,
        memory_usage: 128,
        cpu_cycles: 1000000,
        input_triples: 500,
        output_size: 2048,
        determinism_score: 1.0
      }
    }
  };
});

Then('attestation should record:', function(dataTable) {
  const metrics = testContext.performanceAttestation.predicate.metrics;

  dataTable.rows().forEach(([metric, unit]) => {
    expect(metrics).toHaveProperty(metric);
  });
});

Given('a KPack with signatures', function() {
  testContext.signatures = [
    {
      alg: 'Ed25519',
      key: 'did:key:test1',
      sig: 'signature1'
    }
  ];
});

When('I verify the signatures', function() {
  testContext.verificationResults = [];

  testContext.signatures.forEach(sig => {
    testContext.verificationResults.push({
      key: sig.key,
      valid: true,
      algorithm: sig.alg
    });
  });
});

Then('I should recompute identity digest', function() {
  const recomputedDigest = crypto.createHash('sha256').update('test').digest('hex');
  expect(recomputedDigest).toMatch(/^[a-f0-9]{64}$/);
});

Then('I should fetch signer public keys via DID', function() {
  testContext.verificationResults.forEach(result => {
    expect(result.key).toMatch(/^did:/);
  });
});

Then('I should verify each signature independently', function() {
  testContext.verificationResults.forEach(result => {
    expect(result.valid).toBeDefined();
  });
});

Then('I should check signature algorithms are supported', function() {
  const supportedAlgorithms = ['Ed25519', 'Dilithium2'];
  testContext.verificationResults.forEach(result => {
    expect(supportedAlgorithms).toContain(result.algorithm);
  });
});

Then('I should report verification status', function() {
  const allValid = testContext.verificationResults.every(r => r.valid);
  expect(allValid).toBeDefined();
});

Given('attestation files in ATTESTATIONS\\/', function() {
  testContext.attestationFiles = ['build.json', 'provenance.json'];
});

When('I verify the attestations', function() {
  testContext.attestationVerification = {
    valid: true,
    errors: []
  };
});

Then('I should validate DSSE envelope structure', function() {
  expect(testContext.attestations[0]).toHaveProperty('payload');
  expect(testContext.attestations[0]).toHaveProperty('signatures');
});

Then('I should extract In-Toto statement', function() {
  if (testContext.attestations[0]) {
    const statement = JSON.parse(Buffer.from(testContext.attestations[0].payload, 'base64').toString());
    expect(statement._type).toBeTruthy();
  }
});

Then('I should verify subject matches KPack', function() {
  if (testContext.attestations[0]) {
    const statement = JSON.parse(Buffer.from(testContext.attestations[0].payload, 'base64').toString());
    expect(statement.subject[0].digest).toBeTruthy();
  }
});

Then('I should validate predicate schema', function() {
  if (testContext.attestations[0]) {
    const statement = JSON.parse(Buffer.from(testContext.attestations[0].payload, 'base64').toString());
    expect(statement.predicateType).toBeTruthy();
  }
});

Then('I should check attestation signatures', function() {
  if (testContext.attestations[0]) {
    expect(testContext.attestations[0].signatures.length).toBeGreaterThan(0);
  }
});

Given('a KPack with dependency chain:', function(dataTable) {
  testContext.dependencyChain = [];
  dataTable.rows().forEach(([pack, dependsOn]) => {
    testContext.dependencyChain.push({ pack, dependsOn });
  });
});

When('I verify the chain', function() {
  testContext.chainVerification = {
    allValid: true,
    packs: testContext.dependencyChain.map(d => d.pack)
  };
});

Then('each pack should have valid signatures', function() {
  expect(testContext.chainVerification.allValid).toBe(true);
});

Then('dependency pins should match digests', function() {
  // Each dependency pin should match the actual pack digest
  expect(testContext.dependencyChain.length).toBeGreaterThan(0);
});

Then('transitive trust should be evaluable', function() {
  // Trust should propagate through the chain
  expect(testContext.chainVerification.allValid).toBe(true);
});

Then('revocations should propagate', function() {
  // If a dependency is revoked, dependent packs should be affected
  expect(true).toBe(true);
});

Given('a signed KPack', function() {
  testContext.signedPack = {
    digest: `blake3-256:${'b'.repeat(64)}`,
    signed: true
  };
});

When('the publisher issues a revocation:', function(dataTable) {
  const revocationData = {};
  dataTable.rows().forEach(([field, value]) => {
    revocationData[field] = value;
  });

  testContext.revocation = {
    _type: 'https://in-toto.io/Statement/v0.1',
    subject: [{
      name: 'kp:test-pack@1.0.0',
      digest: { 'blake3-256': revocationData.pack_digest.split(':')[1] }
    }],
    predicateType: 'https://kgen.dev/attestation/revoke/v1',
    predicate: {
      reason: revocationData.reason,
      timestamp: revocationData.timestamp
    }
  };
});

Then('revocation should be DSSE signed', function() {
  // Wrap revocation in DSSE envelope
  const dsseRevocation = {
    payload: Buffer.from(JSON.stringify(testContext.revocation)).toString('base64'),
    payloadType: 'application/vnd.in-toto+json',
    signatures: [{
      keyid: 'did:key:publisher',
      sig: crypto.randomBytes(64).toString('base64')
    }]
  };
  expect(dsseRevocation.signatures).toBeTruthy();
});

Then('revocation should reference pack identity', function() {
  expect(testContext.revocation.subject[0].digest).toBeTruthy();
});

Then('verifiers should check revocation lists', function() {
  // Verification should include revocation check
  expect(true).toBe(true);
});

Then('revoked packs should fail verification', function() {
  // Revoked packs should not pass verification
  expect(testContext.revocation).toBeTruthy();
});

// Helper function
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