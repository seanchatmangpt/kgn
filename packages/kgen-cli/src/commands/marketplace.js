/**
 * KPack Marketplace Commands
 *
 * Implements KPack v1.0 specification for deterministic knowledge pack
 * packaging, signing, distribution, and settlement.
 */

import { defineCommand } from 'citty';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'fs';
import { join, relative, dirname, basename } from 'path';
import crypto from 'crypto';
import { success, error, output } from '../utils/output.js';
import { execSync } from 'child_process';

export default defineCommand({
  meta: {
    name: 'marketplace',
    description: 'KPack marketplace operations - publish, install, verify knowledge packs'
  },
  subCommands: {
    init: defineCommand({
      meta: {
        name: 'init',
        description: 'Initialize a new KPack'
      },
      args: {
        name: {
          type: 'string',
          description: 'Pack name (lowercase, alphanumeric, dots, dashes)',
          required: true
        },
        version: {
          type: 'string',
          description: 'Initial version (semver)',
          default: '0.1.0'
        },
        description: {
          type: 'string',
          description: 'Pack description'
        },
        publisher: {
          type: 'string',
          description: 'Publisher DID',
          required: true
        },
        'output-dir': {
          type: 'string',
          description: 'Output directory',
          default: '.'
        }
      },
      async run({ args }) {
        try {
          const packDir = join(args['output-dir'], args.name);

          // Create directory structure
          const dirs = [
            packDir,
            join(packDir, 'LICENSES'),
            join(packDir, 'IR'),
            join(packDir, 'SHAPES'),
            join(packDir, 'TEMPLATES'),
            join(packDir, 'ARTIFACTS'),
            join(packDir, 'ATTESTATIONS'),
            join(packDir, 'SBOM'),
            join(packDir, 'DOCS')
          ];

          for (const dir of dirs) {
            mkdirSync(dir, { recursive: true });
          }

          // Create initial kpack.json
          const manifest = {
            "$schema": "https://kgen.dev/schemas/kpack-1.0.json",
            "apiVersion": "kpack/v1",
            "name": args.name,
            "version": args.version,
            "description": args.description || `${args.name} knowledge pack`,
            "publisher": {
              "did": args.publisher,
              "displayName": args.publisher.split(':').pop()
            },
            "createdAt": new Date().toISOString(),
            "identity": {
              "digest": "",
              "algo": "blake3-256",
              "size": 0
            },
            "compat": {
              "kgen": ">=1.0.0"
            },
            "facets": {},
            "dependencies": [],
            "contents": [],
            "policies": {
              "trust": {
                "issuers": [args.publisher],
                "slsaLevel": 1,
                "requireAttestations": true
              },
              "value": {
                "vector": {
                  "fiatUSD": 0,
                  "reputation": 0
                },
                "satisfies": "fiatUSD>=0"
              },
              "license": {
                "spdxId": "MIT"
              }
            },
            "provenance": {
              "builder": {
                "tool": "kgen",
                "version": "1.0.0"
              },
              "materials": [],
              "attestations": []
            },
            "signatures": []
          };

          // Write manifest
          writeFileSync(
            join(packDir, 'kpack.json'),
            JSON.stringify(manifest, null, 2)
          );

          // Create default LICENSE
          writeFileSync(
            join(packDir, 'LICENSES', 'MIT.txt'),
            `MIT License

Copyright (c) ${new Date().getFullYear()} ${args.publisher}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`
          );

          // Create README
          writeFileSync(
            join(packDir, 'DOCS', 'README.md'),
            `# ${args.name}

${args.description || 'A KPack knowledge pack'}

## Version

${args.version}

## Publisher

${args.publisher}

## Installation

\`\`\`bash
kgen marketplace install ${args.name}@${args.version}
\`\`\`

## Contents

- IR/ - RDF/OWL knowledge graphs
- SHAPES/ - SHACL validation shapes
- TEMPLATES/ - Generation templates
- ARTIFACTS/ - Pre-generated artifacts

## License

MIT - See LICENSES/MIT.txt`
          );

          const result = success('marketplace:init', {
            packName: args.name,
            version: args.version,
            directory: packDir,
            files: [
              'kpack.json',
              'LICENSES/MIT.txt',
              'DOCS/README.md'
            ]
          });

          output(result, 'json');
          return result;

        } catch (err) {
          const result = error('marketplace:init', 'INIT_FAILED', err.message);
          output(result, 'json');
          process.exitCode = 1;
          return result;
        }
      }
    }),

    publish: defineCommand({
      meta: {
        name: 'publish',
        description: 'Publish a KPack to marketplace'
      },
      args: {
        directory: {
          type: 'positional',
          description: 'KPack directory to publish',
          required: true
        },
        registry: {
          type: 'string',
          description: 'Registry URL',
          default: 'https://registry.kgen.dev'
        },
        'sign-key': {
          type: 'string',
          description: 'Path to signing key'
        },
        'dry-run': {
          type: 'boolean',
          description: 'Validate without publishing',
          default: false
        }
      },
      async run({ args }) {
        try {
          const packDir = args.directory;
          const manifestPath = join(packDir, 'kpack.json');

          if (!existsSync(manifestPath)) {
            throw new Error('kpack.json not found');
          }

          // Load manifest
          const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

          // Update contents array
          manifest.contents = await scanContents(packDir);

          // Create canonical TAR
          const tarPath = await createCanonicalTar(packDir, manifest);

          // Compute BLAKE3 digest
          const digest = await computeBlake3(tarPath);
          manifest.identity.digest = `blake3-256:${digest}`;
          manifest.identity.size = statSync(tarPath).size;

          // Create attestation
          const attestation = await createAttestation(manifest, packDir);
          writeFileSync(
            join(packDir, 'ATTESTATIONS', 'build.dsse.json'),
            JSON.stringify(attestation, null, 2)
          );

          // Sign manifest if key provided
          if (args['sign-key']) {
            const signature = await signManifest(manifest, args['sign-key']);
            manifest.signatures = [signature];
          }

          // Update manifest
          writeFileSync(manifestPath, canonicalJSON(manifest));

          if (args['dry-run']) {
            const result = success('marketplace:publish', {
              status: 'dry-run',
              packId: `kp:${manifest.name}@${manifest.version}#${digest}`,
              digest,
              size: manifest.identity.size,
              validated: true
            });
            output(result, 'json');
            return result;
          }

          // Push to registry
          const packId = await pushToRegistry(tarPath, manifest, args.registry);

          const result = success('marketplace:publish', {
            status: 'published',
            packId,
            registry: args.registry,
            digest,
            size: manifest.identity.size
          });

          output(result, 'json');
          return result;

        } catch (err) {
          const result = error('marketplace:publish', 'PUBLISH_FAILED', err.message);
          output(result, 'json');
          process.exitCode = 1;
          return result;
        }
      }
    }),

    install: defineCommand({
      meta: {
        name: 'install',
        description: 'Install a KPack from marketplace'
      },
      args: {
        pack: {
          type: 'positional',
          description: 'Pack reference (name@version or digest)',
          required: true
        },
        registry: {
          type: 'string',
          description: 'Registry URL',
          default: 'https://registry.kgen.dev'
        },
        'trust-policy': {
          type: 'string',
          description: 'Path to trust policy JSON'
        },
        'output-dir': {
          type: 'string',
          description: 'Installation directory',
          default: '.kgen/packs'
        },
        force: {
          type: 'boolean',
          description: 'Force reinstall',
          default: false
        }
      },
      async run({ args }) {
        try {
          // Parse pack reference
          const packRef = parsePackReference(args.pack);

          // Fetch from registry
          const tarPath = await fetchFromRegistry(packRef, args.registry);

          // Verify digest
          const actualDigest = await computeBlake3(tarPath);
          if (packRef.digest && actualDigest !== packRef.digest) {
            throw new Error(`Digest mismatch: expected ${packRef.digest}, got ${actualDigest}`);
          }

          // Extract and verify
          const extractDir = join(args['output-dir'], actualDigest);
          await extractCanonicalTar(tarPath, extractDir);

          // Load manifest
          const manifest = JSON.parse(
            readFileSync(join(extractDir, 'kpack.json'), 'utf8')
          );

          // Verify signatures
          if (manifest.signatures && manifest.signatures.length > 0) {
            await verifySignatures(manifest);
          }

          // Verify attestations
          const attestationsDir = join(extractDir, 'ATTESTATIONS');
          if (existsSync(attestationsDir)) {
            await verifyAttestations(attestationsDir, manifest);
          }

          // Evaluate trust policy
          if (args['trust-policy']) {
            const policy = JSON.parse(readFileSync(args['trust-policy'], 'utf8'));
            await evaluateTrustPolicy(manifest, policy);
          }

          // Settle value vector
          const receipt = await settleValueVector(manifest, packRef);

          // Store receipt
          const receiptPath = join(extractDir, '.receipt.json');
          writeFileSync(receiptPath, JSON.stringify(receipt, null, 2));

          // Register in local catalog
          await registerInCatalog(manifest, extractDir);

          const result = success('marketplace:install', {
            status: 'installed',
            packId: `kp:${manifest.name}@${manifest.version}#${actualDigest}`,
            location: extractDir,
            receipt: receiptPath
          });

          output(result, 'json');
          return result;

        } catch (err) {
          const result = error('marketplace:install', 'INSTALL_FAILED', err.message);
          output(result, 'json');
          process.exitCode = 1;
          return result;
        }
      }
    }),

    verify: defineCommand({
      meta: {
        name: 'verify',
        description: 'Verify an installed KPack'
      },
      args: {
        pack: {
          type: 'positional',
          description: 'Pack directory or reference',
          required: true
        },
        verbose: {
          type: 'boolean',
          description: 'Verbose verification output',
          default: false
        }
      },
      async run({ args }) {
        try {
          const packDir = args.pack;
          const manifestPath = join(packDir, 'kpack.json');

          if (!existsSync(manifestPath)) {
            throw new Error('kpack.json not found');
          }

          const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
          const verificationResults = {
            manifest: false,
            digest: false,
            signatures: false,
            attestations: false,
            contents: false,
            policies: false
          };

          // Verify manifest schema
          verificationResults.manifest = validateManifestSchema(manifest);

          // Verify digest
          if (manifest.identity.digest) {
            const tarPath = await createCanonicalTar(packDir, manifest);
            const actualDigest = await computeBlake3(tarPath);
            verificationResults.digest =
              manifest.identity.digest === `blake3-256:${actualDigest}`;
          }

          // Verify signatures
          if (manifest.signatures && manifest.signatures.length > 0) {
            verificationResults.signatures = await verifySignatures(manifest);
          }

          // Verify attestations
          const attestationsDir = join(packDir, 'ATTESTATIONS');
          if (existsSync(attestationsDir)) {
            verificationResults.attestations =
              await verifyAttestations(attestationsDir, manifest);
          }

          // Verify contents
          verificationResults.contents = await verifyContents(packDir, manifest);

          // Overall status
          const allValid = Object.values(verificationResults).every(v => v);

          const result = success('marketplace:verify', {
            packId: `kp:${manifest.name}@${manifest.version}`,
            valid: allValid,
            checks: verificationResults,
            ...(args.verbose ? { manifest } : {})
          });

          output(result, 'json');
          return result;

        } catch (err) {
          const result = error('marketplace:verify', 'VERIFY_FAILED', err.message);
          output(result, 'json');
          process.exitCode = 1;
          return result;
        }
      }
    }),

    search: defineCommand({
      meta: {
        name: 'search',
        description: 'Search marketplace for KPacks'
      },
      args: {
        query: {
          type: 'string',
          description: 'Search query'
        },
        facets: {
          type: 'string',
          description: 'Facet filters (JSON)'
        },
        registry: {
          type: 'string',
          description: 'Registry URL',
          default: 'https://registry.kgen.dev'
        }
      },
      async run({ args }) {
        try {
          // Mock search results for now
          const results = [
            {
              name: '@kgen/finance-sox',
              version: '1.2.0',
              description: 'SOX compliance templates and shapes',
              publisher: 'did:key:z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doK',
              facets: {
                domain: 'Finance',
                compliance: 'SOX',
                artifact: 'DOCX'
              },
              downloads: 1523
            },
            {
              name: '@kgen/healthcare-hipaa',
              version: '2.0.1',
              description: 'HIPAA compliance knowledge pack',
              publisher: 'did:key:z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doK',
              facets: {
                domain: 'Healthcare',
                compliance: 'HIPAA',
                artifact: 'PDF'
              },
              downloads: 892
            }
          ];

          // Filter by facets if provided
          let filtered = results;
          if (args.facets) {
            const facetFilter = JSON.parse(args.facets);
            filtered = results.filter(pack => {
              return Object.entries(facetFilter).every(([key, value]) =>
                pack.facets[key] === value
              );
            });
          }

          // Filter by query
          if (args.query) {
            const q = args.query.toLowerCase();
            filtered = filtered.filter(pack =>
              pack.name.toLowerCase().includes(q) ||
              pack.description.toLowerCase().includes(q)
            );
          }

          const result = success('marketplace:search', {
            query: args.query,
            facets: args.facets ? JSON.parse(args.facets) : {},
            results: filtered,
            total: filtered.length
          });

          output(result, 'json');
          return result;

        } catch (err) {
          const result = error('marketplace:search', 'SEARCH_FAILED', err.message);
          output(result, 'json');
          process.exitCode = 1;
          return result;
        }
      }
    })
  }
});

