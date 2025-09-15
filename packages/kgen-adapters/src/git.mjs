/**
 * IsomorphicGitAdapter - Git Operations Adapter
 * 
 * Implements GitPort interface using isomorphic-git library.
 * Provides cross-platform Git operations without native dependencies.
 */

import git from 'isomorphic-git'
import fs from 'node:fs'
import { join } from 'node:path'

export class IsomorphicGitAdapter {
  constructor(options = {}) {
    this.options = {
      dir: options.dir || process.cwd(),
      author: {
        name: options.author?.name || 'KGEN System',
        email: options.author?.email || 'kgen@localhost'
      },
      defaultBranch: options.defaultBranch || 'main',
      notesRef: options.notesRef || 'refs/notes/kgen',
      enableSigning: options.enableSigning || false,
      ...options
    }
    
    this.fs = fs
    this.initialized = false
  }

  /**
   * Initialize Git repository if needed
   */
  async init() {
    try {
      // Check if .git directory exists
      const gitDir = join(this.options.dir, '.git')
      
      try {
        await fs.promises.access(gitDir)
        this.initialized = true
        return { status: 'existing', dir: this.options.dir }
      } catch {
        // Repository doesn't exist, create it
        await git.init({
          fs: this.fs,
          dir: this.options.dir,
          defaultBranch: this.options.defaultBranch
        })
        
        this.initialized = true
        return { status: 'created', dir: this.options.dir }
      }
    } catch (error) {
      throw new Error(`Failed to initialize Git repository: ${error.message}`)
    }
  }

  /**
   * Get current HEAD commit hash
   * @returns {string} Current HEAD commit hash
   */
  async head() {
    if (!this.initialized) {
      await this.init()
    }

    try {
      const head = await git.resolveRef({
        fs: this.fs,
        dir: this.options.dir,
        ref: 'HEAD'
      })
      
      return head
    } catch (error) {
      // If no commits exist yet, return empty string or initial commit
      if (error.code === 'ResolveRefError' || error.code === 'NotFoundError') {
        return ''
      }
      throw new Error(`Failed to get HEAD: ${error.message}`)
    }
  }

  /**
   * Anchor note to current HEAD commit
   * @param {string} noteBase64 - Base64 encoded note content
   * @returns {Promise<{commit: string, noteBase64: string}>}
   */
  async anchor(noteBase64) {
    if (!noteBase64 || typeof noteBase64 !== 'string') {
      throw new Error('Invalid note content provided')
    }
    
    if (!this.initialized) {
      await this.init()
    }

    try {
      // Get current HEAD
      let headCommit
      try {
        headCommit = await this.head()
      } catch {
        // No commits yet, create initial commit
        headCommit = await this._createInitialCommit()
      }
      
      if (!headCommit) {
        headCommit = await this._createInitialCommit()
      }
      
      // Decode note content
      const noteContent = Buffer.from(noteBase64, 'base64').toString('utf8')
      
      // Add note to the commit
      await this._addNote(headCommit, noteContent)
      
      return {
        commit: headCommit,
        noteBase64: noteBase64
      }
    } catch (error) {
      throw new Error(`Failed to anchor note: ${error.message}`)
    }
  }

  /**
   * Create initial commit if repository is empty
   * @private
   */
  async _createInitialCommit() {
    try {
      // Create initial file
      const initFile = join(this.options.dir, '.kgen-init')
      const initContent = `KGEN repository initialized at ${new Date().toISOString()}`
      
      await fs.promises.writeFile(initFile, initContent)
      
      // Stage the file
      await git.add({
        fs: this.fs,
        dir: this.options.dir,
        filepath: '.kgen-init'
      })
      
      // Create commit
      const commit = await git.commit({
        fs: this.fs,
        dir: this.options.dir,
        message: 'Initial KGEN repository commit',
        author: this.options.author
      })
      
      return commit
    } catch (error) {
      throw new Error(`Failed to create initial commit: ${error.message}`)
    }
  }

  /**
   * Add note to a specific commit
   * @private
   */
  async _addNote(commitHash, noteContent) {
    try {
      // For now, store notes as files in a notes directory
      // TODO: Use proper Git notes implementation when available in isomorphic-git
      const notesDir = join(this.options.dir, '.git', 'notes')
      const noteFile = join(notesDir, `${commitHash}.note`)
      
      await fs.promises.mkdir(notesDir, { recursive: true })
      await fs.promises.writeFile(noteFile, noteContent)
      
      return noteFile
    } catch (error) {
      throw new Error(`Failed to add note: ${error.message}`)
    }
  }

