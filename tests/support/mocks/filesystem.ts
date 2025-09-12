/**
 * Mock File System
 * 
 * Provides a mock implementation of file system operations for testing
 * without touching the real file system.
 */

import { vi } from 'vitest'

export interface MockFile {
  path: string
  content: string | Buffer
  permissions: number
  created: Date
  modified: Date
  size: number
}

export interface MockDirectory {
  path: string
  files: Map<string, MockFile>
  directories: Map<string, MockDirectory>
  created: Date
  modified: Date
  permissions: number
}

export class MockFileSystem {
  private root: MockDirectory
  private currentWorkingDir: string = '/'
  private mocks: any[] = []

  constructor() {
    this.root = {
      path: '/',
      files: new Map(),
      directories: new Map(),
      created: new Date(),
      modified: new Date(),
      permissions: 0o755,
    }
  }

  async initialize(): Promise<void> {
    // Mock Node.js fs promises
    this.mocks = [
      vi.mock('fs', () => ({
        promises: {
          readFile: vi.fn(this.readFile.bind(this)),
          writeFile: vi.fn(this.writeFile.bind(this)),
          mkdir: vi.fn(this.mkdir.bind(this)),
          readdir: vi.fn(this.readdir.bind(this)),
          stat: vi.fn(this.stat.bind(this)),
          access: vi.fn(this.access.bind(this)),
          unlink: vi.fn(this.unlink.bind(this)),
          rm: vi.fn(this.rm.bind(this)),
          copyFile: vi.fn(this.copyFile.bind(this)),
        },
      })),
    ]
  }

  async reset(): Promise<void> {
    this.root = {
      path: '/',
      files: new Map(),
      directories: new Map(),
      created: new Date(),
      modified: new Date(),
      permissions: 0o755,
    }
    this.currentWorkingDir = '/'
  }

  async cleanup(): Promise<void> {
    this.mocks.forEach(mock => mock.mockRestore?.())
    this.mocks = []
  }

  /**
   * Create a mock file
   */
  createFile(path: string, content: string | Buffer = '', permissions: number = 0o644): MockFile {
    const normalizedPath = this.normalizePath(path)
    const directory = this.getOrCreateDirectory(this.getDirectoryPath(normalizedPath))
    
    const file: MockFile = {
      path: normalizedPath,
      content,
      permissions,
      created: new Date(),
      modified: new Date(),
      size: Buffer.isBuffer(content) ? content.length : content.length,
    }

    directory.files.set(this.getFileName(normalizedPath), file)
    return file
  }

  /**
   * Create a mock directory
   */
  createDirectory(path: string, permissions: number = 0o755): MockDirectory {
    return this.getOrCreateDirectory(this.normalizePath(path), permissions)
  }

  /**
   * Mock fs.promises.readFile
   */
  private async readFile(path: string, options?: any): Promise<string | Buffer> {
    const normalizedPath = this.normalizePath(path)
    const file = this.getFile(normalizedPath)
    
    if (!file) {
      const error = new Error(`ENOENT: no such file or directory, open '${path}'`) as any
      error.code = 'ENOENT'
      error.errno = -2
      error.syscall = 'open'
      error.path = path
      throw error
    }

    if (options === 'utf8' || options?.encoding === 'utf8') {
      return file.content.toString()
    }
    
    return Buffer.isBuffer(file.content) ? file.content : Buffer.from(file.content)
  }

  /**
   * Mock fs.promises.writeFile
   */
  private async writeFile(path: string, data: string | Buffer, options?: any): Promise<void> {
    const normalizedPath = this.normalizePath(path)
    const directoryPath = this.getDirectoryPath(normalizedPath)
    
    // Ensure directory exists
    this.getOrCreateDirectory(directoryPath)
    
    this.createFile(normalizedPath, data)
  }

  /**
   * Mock fs.promises.mkdir
   */
  private async mkdir(path: string, options?: any): Promise<string | undefined> {
    const normalizedPath = this.normalizePath(path)
    
    if (options?.recursive) {
      this.getOrCreateDirectory(normalizedPath)
      return normalizedPath
    }
    
    const parentPath = this.getDirectoryPath(normalizedPath)
    const parent = this.getDirectory(parentPath)
    
    if (!parent) {
      const error = new Error(`ENOENT: no such file or directory, mkdir '${path}'`) as any
      error.code = 'ENOENT'
      throw error
    }
    
    this.createDirectory(normalizedPath)
    return normalizedPath
  }

  /**
   * Mock fs.promises.readdir
   */
  private async readdir(path: string, options?: any): Promise<string[] | any[]> {
    const normalizedPath = this.normalizePath(path)
    const directory = this.getDirectory(normalizedPath)
    
    if (!directory) {
      const error = new Error(`ENOENT: no such file or directory, scandir '${path}'`) as any
      error.code = 'ENOENT'
      throw error
    }

    const entries = [
      ...Array.from(directory.files.keys()),
      ...Array.from(directory.directories.keys()),
    ]

    if (options?.withFileTypes) {
      return entries.map(name => ({
        name,
        isFile: () => directory.files.has(name),
        isDirectory: () => directory.directories.has(name),
        isSymbolicLink: () => false,
        isBlockDevice: () => false,
        isCharacterDevice: () => false,
        isFIFO: () => false,
        isSocket: () => false,
      }))
    }

    return entries
  }