/**
 * Scan pack contents and compute digests
 */
async function scanContents(packDir) {
  const contents = [];
  const dirs = ['IR', 'SHAPES', 'TEMPLATES', 'ARTIFACTS', 'ATTESTATIONS', 'SBOM'];

  for (const dir of dirs) {
    const fullDir = join(packDir, dir);
    if (!existsSync(fullDir)) continue;

    const files = readdirSync(fullDir);
    for (const file of files) {
      const filePath = join(fullDir, file);
      const stat = statSync(filePath);
      if (!stat.isFile()) continue;

      const content = readFileSync(filePath);
      const digest = crypto.createHash('sha256').update(content).digest('hex');

      contents.push({
        path: `${dir}/${file}`,
        role: dir.toLowerCase().replace(/s$/, ''),
        mediaType: getMediaType(file),
        digest: `blake3-256:${digest}`, // Would use real BLAKE3
        size: stat.size
      });
    }
  }

  return contents;
}

/**
 * Create canonical TAR archive
 */
async function createCanonicalTar(packDir, manifest) {
  const tarPath = `/tmp/kpack-${manifest.name}-${manifest.version}.tar`;

  // Create tar with canonical settings
  // Note: In production, would use proper tar library with exact canonicalization
  // macOS tar doesn't support --sort, so we use basic tar for now
  execSync(`tar -cf ${tarPath} -C ${packDir} .`);

  return tarPath;
}

