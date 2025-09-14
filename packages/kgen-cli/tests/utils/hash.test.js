/**
 * Tests for Hash Utilities
 */

import { describe, it, expect } from 'vitest';
import {
  blake3Hash,
  blake3File,
  canonicalJson,
  hashCanonicalJson,
  merkleRoot,
  cidBlake3,
  verifyContentAddress,
  createContentAddress,
  hashKPackManifest,
  createKPackIdentity
} from '../../src/utils/hash.js';
import { promises as fs } from 'fs';
import { join } from 'path';
import os from 'os';

describe('Hash Utilities', () => {
  describe('blake3Hash', () => {
    it('should produce consistent hashes for same input', async () => {
      const input = 'test data';
      const hash1 = await blake3Hash(input);
      const hash2 = await blake3Hash(input);

      expect(hash1.hex).toBe(hash2.hex);
      expect(hash1.bytes).toEqual(hash2.bytes);
    });

    it('should produce different hashes for different inputs', async () => {
      const hash1 = await blake3Hash('input1');
      const hash2 = await blake3Hash('input2');

      expect(hash1.hex).not.toBe(hash2.hex);
    });

    it('should handle buffer input', async () => {
      const buffer = Buffer.from('test data', 'utf8');
      const hash = await blake3Hash(buffer);

      expect(hash.hex).toBeDefined();
      expect(hash.hex).toHaveLength(64); // 32 bytes = 64 hex chars
    });

    it('should handle empty input', async () => {
      const hash = await blake3Hash('');

      expect(hash.hex).toBeDefined();
      expect(hash.hex).toHaveLength(64);
    });

    it('should produce known hash for known input', async () => {
      // BLAKE3 test vector
      const input = 'test data';
      const hash = await blake3Hash(input);

      // This should be consistent across implementations
      expect(hash.hex).toBe('6a953581d60dbebc9749b56d2383277fb02b58d260b4ccf6f119108fa0f1d4ef');
    });
  });

  describe('blake3File', () => {
    it('should hash file contents', async () => {
      // Create temporary test file
      const tmpDir = await fs.mkdtemp(join(os.tmpdir(), 'blake3-test-'));
      const testFile = join(tmpDir, 'test.txt');
      await fs.writeFile(testFile, 'file content');

      const hash = await blake3File(testFile);

      expect(hash.hex).toBeDefined();
      expect(hash.hex).toHaveLength(64);

      // Clean up
      await fs.rm(tmpDir, { recursive: true });
    });

    it('should produce same hash as blake3Hash for same content', async () => {
      const content = 'test file content';

      // Create temporary test file
      const tmpDir = await fs.mkdtemp(join(os.tmpdir(), 'blake3-test-'));
      const testFile = join(tmpDir, 'test.txt');
      await fs.writeFile(testFile, content);

      const fileHash = await blake3File(testFile);
      const directHash = await blake3Hash(content);

      expect(fileHash.hex).toBe(directHash.hex);

      // Clean up
      await fs.rm(tmpDir, { recursive: true });
    });
  });

  describe('canonicalJson', () => {
    it('should sort object keys', () => {
      const obj = { c: 3, a: 1, b: 2 };
      const canonical = canonicalJson(obj);

      expect(canonical).toBe('{"a":1,"b":2,"c":3}');
    });

    it('should handle nested objects', () => {
      const obj = {
        z: { b: 2, a: 1 },
        a: { y: 2, x: 1 }
      };
      const canonical = canonicalJson(obj);

      expect(canonical).toBe('{"a":{"x":1,"y":2},"z":{"a":1,"b":2}}');
    });

    it('should handle arrays', () => {
      const obj = { arr: [3, 1, 2] };
      const canonical = canonicalJson(obj);

      // Arrays maintain order
      expect(canonical).toBe('{"arr":[3,1,2]}');
    });

    it('should produce identical output for equivalent objects', () => {
      const obj1 = { b: 2, a: 1 };
      const obj2 = { a: 1, b: 2 };

      const canonical1 = canonicalJson(obj1);
      const canonical2 = canonicalJson(obj2);

      expect(canonical1).toBe(canonical2);
    });
  });

  describe('hashCanonicalJson', () => {
    it('should produce consistent hash for equivalent objects', async () => {
      const obj1 = { b: 2, a: 1 };
      const obj2 = { a: 1, b: 2 };

      const hash1 = await hashCanonicalJson(obj1);
      const hash2 = await hashCanonicalJson(obj2);

      expect(hash1.hex).toBe(hash2.hex);
    });

    it('should produce different hashes for different objects', async () => {
      const obj1 = { a: 1 };
      const obj2 = { a: 2 };

      const hash1 = await hashCanonicalJson(obj1);
      const hash2 = await hashCanonicalJson(obj2);

      expect(hash1.hex).not.toBe(hash2.hex);
    });
  });

  describe('merkleRoot', () => {
    it('should handle empty array', async () => {
      const root = await merkleRoot([]);

      expect(root).toBeDefined();
      expect(root).toHaveLength(64);
    });

    it('should handle single hash', async () => {
      const hash = '1234567890abcdef'.repeat(4); // 64 chars
      const root = await merkleRoot([hash]);

      expect(root).toBe(hash);
    });

    it('should compute merkle root for multiple hashes', async () => {
      const hash1 = await blake3Hash('data1');
      const hash2 = await blake3Hash('data2');
      const hash3 = await blake3Hash('data3');

      const root = await merkleRoot([hash1.hex, hash2.hex, hash3.hex]);

      expect(root).toBeDefined();
      expect(root).toHaveLength(64);
    });

    it('should produce consistent merkle root', async () => {
      const hashes = [
        '1111111111111111111111111111111111111111111111111111111111111111',
        '2222222222222222222222222222222222222222222222222222222222222222'
      ];

      const root1 = await merkleRoot(hashes);
      const root2 = await merkleRoot(hashes);

      expect(root1).toBe(root2);
    });

    it('should handle odd number of hashes', async () => {
      const hashes = [
        '1111111111111111111111111111111111111111111111111111111111111111',
        '2222222222222222222222222222222222222222222222222222222222222222',
        '3333333333333333333333333333333333333333333333333333333333333333'
      ];

      const root = await merkleRoot(hashes);

      expect(root).toBeDefined();
      expect(root).toHaveLength(64);
    });
  });

  describe('Content Addressing', () => {
    it('should create content address', async () => {
      const content = 'test content';
      const address = await createContentAddress(content);

      expect(address).toMatch(/^blake3-256:[0-9a-f]{64}$/);
    });

    it('should verify valid content address', async () => {
      const content = 'test content';
      const address = await createContentAddress(content);

      const isValid = await verifyContentAddress(address, content);

      expect(isValid).toBe(true);
    });

    it('should reject invalid content address', async () => {
      const content = 'test content';
      const address = await createContentAddress(content);

      const isValid = await verifyContentAddress(address, 'different content');

      expect(isValid).toBe(false);
    });

    it('should reject malformed address', async () => {
      const isValid = await verifyContentAddress('invalid:address', 'content');

      expect(isValid).toBe(false);
    });
  });

  describe('cidBlake3', () => {
    it('should create CID from bytes', async () => {
      const content = Buffer.from('test content');
      const cid = await cidBlake3(content);

      expect(cid).toBeDefined();
      expect(typeof cid).toBe('string');
    });

    it('should create consistent CIDs', async () => {
      const content = Buffer.from('test content');
      const cid1 = await cidBlake3(content);
      const cid2 = await cidBlake3(content);

      expect(cid1).toBe(cid2);
    });
  });

  describe('KPack specific hashing', () => {
    it('should hash KPack manifest deterministically', async () => {
      const manifest = {
        apiVersion: 'kpack/v1',
        name: 'test-pack',
        version: '1.0.0',
        signatures: ['should be ignored'],
        identity: { should: 'be ignored' }
      };

      const hash1 = await hashKPackManifest(manifest);
      const hash2 = await hashKPackManifest(manifest);

      expect(hash1).toBe(hash2);
      expect(hash1).toHaveLength(64);
    });

    it('should ignore signatures and identity fields', async () => {
      const manifest1 = {
        apiVersion: 'kpack/v1',
        name: 'test-pack',
        version: '1.0.0'
      };

      const manifest2 = {
        apiVersion: 'kpack/v1',
        name: 'test-pack',
        version: '1.0.0',
        signatures: ['ignored'],
        identity: { ignored: true }
      };

      const hash1 = await hashKPackManifest(manifest1);
      const hash2 = await hashKPackManifest(manifest2);

      expect(hash1).toBe(hash2);
    });

    it('should create KPack identity', async () => {
      const tarContent = Buffer.from('tar content here');
      const identity = await createKPackIdentity(tarContent);

      expect(identity).toHaveProperty('digest');
      expect(identity).toHaveProperty('algo', 'blake3-256');
      expect(identity).toHaveProperty('size', tarContent.length);
      expect(identity.digest).toMatch(/^blake3-256:[0-9a-f]{64}$/);
    });
  });
});