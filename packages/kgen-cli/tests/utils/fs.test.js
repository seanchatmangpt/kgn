/**
 * Tests for File System Utilities
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  listFilesDeterministic,
  readNormalized,
  scanDirectory,
  exists,
  ensureDir,
  copyFile,
  writeFileAtomic,
  readJson,
  writeJson
} from '../../src/utils/fs.js';
import { promises as fs } from 'fs';
import { join } from 'path';
import os from 'os';

describe('File System Utilities', () => {
  let testDir;

  beforeEach(async () => {
    // Create temporary test directory
    testDir = await fs.mkdtemp(join(os.tmpdir(), 'fs-test-'));
  });

  afterEach(async () => {
    // Clean up test directory
    await fs.rm(testDir, { recursive: true, force: true });
  });

  describe('listFilesDeterministic', () => {
    it('should list files in deterministic order', async () => {
      // Create test files
      await fs.writeFile(join(testDir, 'c.txt'), 'c');
      await fs.writeFile(join(testDir, 'a.txt'), 'a');
      await fs.writeFile(join(testDir, 'b.txt'), 'b');

      const files = await listFilesDeterministic(testDir);

      expect(files).toEqual(['a.txt', 'b.txt', 'c.txt']);
    });

    it('should handle nested directories', async () => {
      // Create nested structure
      await fs.mkdir(join(testDir, 'sub'));
      await fs.writeFile(join(testDir, 'root.txt'), 'root');
      await fs.writeFile(join(testDir, 'sub', 'nested.txt'), 'nested');

      const files = await listFilesDeterministic(testDir);

      expect(files).toContain('root.txt');
      expect(files).toContain('sub/nested.txt');
      expect(files).toEqual(files.sort());
    });

    it('should respect .gitignore patterns', async () => {
      // Create files and .gitignore
      await fs.writeFile(join(testDir, 'include.txt'), 'yes');
      await fs.writeFile(join(testDir, 'exclude.txt'), 'no');
      await fs.writeFile(join(testDir, '.gitignore'), 'exclude.txt');

      const files = await listFilesDeterministic(testDir);

      expect(files).toContain('include.txt');
      expect(files).not.toContain('exclude.txt');
    });

    it('should respect .kpackignore patterns', async () => {
      // Create files and .kpackignore
      await fs.writeFile(join(testDir, 'include.txt'), 'yes');
      await fs.writeFile(join(testDir, 'secret.key'), 'no');
      await fs.writeFile(join(testDir, '.kpackignore'), '*.key');

      const files = await listFilesDeterministic(testDir);

      expect(files).toContain('include.txt');
      expect(files).not.toContain('secret.key');
    });

    it('should include dot files', async () => {
      await fs.writeFile(join(testDir, '.hidden'), 'hidden');
      await fs.writeFile(join(testDir, 'visible.txt'), 'visible');

      const files = await listFilesDeterministic(testDir);

      expect(files).toContain('.hidden');
      expect(files).toContain('visible.txt');
    });

    it('should handle glob patterns', async () => {
      await fs.writeFile(join(testDir, 'test.js'), 'js');
      await fs.writeFile(join(testDir, 'test.txt'), 'txt');
      await fs.writeFile(join(testDir, 'other.md'), 'md');

      const files = await listFilesDeterministic(testDir, {
        patterns: ['*.js', '*.txt']
      });

      expect(files).toContain('test.js');
      expect(files).toContain('test.txt');
      expect(files).not.toContain('other.md');
    });
  });

  describe('readNormalized', () => {
    it('should normalize line endings to LF', async () => {
      const crlf = 'line1\r\nline2\r\nline3';
      await fs.writeFile(join(testDir, 'crlf.txt'), crlf);

      const content = await readNormalized(testDir, 'crlf.txt');

      expect(content.toString()).toBe('line1\nline2\nline3');
    });

    it('should remove trailing whitespace', async () => {
      const content = 'line1  \nline2\t\nline3 ';
      await fs.writeFile(join(testDir, 'spaces.txt'), content);

      const normalized = await readNormalized(testDir, 'spaces.txt');

      expect(normalized.toString()).toBe('line1\nline2\nline3');
    });

    it('should preserve binary files', async () => {
      const binary = Buffer.from([0x00, 0xFF, 0x42, 0x13, 0x37]);
      await fs.writeFile(join(testDir, 'binary.dat'), binary);

      const content = await readNormalized(testDir, 'binary.dat');

      expect(content).toEqual(binary);
    });

    it('should detect text vs binary by extension', async () => {
      const text = 'text content';
      const binary = Buffer.from([0x00, 0xFF]);

      await fs.writeFile(join(testDir, 'file.txt'), text);
      await fs.writeFile(join(testDir, 'file.bin'), binary);

      const textContent = await readNormalized(testDir, 'file.txt');
      const binaryContent = await readNormalized(testDir, 'file.bin');

      expect(textContent.toString()).toBe(text);
      expect(binaryContent).toEqual(binary);
    });
  });

  describe('scanDirectory', () => {
    it('should scan directory recursively', async () => {
      // Create nested structure
      await fs.mkdir(join(testDir, 'sub1'));
      await fs.mkdir(join(testDir, 'sub1', 'sub2'));
      await fs.writeFile(join(testDir, 'root.txt'), 'root');
      await fs.writeFile(join(testDir, 'sub1', 'file1.txt'), 'file1');
      await fs.writeFile(join(testDir, 'sub1', 'sub2', 'file2.txt'), 'file2');

      const results = [];
      await scanDirectory(testDir, '', results);

      expect(results).toHaveLength(3);
      expect(results.map(r => r.path)).toContain('root.txt');
      expect(results.map(r => r.path)).toContain('sub1/file1.txt');
      expect(results.map(r => r.path)).toContain('sub1/sub2/file2.txt');
    });

    it('should include file metadata', async () => {
      await fs.writeFile(join(testDir, 'test.txt'), 'content');

      const results = [];
      await scanDirectory(testDir, '', results);

      expect(results).toHaveLength(1);
      expect(results[0]).toHaveProperty('path', 'test.txt');
      expect(results[0]).toHaveProperty('fullPath');
      expect(results[0]).toHaveProperty('size', 7);
      expect(results[0]).toHaveProperty('mtime');
    });

    it('should skip hidden directories', async () => {
      await fs.mkdir(join(testDir, '.hidden'));
      await fs.mkdir(join(testDir, 'visible'));
      await fs.writeFile(join(testDir, '.hidden', 'secret.txt'), 'secret');
      await fs.writeFile(join(testDir, 'visible', 'public.txt'), 'public');

      const results = [];
      await scanDirectory(testDir, '', results);

      expect(results.map(r => r.path)).toContain('visible/public.txt');
      expect(results.map(r => r.path)).not.toContain('.hidden/secret.txt');
    });
  });

  describe('exists', () => {
    it('should return true for existing file', async () => {
      await fs.writeFile(join(testDir, 'exists.txt'), 'yes');

      const result = await exists(join(testDir, 'exists.txt'));

      expect(result).toBe(true);
    });

    it('should return false for non-existing file', async () => {
      const result = await exists(join(testDir, 'not-exists.txt'));

      expect(result).toBe(false);
    });

    it('should return true for directory', async () => {
      await fs.mkdir(join(testDir, 'subdir'));

      const result = await exists(join(testDir, 'subdir'));

      expect(result).toBe(true);
    });
  });

  describe('ensureDir', () => {
    it('should create directory if not exists', async () => {
      const dirPath = join(testDir, 'new-dir');

      await ensureDir(dirPath);

      const stats = await fs.stat(dirPath);
      expect(stats.isDirectory()).toBe(true);
    });

    it('should create nested directories', async () => {
      const dirPath = join(testDir, 'a', 'b', 'c');

      await ensureDir(dirPath);

      const stats = await fs.stat(dirPath);
      expect(stats.isDirectory()).toBe(true);
    });

    it('should not error if directory exists', async () => {
      const dirPath = join(testDir, 'existing');
      await fs.mkdir(dirPath);

      await expect(ensureDir(dirPath)).resolves.not.toThrow();
    });
  });

  describe('copyFile', () => {
    it('should copy file with timestamps', async () => {
      const src = join(testDir, 'source.txt');
      const dest = join(testDir, 'dest.txt');

      await fs.writeFile(src, 'content');
      const srcStats = await fs.stat(src);

      await copyFile(src, dest);

      const destStats = await fs.stat(dest);
      const destContent = await fs.readFile(dest, 'utf8');

      expect(destContent).toBe('content');
      expect(destStats.mtime.getTime()).toBe(srcStats.mtime.getTime());
    });

    it('should create destination directory if needed', async () => {
      const src = join(testDir, 'source.txt');
      const dest = join(testDir, 'subdir', 'dest.txt');

      await fs.writeFile(src, 'content');

      await copyFile(src, dest);

      const destContent = await fs.readFile(dest, 'utf8');
      expect(destContent).toBe('content');
    });
  });

  describe('writeFileAtomic', () => {
    it('should write file atomically', async () => {
      const filePath = join(testDir, 'atomic.txt');

      await writeFileAtomic(filePath, 'atomic content');

      const content = await fs.readFile(filePath, 'utf8');
      expect(content).toBe('atomic content');
    });

    it('should create directory if not exists', async () => {
      const filePath = join(testDir, 'new', 'atomic.txt');

      await writeFileAtomic(filePath, 'content');

      const content = await fs.readFile(filePath, 'utf8');
      expect(content).toBe('content');
    });

    it('should handle concurrent writes', async () => {
      const filePath = join(testDir, 'concurrent.txt');

      // Write multiple times concurrently
      await Promise.all([
        writeFileAtomic(filePath, 'content1'),
        writeFileAtomic(filePath, 'content2'),
        writeFileAtomic(filePath, 'content3')
      ]);

      // File should exist and have one of the contents
      const content = await fs.readFile(filePath, 'utf8');
      expect(['content1', 'content2', 'content3']).toContain(content);
    });
  });

  describe('JSON utilities', () => {
    it('should read JSON file', async () => {
      const jsonPath = join(testDir, 'data.json');
      const data = { key: 'value', number: 42 };
      await fs.writeFile(jsonPath, JSON.stringify(data));

      const result = await readJson(jsonPath);

      expect(result).toEqual(data);
    });

    it('should write JSON file with formatting', async () => {
      const jsonPath = join(testDir, 'output.json');
      const data = { key: 'value', nested: { a: 1 } };

      await writeJson(jsonPath, data);

      const content = await fs.readFile(jsonPath, 'utf8');
      expect(content).toBe(JSON.stringify(data, null, 2));
    });

    it('should write JSON atomically', async () => {
      const jsonPath = join(testDir, 'nested', 'output.json');
      const data = { test: true };

      await writeJson(jsonPath, data);

      const result = await readJson(jsonPath);
      expect(result).toEqual(data);
    });

    it('should handle custom indentation', async () => {
      const jsonPath = join(testDir, 'indent.json');
      const data = { a: 1 };

      await writeJson(jsonPath, data, 4);

      const content = await fs.readFile(jsonPath, 'utf8');
      expect(content).toBe(JSON.stringify(data, null, 4));
    });
  });
});