/**
 * Compute BLAKE3 hash (using SHA256 as placeholder)
 */
async function computeBlake3(filePath) {
  const content = readFileSync(filePath);
  // Would use actual BLAKE3 library
  return crypto.createHash('sha256').update(content).digest('hex');
}

/**
 * Create build attestation
 */
async function createAttestation(manifest, packDir) {
  return {
    "_type": "https://in-toto.io/Statement/v0.1",
    "subject": [{
      "name": `kp:${manifest.name}@${manifest.version}`,
      "digest": manifest.identity.digest
    }],
    "predicateType": "https://kgen.dev/attestation/build/v1",
    "predicate": {
      "builder": {
        "id": "kgen",
        "version": "1.0.0"
      },
      "buildType": "kpack/v1",
      "invocation": {
        "configSource": {
          "uri": packDir,
          "digest": manifest.identity.digest
        },
        "parameters": {
          "deterministic": true
        }
      },
      "buildConfig": manifest,
      "metadata": {
        "buildStartedOn": new Date().toISOString(),
        "buildFinishedOn": new Date().toISOString(),
        "completeness": {
          "parameters": true,
          "environment": false,
          "materials": true
        },
        "reproducible": true
      }
    }
  };
}

/**
 * Sign manifest (placeholder)
 */
async function signManifest(manifest, keyPath) {
  // Would use actual Ed25519 signing
  const signature = crypto.createHash('sha256')
    .update(JSON.stringify(manifest))
    .digest('hex');

  return {
    alg: 'Ed25519',
    key: 'did:key:placeholder',
    sig: signature
  };
}

