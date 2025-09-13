/**
 * Mock File System
 * 
 * Provides a complete mock file system for testing
 */

import { vi } from 'vitest';

export class MockFileSystem {
  constructor() {
    this.files = new Map();
    this.directories = new Set();
    this.mocks = {};
  }

  async initialize() {
    // Mock fs/promises methods
    this.mocks.readFile = vi.fn(async (path, encoding = 'utf-8') => {
      if (!this.files.has(path)) {
        throw new Error(`ENOENT: no such file or directory, open '${path}'`);
      }
      return this.files.get(path);
    });

    this.mocks.writeFile = vi.fn(async (path, content, encoding = 'utf-8') => {
      this.files.set(path, content);
      // Ensure parent directory exists
      const dir = path.split('/').slice(0, -1).join('/');
      if (dir) {
        this.directories.add(dir);
      }
    });

    this.mocks.mkdir = vi.fn(async (path, options = {}) => {
      this.directories.add(path);
      if (options.recursive) {
        const parts = path.split('/');
        for (let i = 1; i <= parts.length; i++) {
          const dir = parts.slice(0, i).join('/');
          this.directories.add(dir);
        }
      }
    });

    this.mocks.access = vi.fn(async (path) => {
      if (!this.files.has(path) && !this.directories.has(path)) {
        throw new Error(`ENOENT: no such file or directory, access '${path}'`);
      }
    });

    this.mocks.stat = vi.fn(async (path) => {
      if (!this.files.has(path) && !this.directories.has(path)) {
        throw new Error(`ENOENT: no such file or directory, stat '${path}'`);
      }
      
      const isFile = this.files.has(path);
      const content = this.files.get(path) || '';
      
      return {
        size: content.length,
        mtime: new Date(),
        isFile: () => isFile,
        isDirectory: () => !isFile
      };
    });

    this.mocks.unlink = vi.fn(async (path) => {
      if (!this.files.has(path)) {
        throw new Error(`ENOENT: no such file or directory, unlink '${path}'`);
      }
      this.files.delete(path);
    });

    this.mocks.rm = vi.fn(async (path, options = {}) => {
      if (options.recursive) {
        // Remove all files and directories that start with path
        for (const file of this.files.keys()) {
          if (file.startsWith(path)) {
            this.files.delete(file);
          }
        }
        for (const dir of this.directories) {
          if (dir.startsWith(path)) {
            this.directories.delete(dir);
          }
        }
      } else {
        this.files.delete(path);
        this.directories.delete(path);
      }
    });

    this.mocks.readdir = vi.fn(async (path, options = {}) => {
      if (!this.directories.has(path)) {
        throw new Error(`ENOENT: no such file or directory, scandir '${path}'`);
      }
      
      const entries = [];
      const pathPrefix = path === '.' ? '' : path + '/';
      
      // Find direct children
      for (const file of this.files.keys()) {
        if (file.startsWith(pathPrefix)) {
          const relativePath = file.substring(pathPrefix.length);
          if (relativePath && !relativePath.includes('/')) {
            entries.push({
              name: relativePath,
              isFile: () => true,
              isDirectory: () => false
            });
          }
        }
      }
      
      for (const dir of this.directories) {
        if (dir.startsWith(pathPrefix) && dir !== path) {
          const relativePath = dir.substring(pathPrefix.length);
          if (relativePath && !relativePath.includes('/')) {
            entries.push({
              name: relativePath,
              isFile: () => false,
              isDirectory: () => true
            });
          }
        }
      }
      
      return options.withFileTypes ? entries : entries.map(e => e.name);
    });

    this.mocks.copyFile = vi.fn(async (src, dest) => {
      if (!this.files.has(src)) {
        throw new Error(`ENOENT: no such file or directory, copyfile '${src}'`);
      }
      this.files.set(dest, this.files.get(src));
    });
  }

  // Helper methods for testing
  addFile(path, content) {
    this.files.set(path, content);
    const dir = path.split('/').slice(0, -1).join('/');
    if (dir) {
      this.directories.add(dir);
    }
  }

  addDirectory(path) {
    this.directories.add(path);
  }

  hasFile(path) {
    return this.files.has(path);
  }

  hasDirectory(path) {
    return this.directories.has(path);
  }

  getFile(path) {
    return this.files.get(path);
  }

  listFiles() {
    return Array.from(this.files.keys());
  }

  listDirectories() {
    return Array.from(this.directories);
  }

  async reset() {
    this.files.clear();
    this.directories.clear();
    
    // Add default directories
    this.directories.add('.');
    this.directories.add('src');
    this.directories.add('tests');
    this.directories.add('docs');
  }

  async cleanup() {
    this.files.clear();
    this.directories.clear();
    Object.values(this.mocks).forEach(mock => {
      if (mock.mockRestore) {
        mock.mockRestore();
      }
    });
  }
}