  /**
   * Get note for a specific commit
   * @param {string} commitHash - Commit hash
   * @returns {Promise<string|null>} Note content or null if not found
   */
  async getNote(commitHash) {
    if (!commitHash) {
      throw new Error('Commit hash is required')
    }
    
    try {
      const notesDir = join(this.options.dir, '.git', 'notes')
      const noteFile = join(notesDir, `${commitHash}.note`)
      
      try {
        const content = await fs.promises.readFile(noteFile, 'utf8')
        return content
      } catch (error) {
        if (error.code === 'ENOENT') {
          return null
        }
        throw error
      }
    } catch (error) {
      throw new Error(`Failed to get note: ${error.message}`)
    }
  }

  /**
   * Create a commit with message and files
   * @param {string} message - Commit message
   * @param {object[]} files - Array of {path, content} objects
   * @returns {Promise<string>} Commit hash
   */
  async commit(message, files = []) {
    if (!message) {
      throw new Error('Commit message is required')
    }
    
    if (!this.initialized) {
      await this.init()
    }

    try {
      // Write and stage files
      for (const file of files) {
        const filePath = join(this.options.dir, file.path)
        const fileDir = join(filePath, '..')
        
        await fs.promises.mkdir(fileDir, { recursive: true })
        await fs.promises.writeFile(filePath, file.content)
        
        await git.add({
          fs: this.fs,
          dir: this.options.dir,
          filepath: file.path
        })
      }
      
      // Create commit
      const commit = await git.commit({
        fs: this.fs,
        dir: this.options.dir,
        message,
        author: this.options.author
      })
      
      return commit
    } catch (error) {
      throw new Error(`Failed to create commit: ${error.message}`)
    }
  }

  /**
   * Get commit history
   * @param {object} options - Query options
   * @returns {Promise<object[]>} Array of commit objects
   */
  async log(options = {}) {
    if (!this.initialized) {
      await this.init()
    }

    try {
      const commits = await git.log({
        fs: this.fs,
        dir: this.options.dir,
        depth: options.depth || 10,
        ref: options.ref || 'HEAD'
      })
      
      return commits.map(commit => ({
        hash: commit.oid,
        message: commit.commit.message,
        author: commit.commit.author,
        timestamp: commit.commit.author.timestamp * 1000, // Convert to milliseconds
        tree: commit.commit.tree
      }))
    } catch (error) {
      if (error.code === 'ResolveRefError') {
        return [] // No commits yet
      }
      throw new Error(`Failed to get commit log: ${error.message}`)
    }
  }

  /**
   * Get current repository status
   * @returns {Promise<object>} Repository status
   */
  async status() {
    if (!this.initialized) {
      await this.init()
    }

    try {
      const status = await git.statusMatrix({
        fs: this.fs,
        dir: this.options.dir
      })
      
      const files = {
        staged: [],
        modified: [],
        untracked: []
      }
      
      for (const [filepath, headStatus, workdirStatus, stageStatus] of status) {
        if (stageStatus === 1) {
          files.staged.push(filepath)
        } else if (workdirStatus === 2) {
          files.modified.push(filepath)
        } else if (headStatus === 0 && workdirStatus === 2) {
          files.untracked.push(filepath)
        }
      }
      
      return {
        files,
        head: await this.head(),
        clean: files.staged.length === 0 && files.modified.length === 0 && files.untracked.length === 0
      }
    } catch (error) {
      throw new Error(`Failed to get repository status: ${error.message}`)
    }
  }

  /**
   * Get repository configuration
   * @returns {object} Current configuration
   */
  getConfig() {
    return {
      dir: this.options.dir,
      author: this.options.author,
      defaultBranch: this.options.defaultBranch,
      notesRef: this.options.notesRef,
      initialized: this.initialized
    }
  }

  /**
   * Check if repository exists and is initialized
   * @returns {boolean} True if repository is ready
   */
  isReady() {
    return this.initialized
  }
}

export default IsomorphicGitAdapter