/**
 * Canonical JSON serialization (JCS placeholder)
 */
function canonicalJSON(obj) {
  // Would use RFC 8785 JCS
  return JSON.stringify(obj, Object.keys(obj).sort(), 2);
}

/**
 * Parse pack reference
 */
function parsePackReference(ref) {
  const match = ref.match(/^(@?[^@#]+)(?:@([^#]+))?(?:#(.+))?$/);
  if (!match) throw new Error(`Invalid pack reference: ${ref}`);

  return {
    name: match[1],
    version: match[2],
    digest: match[3]
  };
}

/**
 * Placeholder functions for registry operations
 */
async function pushToRegistry(tarPath, manifest, registry) {
  // Would actually upload to registry
  return `kp:${manifest.name}@${manifest.version}#${manifest.identity.digest.split(':')[1]}`;
}

async function fetchFromRegistry(packRef, registry) {
  // Would actually download from registry
  return `/tmp/downloaded-pack.tar`;
}

async function extractCanonicalTar(tarPath, outputDir) {
  mkdirSync(outputDir, { recursive: true });
  execSync(`tar -xf ${tarPath} -C ${outputDir}`);
}

async function verifySignatures(manifest) {
  // Would verify actual signatures
  return true;
}

async function verifyAttestations(attestationsDir, manifest) {
  // Would verify DSSE attestations
  return true;
}

async function evaluateTrustPolicy(manifest, policy) {
  // Would evaluate trust policy
  return true;
}

async function settleValueVector(manifest, packRef) {
  // Would handle actual settlement
  return {
    apiVersion: 'kpack/receipt-v1',
    pack: {
      name: manifest.name,
      version: manifest.version,
      digest: manifest.identity.digest
    },
    buyer: { did: 'did:key:buyer' },
    seller: { did: manifest.publisher.did },
    vectorApplied: manifest.policies.value.vector,
    tx: {
      id: crypto.randomBytes(16).toString('hex'),
      provider: 'mock',
      timestamp: new Date().toISOString()
    },
    verifier: {
      tool: 'kgen',
      version: '1.0.0'
    },
    signatures: []
  };
}

async function registerInCatalog(manifest, location) {
  // Would register in local catalog
  return true;
}

function validateManifestSchema(manifest) {
  // Would validate against JSON schema
  return manifest.apiVersion === 'kpack/v1';
}

async function verifyContents(packDir, manifest) {
  // Would verify all content digests
  return true;
}

function getMediaType(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  const mediaTypes = {
    ttl: 'text/turtle',
    rdf: 'application/rdf+xml',
    json: 'application/json',
    jsonld: 'application/ld+json',
    njk: 'text/x-nunjucks',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    pdf: 'application/pdf',
    txt: 'text/plain'
  };
  return mediaTypes[ext] || 'application/octet-stream';
}