/**
 * Tests for Determinism Command
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'fs';
import { join } from 'path';
import os from 'os';
import determinismCommand from '../../src/commands/determinism.js';

describe('Determinism Command', () => {
  let testDir;
  let packDir;

  beforeEach(async () => {
    // Create temporary test directory
    testDir = await fs.mkdtemp(join(os.tmpdir(), 'determinism-test-'));
    packDir = join(testDir, 'test-pack');
    await fs.mkdir(packDir);

    // Create basic KPack structure
    await fs.mkdir(join(packDir, 'IR'));
    await fs.mkdir(join(packDir, 'SHAPES'));
    await fs.mkdir(join(packDir, 'TEMPLATES'));
    await fs.mkdir(join(packDir, 'ARTIFACTS'));
    await fs.mkdir(join(packDir, 'DOCS'));

    // Create test files
    await fs.writeFile(join(packDir, 'kpack.json'), JSON.stringify({
      apiVersion: 'kpack/v1',
      name: 'test-pack',
      version: '1.0.0',
      description: 'Test package'
    }, null, 2));

    await fs.writeFile(join(packDir, 'IR', 'model.ttl'), `
      @prefix ex: <http://example.org/> .
      ex:Subject ex:predicate ex:Object .
    `);

    await fs.writeFile(join(packDir, 'TEMPLATES', 'template.njk'), `
      {{ title }}
      {{ content }}
    `);

    await fs.writeFile(join(packDir, 'ARTIFACTS', 'output.txt'), 'Generated output');
  });

  afterEach(async () => {
    // Clean up test directory
    await fs.rm(testDir, { recursive: true, force: true });
  });

  describe('create action', () => {
    it('should create determinism proof', async () => {
      const args = {
        action: 'create',
        packDir: packDir,
        json: true
      };

      // Mock console.log to capture output
      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      await determinismCommand.run({ args });

      console.log = originalLog;

      // Parse the JSON output
      const proof = JSON.parse(outputs[0]);

      expect(proof).toHaveProperty('apiVersion', 'kpack/determinism-v1');
      expect(proof).toHaveProperty('timestamp');
      expect(proof).toHaveProperty('packDir', 'test-pack');
      expect(proof).toHaveProperty('inputs');
      expect(proof).toHaveProperty('outputs');
      expect(proof).toHaveProperty('environment');
      expect(proof).toHaveProperty('transformation');
      expect(proof).toHaveProperty('hashes');
      expect(proof).toHaveProperty('guarantee');
    });

    it('should include input files in proof', async () => {
      const args = {
        action: 'create',
        packDir: packDir,
        json: true
      };

      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      await determinismCommand.run({ args });

      console.log = originalLog;

      const proof = JSON.parse(outputs[0]);

      // Check inputs
      expect(proof.inputs).toBeInstanceOf(Array);
      expect(proof.inputs.some(i => i.path === 'IR/model.ttl')).toBe(true);
      expect(proof.inputs.some(i => i.path === 'TEMPLATES/template.njk')).toBe(true);

      // Each input should have required fields
      proof.inputs.forEach(input => {
        expect(input).toHaveProperty('path');
        expect(input).toHaveProperty('digest');
        expect(input.digest).toMatch(/^blake3-256:[0-9a-f]{64}$/);
        expect(input).toHaveProperty('size');
        expect(input).toHaveProperty('mtime');
      });
    });

    it('should include output files in proof', async () => {
      const args = {
        action: 'create',
        packDir: packDir,
        json: true
      };

      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      await determinismCommand.run({ args });

      console.log = originalLog;

      const proof = JSON.parse(outputs[0]);

      // Check outputs
      expect(proof.outputs).toBeInstanceOf(Array);
      expect(proof.outputs.some(o => o.path === 'ARTIFACTS/output.txt')).toBe(true);
    });

    it('should calculate merkle roots', async () => {
      const args = {
        action: 'create',
        packDir: packDir,
        json: true
      };

      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      await determinismCommand.run({ args });

      console.log = originalLog;

      const proof = JSON.parse(outputs[0]);

      expect(proof.hashes).toHaveProperty('inputs');
      expect(proof.hashes.inputs).toMatch(/^[0-9a-f]{64}$/);
      expect(proof.hashes).toHaveProperty('outputs');
      expect(proof.hashes.outputs).toMatch(/^[0-9a-f]{64}$/);
      expect(proof.hashes).toHaveProperty('manifest');
      expect(proof.hashes).toHaveProperty('environment');
    });

    it('should write proof file', async () => {
      const proofPath = join(packDir, 'DETERMINISM', 'proof.json');

      const args = {
        action: 'create',
        packDir: packDir,
        output: proofPath
      };

      await determinismCommand.run({ args });

      // Check proof file exists
      const proofExists = await fs.access(proofPath).then(() => true).catch(() => false);
      expect(proofExists).toBe(true);

      // Verify it's valid JSON
      const proofContent = await fs.readFile(proofPath, 'utf8');
      const proof = JSON.parse(proofContent);
      expect(proof).toHaveProperty('apiVersion');
    });

    it('should create README', async () => {
      const args = {
        action: 'create',
        packDir: packDir
      };

      await determinismCommand.run({ args });

      const readmePath = join(packDir, 'DETERMINISM', 'README.md');
      const readmeExists = await fs.access(readmePath).then(() => true).catch(() => false);
      expect(readmeExists).toBe(true);

      const readme = await fs.readFile(readmePath, 'utf8');
      expect(readme).toContain('Determinism Proof');
      expect(readme).toContain('Input:');
      expect(readme).toContain('Output:');
    });
  });

  describe('verify action', () => {
    it('should verify valid proof', async () => {
      // First create a proof
      const proofPath = join(packDir, 'DETERMINISM', 'proof.json');
      await determinismCommand.run({
        args: {
          action: 'create',
          packDir: packDir,
          output: proofPath
        }
      });

      // Now verify it
      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      await determinismCommand.run({
        args: {
          action: 'verify',
          packDir: packDir,
          proof: proofPath,
          json: true
        }
      });

      console.log = originalLog;

      const results = JSON.parse(outputs[0]);
      expect(results.valid).toBe(true);
      expect(results.checks).toBeInstanceOf(Array);
      expect(results.errors).toEqual([]);
    });

    it('should detect modified input', async () => {
      // Create proof
      const proofPath = join(packDir, 'DETERMINISM', 'proof.json');
      await determinismCommand.run({
        args: {
          action: 'create',
          packDir: packDir,
          output: proofPath
        }
      });

      // Modify an input file
      await fs.writeFile(join(packDir, 'IR', 'model.ttl'), 'Modified content');

      // Verify should fail
      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      await determinismCommand.run({
        args: {
          action: 'verify',
          packDir: packDir,
          proof: proofPath,
          json: true,
          strict: false // Don't exit on failure
        }
      });

      console.log = originalLog;

      const results = JSON.parse(outputs[0]);
      expect(results.valid).toBe(false);
      expect(results.errors).toContain('Input hash mismatch: IR/model.ttl');
    });

    it('should detect missing file', async () => {
      // Create proof
      const proofPath = join(packDir, 'DETERMINISM', 'proof.json');
      await determinismCommand.run({
        args: {
          action: 'create',
          packDir: packDir,
          output: proofPath
        }
      });

      // Delete a file
      await fs.unlink(join(packDir, 'ARTIFACTS', 'output.txt'));

      // Verify should detect missing file
      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      await determinismCommand.run({
        args: {
          action: 'verify',
          packDir: packDir,
          proof: proofPath,
          json: true,
          strict: false
        }
      });

      console.log = originalLog;

      const results = JSON.parse(outputs[0]);
      expect(results.valid).toBe(false);
      expect(results.errors).toContain('Missing output: ARTIFACTS/output.txt');
    });

    it('should write verification log', async () => {
      // Create and verify proof
      const proofPath = join(packDir, 'DETERMINISM', 'proof.json');
      await determinismCommand.run({
        args: {
          action: 'create',
          packDir: packDir,
          output: proofPath
        }
      });

      await determinismCommand.run({
        args: {
          action: 'verify',
          packDir: packDir,
          proof: proofPath
        }
      });

      // Check log file
      const logPath = join(packDir, 'DETERMINISM', 'verification.log');
      const logExists = await fs.access(logPath).then(() => true).catch(() => false);
      expect(logExists).toBe(true);

      const log = JSON.parse(await fs.readFile(logPath, 'utf8'));
      expect(log).toHaveProperty('timestamp');
      expect(log).toHaveProperty('proofFile');
      expect(log).toHaveProperty('results');
    });
  });

  describe('compare action', () => {
    it('should compare identical proofs', async () => {
      // Create two identical proofs
      const proof1Path = join(testDir, 'proof1.json');
      const proof2Path = join(testDir, 'proof2.json');

      await determinismCommand.run({
        args: {
          action: 'create',
          packDir: packDir,
          output: proof1Path
        }
      });

      await determinismCommand.run({
        args: {
          action: 'create',
          packDir: packDir,
          output: proof2Path
        }
      });

      // Compare them
      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      await determinismCommand.run({
        args: {
          action: 'compare',
          proof: proof1Path,
          output: proof2Path,
          json: true
        }
      });

      console.log = originalLog;

      const comparison = JSON.parse(outputs[0]);
      expect(comparison.identical).toBe(true);
      expect(comparison.inputsMatch).toBe(true);
      expect(comparison.differences).toEqual([]);
    });

    it('should detect differences', async () => {
      // Create first proof
      const proof1Path = join(testDir, 'proof1.json');
      await determinismCommand.run({
        args: {
          action: 'create',
          packDir: packDir,
          output: proof1Path
        }
      });

      // Modify output
      await fs.writeFile(join(packDir, 'ARTIFACTS', 'output.txt'), 'Different output');

      // Create second proof
      const proof2Path = join(testDir, 'proof2.json');
      await determinismCommand.run({
        args: {
          action: 'create',
          packDir: packDir,
          output: proof2Path
        }
      });

      // Compare them
      const outputs = [];
      const originalLog = console.log;
      console.log = (msg) => outputs.push(msg);

      await determinismCommand.run({
        args: {
          action: 'compare',
          proof: proof1Path,
          output: proof2Path,
          json: true
        }
      });

      console.log = originalLog;

      const comparison = JSON.parse(outputs[0]);
      expect(comparison.identical).toBe(false);
      expect(comparison.inputsMatch).toBe(true);
      expect(comparison.differences).toContain('Hash mismatch: ARTIFACTS/output.txt');
    });
  });
});