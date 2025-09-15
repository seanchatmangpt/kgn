/**
 * Production Hash Adapter with Multiple Algorithms
 *
 * DETERMINISTIC HASHING - NO FALLBACKS
 * Supports Blake3, SHA-256, SHA-512, Keccak, and more
 */

import { blake3 } from '@noble/hashes/blake3';
import { blake2b } from '@noble/hashes/blake2b';
import { blake2s } from '@noble/hashes/blake2s';
import { sha256 } from '@noble/hashes/sha256';
import { sha512 } from '@noble/hashes/sha512';
import { sha3_256, sha3_512, keccak_256, keccak_512 } from '@noble/hashes/sha3';
import { ripemd160 } from '@noble/hashes/ripemd160';
import { pbkdf2 } from '@noble/hashes/pbkdf2';
import { scrypt } from '@noble/hashes/scrypt';
import { argon2id } from '@noble/hashes/argon2';

export class HashProductionAdapter {
  constructor() {
    // No options - everything is deterministic
  }

  /**
   * Blake3 hash - PRIMARY ALGORITHM
   */
  b3(bytes) {
    return blake3(this._toBytes(bytes));
  }

  /**
   * Blake3 hash as hex string
   */
  b3hex(bytes) {
    return this._toHex(this.b3(bytes));
  }

  /**
   * Blake3 with key (MAC)
   */
  b3mac(bytes, key) {
    return blake3(this._toBytes(bytes), { key: this._toBytes(key) });
  }

  /**
   * Blake3 key derivation
   */
  b3kdf(bytes, context, length = 32) {
    return blake3(this._toBytes(bytes), {
      context: this._toBytes(context),
      dkLen: length
    });
  }

  /**
   * SHA-256 hash
   */
  sha256(bytes) {
    return sha256(this._toBytes(bytes));
  }

  /**
   * SHA-256 as hex
   */
  sha256hex(bytes) {
    return this._toHex(this.sha256(bytes));
  }

  /**
   * SHA-512 hash
   */
  sha512(bytes) {
    return sha512(this._toBytes(bytes));
  }

  /**
   * SHA-512 as hex
   */
  sha512hex(bytes) {
    return this._toHex(this.sha512(bytes));
  }

  /**
   * SHA3-256 hash
   */
  sha3_256(bytes) {
    return sha3_256(this._toBytes(bytes));
  }

  /**
   * SHA3-512 hash
   */
  sha3_512(bytes) {
    return sha3_512(this._toBytes(bytes));
  }

  /**
   * Keccak-256 (Ethereum compatible)
   */
  keccak256(bytes) {
    return keccak_256(this._toBytes(bytes));
  }

  /**
   * Keccak-512
   */
  keccak512(bytes) {
    return keccak_512(this._toBytes(bytes));
  }

  /**
   * Blake2b hash (configurable size)
   */
  blake2b(bytes, size = 64) {
    return blake2b(this._toBytes(bytes), { dkLen: size });
  }

  /**
   * Blake2s hash (32 bytes max)
   */
  blake2s(bytes, size = 32) {
    return blake2s(this._toBytes(bytes), { dkLen: size });
  }

  /**
   * RIPEMD-160 (Bitcoin compatible)
   */
  ripemd160(bytes) {
    return ripemd160(this._toBytes(bytes));
  }

  /**
   * Double SHA-256 (Bitcoin block hashing)
   */
  doubleSha256(bytes) {
    return sha256(sha256(this._toBytes(bytes)));
  }

  /**
   * Hash160 (SHA-256 then RIPEMD-160, Bitcoin addresses)
   */
  hash160(bytes) {
    return ripemd160(sha256(this._toBytes(bytes)));
  }

  /**
   * PBKDF2 key derivation
   */
  async pbkdf2(password, salt, iterations = 100000, keyLength = 32) {
    return pbkdf2(sha256, this._toBytes(password), this._toBytes(salt), {
      c: iterations,
      dkLen: keyLength
    });
  }

  /**
   * Scrypt key derivation
   */
  async scrypt(password, salt, N = 16384, r = 8, p = 1, keyLength = 32) {
    return scrypt(this._toBytes(password), this._toBytes(salt), {
      N, r, p, dkLen: keyLength
    });
  }

  /**
   * Argon2id key derivation (memory-hard)
   */
  async argon2id(password, salt, time = 3, memory = 65536, parallelism = 4, keyLength = 32) {
    return argon2id(this._toBytes(password), this._toBytes(salt), {
      t: time,
      m: memory,
      p: parallelism,
      dkLen: keyLength
    });
  }

  /**
   * Merkle tree root from array of hashes
   */
  merkleRoot(items) {
    if (items.length === 0) {
      return blake3(new Uint8Array(0));
    }

    // Convert all items to hashes
    let level = items.map(item => {
      if (item instanceof Uint8Array && item.length === 32) {
        return item; // Already a hash
      }
      return blake3(this._toBytes(item));
    });

    // Build tree
    while (level.length > 1) {
      const nextLevel = [];
      for (let i = 0; i < level.length; i += 2) {
        const left = level[i];
        const right = level[i + 1] || left; // Duplicate last if odd
        const combined = new Uint8Array(64);
        combined.set(left, 0);
        combined.set(right, 32);
        nextLevel.push(blake3(combined));
      }
      level = nextLevel;
    }

    return level[0];
  }

