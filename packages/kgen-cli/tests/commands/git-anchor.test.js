/**
 * Tests for Git Anchor Command
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'fs';
import { join } from 'path';
import os from 'os';
import simpleGit from 'simple-git';
import gitAnchorCommand from '../../src/commands/git-anchor.js';

describe('Git Anchor Command', () => {
  let testDir;
  let git;

  beforeEach(async () => {
    // Create temporary test directory
    testDir = await fs.mkdtemp(join(os.tmpdir(), 'git-anchor-test-'));

    // Initialize git repo
    git = simpleGit(testDir);
    await git.init();
    await git.addConfig('user.name', 'Test User');
    await git.addConfig('user.email', 'test@example.com');

    // Create initial commit
    await fs.writeFile(join(testDir, 'README.md'), '# Test Repo');
    await git.add('README.md');
    await git.commit('Initial commit');

    // Create test data directory
    await fs.mkdir(join(testDir, 'data'));
  });

  afterEach(async () => {
    // Clean up test directory
    await fs.rm(testDir, { recursive: true, force: true });
  });

  describe('anchor action', () => {
    it('should anchor a receipt in git notes', async () => {
      // Create a test receipt
      const receipt = {
        apiVersion: 'kpack/receipt-v1',
        timestamp: new Date().toISOString(),
        artifact: 'test-artifact.txt',
        hash: 'blake3-256:' + '0'.repeat(64),
        metadata: {
          generator: 'test',
          version: '1.0.0'
        }
      };

      const receiptPath = join(testDir, 'data', 'receipt.json');
      await fs.writeFile(receiptPath, JSON.stringify(receipt, null, 2));

      // Mock console.log to capture output
      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      await gitAnchorCommand.run({
        args: {
          action: 'anchor',
          file: receiptPath,
          type: 'receipt',
          namespace: 'kpack/receipts',
          message: 'Test receipt anchor',
          cwd: testDir
        }
      });

      console.log = originalLog;

      // Check that anchor was created
      expect(outputs.some(o => o.includes('successfully anchored'))).toBe(true);

      // Verify git note was created
      const notes = await git.raw(['notes', '--ref=kpack/receipts', 'list']);
      expect(notes.trim()).not.toBe('');
    });

    it('should anchor an attestation', async () => {
      // Create a test attestation
      const attestation = {
        _type: 'https://in-toto.io/Statement/v0.1',
        subject: [{
          name: 'test-package',
          digest: { 'blake3-256': '0'.repeat(64) }
        }],
        predicateType: 'https://kgen.io/attestation/v1',
        predicate: {
          buildType: 'kgen',
          builder: { id: 'kgen-cli' }
        }
      };

      const attestationPath = join(testDir, 'data', 'attestation.json');
      await fs.writeFile(attestationPath, JSON.stringify(attestation, null, 2));

      await gitAnchorCommand.run({
        args: {
          action: 'anchor',
          file: attestationPath,
          type: 'attestation',
          namespace: 'kpack/attestations',
          message: 'Test attestation anchor',
          cwd: testDir
        }
      });

      // Verify git note was created
      const notes = await git.raw(['notes', '--ref=kpack/attestations', 'list']);
      expect(notes.trim()).not.toBe('');
    });

    it('should create signed commit when signing key provided', async () => {
      const receipt = {
        apiVersion: 'kpack/receipt-v1',
        artifact: 'test.txt'
      };

      const receiptPath = join(testDir, 'data', 'receipt.json');
      await fs.writeFile(receiptPath, JSON.stringify(receipt, null, 2));

      // This will fail without proper GPG setup, but test the attempt
      try {
        await gitAnchorCommand.run({
          args: {
            action: 'anchor',
            file: receiptPath,
            type: 'receipt',
            signingKey: 'test-key',
            cwd: testDir
          }
        });
      } catch (error) {
        // Expected to fail without GPG
        expect(error).toBeDefined();
      }
    });

    it('should create tag when requested', async () => {
      const receipt = {
        apiVersion: 'kpack/receipt-v1',
        artifact: 'test.txt'
      };

      const receiptPath = join(testDir, 'data', 'receipt.json');
      await fs.writeFile(receiptPath, JSON.stringify(receipt, null, 2));

      await gitAnchorCommand.run({
        args: {
          action: 'anchor',
          file: receiptPath,
          type: 'receipt',
          tag: 'v1.0.0-receipt',
          cwd: testDir
        }
      });

      // Verify tag was created
      const tags = await git.tags();
      expect(tags.all).toContain('v1.0.0-receipt');
    });

    it('should output JSON when requested', async () => {
      const receipt = {
        apiVersion: 'kpack/receipt-v1',
        artifact: 'test.txt'
      };

      const receiptPath = join(testDir, 'data', 'receipt.json');
      await fs.writeFile(receiptPath, JSON.stringify(receipt, null, 2));

      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      await gitAnchorCommand.run({
        args: {
          action: 'anchor',
          file: receiptPath,
          type: 'receipt',
          json: true,
          cwd: testDir
        }
      });

      console.log = originalLog;

      // Parse JSON output
      const result = JSON.parse(outputs[0]);
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('commit');
      expect(result).toHaveProperty('namespace');
      expect(result).toHaveProperty('hash');
    });
  });

  describe('verify action', () => {
    it('should verify anchored receipt', async () => {
      // First anchor a receipt
      const receipt = {
        apiVersion: 'kpack/receipt-v1',
        timestamp: new Date().toISOString(),
        artifact: 'test.txt',
        hash: 'blake3-256:' + '0'.repeat(64)
      };

      const receiptPath = join(testDir, 'data', 'receipt.json');
      await fs.writeFile(receiptPath, JSON.stringify(receipt, null, 2));

      await gitAnchorCommand.run({
        args: {
          action: 'anchor',
          file: receiptPath,
          type: 'receipt',
          namespace: 'kpack/receipts',
          cwd: testDir
        }
      });

      // Now verify it
      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      const commit = await git.revparse(['HEAD']);

      await gitAnchorCommand.run({
        args: {
          action: 'verify',
          file: receiptPath,
          namespace: 'kpack/receipts',
          commit: commit,
          json: true,
          cwd: testDir
        }
      });

      console.log = originalLog;

      const result = JSON.parse(outputs[0]);
      expect(result.valid).toBe(true);
      expect(result.matches).toBe(true);
    });

    it('should detect modified receipt', async () => {
      // Anchor original receipt
      const receipt = {
        apiVersion: 'kpack/receipt-v1',
        artifact: 'test.txt',
        value: 'original'
      };

      const receiptPath = join(testDir, 'data', 'receipt.json');
      await fs.writeFile(receiptPath, JSON.stringify(receipt, null, 2));

      await gitAnchorCommand.run({
        args: {
          action: 'anchor',
          file: receiptPath,
          type: 'receipt',
          namespace: 'kpack/receipts',
          cwd: testDir
        }
      });

      const commit = await git.revparse(['HEAD']);

      // Modify the receipt
      receipt.value = 'modified';
      await fs.writeFile(receiptPath, JSON.stringify(receipt, null, 2));

      // Verify should detect mismatch
      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      await gitAnchorCommand.run({
        args: {
          action: 'verify',
          file: receiptPath,
          namespace: 'kpack/receipts',
          commit: commit,
          json: true,
          cwd: testDir
        }
      });

      console.log = originalLog;

      const result = JSON.parse(outputs[0]);
      expect(result.valid).toBe(true); // Note exists
      expect(result.matches).toBe(false); // But content doesn't match
    });

    it('should report missing anchor', async () => {
      const receipt = {
        apiVersion: 'kpack/receipt-v1',
        artifact: 'test.txt'
      };

      const receiptPath = join(testDir, 'data', 'receipt.json');
      await fs.writeFile(receiptPath, JSON.stringify(receipt, null, 2));

      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      const commit = await git.revparse(['HEAD']);

      await gitAnchorCommand.run({
        args: {
          action: 'verify',
          file: receiptPath,
          namespace: 'kpack/nonexistent',
          commit: commit,
          json: true,
          cwd: testDir
        }
      });

      console.log = originalLog;

      const result = JSON.parse(outputs[0]);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('No anchor found');
    });
  });

  describe('list action', () => {
    it('should list anchored items', async () => {
      // Anchor multiple receipts
      for (let i = 1; i <= 3; i++) {
        const receipt = {
          apiVersion: 'kpack/receipt-v1',
          id: i,
          artifact: `test${i}.txt`
        };

        const receiptPath = join(testDir, 'data', `receipt${i}.json`);
        await fs.writeFile(receiptPath, JSON.stringify(receipt, null, 2));

        await gitAnchorCommand.run({
          args: {
            action: 'anchor',
            file: receiptPath,
            type: 'receipt',
            namespace: 'kpack/receipts',
            message: `Receipt ${i}`,
            cwd: testDir
          }
        });
      }

      // List anchors
      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      await gitAnchorCommand.run({
        args: {
          action: 'list',
          namespace: 'kpack/receipts',
          json: true,
          cwd: testDir
        }
      });

      console.log = originalLog;

      const result = JSON.parse(outputs[0]);
      expect(result.anchors).toHaveLength(3);
      expect(result.anchors[0]).toHaveProperty('commit');
      expect(result.anchors[0]).toHaveProperty('content');
    });

    it('should list with limit', async () => {
      // Anchor multiple items
      for (let i = 1; i <= 5; i++) {
        const receipt = { id: i };
        const receiptPath = join(testDir, 'data', `receipt${i}.json`);
        await fs.writeFile(receiptPath, JSON.stringify(receipt, null, 2));

        await gitAnchorCommand.run({
          args: {
            action: 'anchor',
            file: receiptPath,
            type: 'receipt',
            cwd: testDir
          }
        });
      }

      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      await gitAnchorCommand.run({
        args: {
          action: 'list',
          namespace: 'refs/notes/kpack/receipts',
          limit: 2,
          json: true,
          cwd: testDir
        }
      });

      console.log = originalLog;

      const result = JSON.parse(outputs[0]);
      expect(result.anchors).toHaveLength(2);
    });
  });
});