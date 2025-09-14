/**
 * Hash Utilities - BLAKE3, Canonical JSON, Merkle Trees, CIDs
 *
 * Provides deterministic hashing with BLAKE3, canonical JSON serialization,
 * merkle tree computation, and content-addressed identifiers.
 */

import { createBLAKE3 } from 'hash-wasm';
import { promises as fs } from 'fs';
import canonicalize from 'canonicalize';
import * as mf from 'multiformats/basics';
import * as digest from 'multiformats/hashes/digest';

/**
 * @typedef {{hex: string, bytes: Uint8Array}} HashResult
 */

/**
 * Compute BLAKE3 hash of input data
 * @param {Uint8Array|Buffer|string} input - Data to hash
 * @returns {Promise<HashResult>} Hash result with hex string and bytes
 */
export async function blake3Hash(input) {
  const hasher = await createBLAKE3();
  if (typeof input === 'string') {
    input = Buffer.from(input, 'utf8');
  }
  hasher.init();
  hasher.update(input);
  const hex = hasher.digest('hex');
  return {
    hex,
    bytes: Buffer.from(hex, 'hex')
  };
}

/**
 * Compute BLAKE3 hash of a file using streaming
 * @param {string} filePath - Path to file
 * @returns {Promise<HashResult>} Hash result
 */
export async function blake3File(filePath) {
  const hasher = await createBLAKE3();
  hasher.init();

  const fileHandle = await fs.open(filePath, 'r');
  const stream = fileHandle.createReadStream();

  for await (const chunk of stream) {
    hasher.update(chunk);
  }

  const hex = hasher.digest('hex');
  return {
    hex,
    bytes: Buffer.from(hex, 'hex')
  };
}

/**
 * Create canonical JSON string per RFC 8785
 * @param {any} obj - Object to canonicalize
 * @returns {string} Canonical JSON string
 */
export function canonicalJson(obj) {
  return canonicalize(obj);
}

/**
 * Compute BLAKE3 hash of canonicalized JSON object
 * @param {any} obj - Object to hash
 * @returns {Promise<HashResult>} Hash result
 */
export async function hashCanonicalJson(obj) {
  const canonical = canonicalJson(obj);
  return blake3Hash(canonical);
}

/**
 * Compute Merkle root from array of hex digests
 * @param {string[]} hexDigests - Array of hex digest strings
 * @returns {Promise<string>} Merkle root as hex string
 */
export async function merkleRoot(hexDigests) {
  if (!hexDigests.length) {
    return (await blake3Hash('')).hex;
  }

  if (hexDigests.length === 1) {
    return hexDigests[0];
  }

  // Convert hex strings to buffers
  let level = hexDigests.map(h =>
    Buffer.from(h.replace(/^0x?/i, ''), 'hex')
  );

  // Build merkle tree
  while (level.length > 1) {
    const nextLevel = [];

    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = level[i + 1] || left; // Duplicate last if odd

      const combined = Buffer.concat([left, right]);
      const { bytes } = await blake3Hash(combined);
      nextLevel.push(bytes);
    }

    level = nextLevel;
  }

  return Buffer.from(level[0]).toString('hex');
}

/**
 * Create a content-addressed identifier (CID) using BLAKE3
 * @param {Uint8Array|Buffer} bytes - Content bytes
 * @returns {Promise<string>} CID string
 */
export async function cidBlake3(bytes) {
  const { bytes: hashBytes } = await blake3Hash(bytes);

  // Use SHA2-256 code (0x12) since BLAKE3 isn't standardized in multiformats yet
  // In production, you'd register BLAKE3 or use a reserved code
  const mhDigest = digest.create(0x12, hashBytes);

  // Create CID v1 with 'raw' codec (0x55)
  const cid = mf.CID.createV1(0x55, mhDigest);
  return cid.toString();
}

/**
 * Verify a content address matches data
 * @param {string} address - Content address (blake3-256:hash)
 * @param {Buffer|string} data - Data to verify
 * @returns {Promise<boolean>} True if data matches address
 */
export async function verifyContentAddress(address, data) {
  if (!address.startsWith('blake3-256:')) {
    return false;
  }

  const expectedHash = address.substring(11);
  const { hex: actualHash } = await blake3Hash(data);

  return expectedHash === actualHash;
}

/**
 * Create content address for data
 * @param {Buffer|string} data - Data to address
 * @returns {Promise<string>} Content address (blake3-256:hash)
 */
export async function createContentAddress(data) {
  const { hex } = await blake3Hash(data);
  return `blake3-256:${hex}`;
}

/**
 * Hash KPack manifest deterministically
 * @param {object} manifest - KPack manifest object
 * @returns {Promise<string>} Manifest hash
 */
export async function hashKPackManifest(manifest) {
  // Remove non-deterministic fields
  const manifestCopy = { ...manifest };
  delete manifestCopy.signatures;
  delete manifestCopy.identity;

  const { hex } = await hashCanonicalJson(manifestCopy);
  return hex;
}

/**
 * Create identity field for KPack
 * @param {Buffer} tarContent - TAR archive content
 * @returns {Promise<object>} Identity object with digest, algo, size
 */
export async function createKPackIdentity(tarContent) {
  const { hex } = await blake3Hash(tarContent);

  return {
    digest: `blake3-256:${hex}`,
    algo: 'blake3-256',
    size: tarContent.length
  };
}