  /**
   * Merkle proof for item at index
   */
  merkleProof(items, index) {
    if (index >= items.length) {
      throw new Error(`Index ${index} out of bounds`);
    }

    const proof = [];
    let level = items.map(item => blake3(this._toBytes(item)));
    let currentIndex = index;

    while (level.length > 1) {
      const siblingIndex = currentIndex % 2 === 0 ? currentIndex + 1 : currentIndex - 1;

      if (siblingIndex < level.length) {
        proof.push({
          hash: level[siblingIndex],
          position: currentIndex % 2 === 0 ? 'right' : 'left'
        });
      }

      // Next level
      const nextLevel = [];
      for (let i = 0; i < level.length; i += 2) {
        const left = level[i];
        const right = level[i + 1] || left;
        const combined = new Uint8Array(64);
        combined.set(left, 0);
        combined.set(right, 32);
        nextLevel.push(blake3(combined));
      }

      level = nextLevel;
      currentIndex = Math.floor(currentIndex / 2);
    }

    return {
      root: level[0],
      proof,
      leaf: blake3(this._toBytes(items[index]))
    };
  }

  /**
   * Verify Merkle proof
   */
  verifyMerkleProof(leaf, proof, root) {
    let hash = leaf instanceof Uint8Array ? leaf : blake3(this._toBytes(leaf));

    for (const step of proof) {
      const combined = new Uint8Array(64);
      if (step.position === 'left') {
        combined.set(step.hash, 0);
        combined.set(hash, 32);
      } else {
        combined.set(hash, 0);
        combined.set(step.hash, 32);
      }
      hash = blake3(combined);
    }

    const expectedRoot = root instanceof Uint8Array ? root : this._toBytes(root);
    return this._arrayEquals(hash, expectedRoot);
  }

  /**
   * Create hash chain
   */
  hashChain(seed, length) {
    const chain = [];
    let current = blake3(this._toBytes(seed));

    for (let i = 0; i < length; i++) {
      chain.push(current);
      current = blake3(current);
    }

    return chain;
  }

  /**
   * Time-lock puzzle hash (hash chain with iterations)
   */
  timeLockHash(bytes, iterations) {
    let hash = blake3(this._toBytes(bytes));

    for (let i = 0; i < iterations; i++) {
      hash = blake3(hash);
    }

    return hash;
  }

  /**
   * Cuckoo cycle proof-of-work
   */
  cuckooHash(bytes, edgeBits = 29) {
    const input = this._toBytes(bytes);
    const siphashKey = blake3(input).slice(0, 16);

    // Simplified Cuckoo Cycle (real implementation would be more complex)
    const edges = 1 << edgeBits;
    const mask = edges - 1;

    const graph = new Uint32Array(edges);
    for (let nonce = 0; nonce < edges; nonce++) {
      const edge = this._sipHash(siphashKey, nonce) & mask;
      graph[edge] = nonce;
    }

    return blake3(graph);
  }

  /**
   * SipHash for Cuckoo (simplified)
   */
  _sipHash(key, nonce) {
    // Simplified SipHash-2-4
    const k0 = (key[0] | (key[1] << 8) | (key[2] << 16) | (key[3] << 24)) >>> 0;
    const k1 = (key[4] | (key[5] << 8) | (key[6] << 16) | (key[7] << 24)) >>> 0;

    let v0 = k0 ^ 0x736f6d65;
    let v1 = k1 ^ 0x646f7261;
    let v2 = k0 ^ 0x6c796765;
    let v3 = k1 ^ 0x74656462;

    v3 ^= nonce;
    v0 = (v0 + v1) >>> 0;
    v2 = (v2 + v3) >>> 0;
    v1 = ((v1 << 13) | (v1 >>> 19)) >>> 0;
    v1 ^= v0;

    return v0 ^ v1 ^ v2 ^ v3;
  }

  /**
   * Consistent hashing for distributed systems
   */
  consistentHash(key, buckets) {
    const hash = blake3(this._toBytes(key));
    const hashInt = this._bytesToBigInt(hash);
    const bucketIndex = Number(hashInt % BigInt(buckets));
    return bucketIndex;
  }

  /**
   * Rendezvous hashing (highest random weight)
   */
  rendezvousHash(key, nodes) {
    let maxWeight = -1n;
    let selectedNode = null;

    for (const node of nodes) {
      const combined = new Uint8Array(
        this._toBytes(key).length + this._toBytes(node).length
      );
      combined.set(this._toBytes(key), 0);
      combined.set(this._toBytes(node), this._toBytes(key).length);

      const hash = blake3(combined);
      const weight = this._bytesToBigInt(hash);

      if (weight > maxWeight) {
        maxWeight = weight;
        selectedNode = node;
      }
    }

    return selectedNode;
  }

  /**
   * Convert to bytes - NO DEFENSIVE PROGRAMMING
   */
  _toBytes(input) {
    if (input instanceof Uint8Array) return input;
    if (typeof input === 'string') return new TextEncoder().encode(input);
    if (Buffer.isBuffer(input)) return new Uint8Array(input);
    if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer);
    throw new Error(`Cannot convert ${typeof input} to bytes`);
  }

  /**
   * Convert bytes to hex
   */
  _toHex(bytes) {
    return Array.from(bytes)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  /**
   * Convert bytes to BigInt
   */
  _bytesToBigInt(bytes) {
    let result = 0n;
    for (const byte of bytes) {
      result = (result << 8n) | BigInt(byte);
    }
    return result;
  }

  /**
   * Compare arrays
   */
  _arrayEquals(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }
}

export default HashProductionAdapter;