  /**
   * Mock fs.promises.stat
   */
  private async stat(path: string): Promise<any> {
    const normalizedPath = this.normalizePath(path)
    const file = this.getFile(normalizedPath)
    const directory = this.getDirectory(normalizedPath)
    
    if (!file && !directory) {
      const error = new Error(`ENOENT: no such file or directory, stat '${path}'`) as any
      error.code = 'ENOENT'
      throw error
    }

    if (file) {
      return {
        isFile: () => true,
        isDirectory: () => false,
        isSymbolicLink: () => false,
        size: file.size,
        mtime: file.modified,
        ctime: file.created,
        atime: file.modified,
        mode: file.permissions,
      }
    }

    return {
      isFile: () => false,
      isDirectory: () => true,
      isSymbolicLink: () => false,
      size: 0,
      mtime: directory!.modified,
      ctime: directory!.created,
      atime: directory!.modified,
      mode: directory!.permissions,
    }
  }

  /**
   * Mock fs.promises.access
   */
  private async access(path: string, mode?: number): Promise<void> {
    const normalizedPath = this.normalizePath(path)
    const file = this.getFile(normalizedPath)
    const directory = this.getDirectory(normalizedPath)
    
    if (!file && !directory) {
      const error = new Error(`ENOENT: no such file or directory, access '${path}'`) as any
      error.code = 'ENOENT'
      throw error
    }
  }

  /**
   * Mock fs.promises.unlink
   */
  private async unlink(path: string): Promise<void> {
    const normalizedPath = this.normalizePath(path)
    const directoryPath = this.getDirectoryPath(normalizedPath)
    const fileName = this.getFileName(normalizedPath)
    const directory = this.getDirectory(directoryPath)
    
    if (!directory || !directory.files.has(fileName)) {
      const error = new Error(`ENOENT: no such file or directory, unlink '${path}'`) as any
      error.code = 'ENOENT'
      throw error
    }
    
    directory.files.delete(fileName)
  }

  /**
   * Mock fs.promises.rm
   */
  private async rm(path: string, options?: any): Promise<void> {
    const normalizedPath = this.normalizePath(path)
    
    if (options?.recursive) {
      this.removeRecursively(normalizedPath)
    } else {
      await this.unlink(normalizedPath)
    }
  }

  /**
   * Mock fs.promises.copyFile
   */
  private async copyFile(src: string, dest: string): Promise<void> {
    const content = await this.readFile(src)
    await this.writeFile(dest, content)
  }

  // Helper methods

  private normalizePath(path: string): string {
    if (path.startsWith('./')) {
      return this.joinPaths(this.currentWorkingDir, path.slice(2))
    }
    if (!path.startsWith('/')) {
      return this.joinPaths(this.currentWorkingDir, path)
    }
    return path.replace(/\/+/g, '/').replace(/\/$/, '') || '/'
  }

  private joinPaths(...parts: string[]): string {
    return parts.join('/').replace(/\/+/g, '/').replace(/\/$/, '') || '/'
  }

  private getDirectoryPath(path: string): string {
    const lastSlash = path.lastIndexOf('/')
    return lastSlash <= 0 ? '/' : path.slice(0, lastSlash)
  }

  private getFileName(path: string): string {
    const lastSlash = path.lastIndexOf('/')
    return path.slice(lastSlash + 1)
  }

  private getDirectory(path: string): MockDirectory | null {
    if (path === '/') return this.root
    
    const parts = path.split('/').filter(Boolean)
    let current = this.root
    
    for (const part of parts) {
      const next = current.directories.get(part)
      if (!next) return null
      current = next
    }
    
    return current
  }

  private getFile(path: string): MockFile | null {
    const directoryPath = this.getDirectoryPath(path)
    const fileName = this.getFileName(path)
    const directory = this.getDirectory(directoryPath)
    
    return directory?.files.get(fileName) || null
  }

  private getOrCreateDirectory(path: string, permissions: number = 0o755): MockDirectory {
    if (path === '/') return this.root
    
    const parts = path.split('/').filter(Boolean)
    let current = this.root
    
    for (const part of parts) {
      let next = current.directories.get(part)
      if (!next) {
        next = {
          path: this.joinPaths(current.path, part),
          files: new Map(),
          directories: new Map(),
          created: new Date(),
          modified: new Date(),
          permissions,
        }
        current.directories.set(part, next)
      }
      current = next
    }
    
    return current
  }

  private removeRecursively(path: string): void {
    const directory = this.getDirectory(path)
    if (directory) {
      directory.files.clear()
      directory.directories.clear()
    }
    
    // Remove from parent
    const parentPath = this.getDirectoryPath(path)
    const dirName = this.getFileName(path)
    const parent = this.getDirectory(parentPath)
    if (parent) {
      parent.directories.delete(dirName)
    }
  }
}