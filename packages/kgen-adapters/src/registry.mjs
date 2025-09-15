/**
 * PacoteRegistryAdapter - Package Registry Adapter
 * 
 * Implements RegistryPort interface using pacote for npm package operations.
 * Provides deterministic package publishing and fetching capabilities.
 */

import pacote from 'pacote'
const { manifest, packument, extract, tarball } = pacote
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promises as fs } from 'node:fs'

export class PacoteRegistryAdapter {
  constructor(options = {}) {
    this.options = {
      registry: options.registry || 'https://registry.npmjs.org/',
      cache: options.cache || join(tmpdir(), 'kgen-registry-cache'),
      timeout: options.timeout || 30000,
      enablePublishing: options.enablePublishing || false, // Publishing disabled by default
      userAgent: options.userAgent || 'KGEN-Registry/1.0',
      ...options
    }
  }

  /**
   * Publish package manifest and blob to registry
   * @param {object} manifest - Package manifest object
   * @param {Uint8Array} blob - Package content blob
   * @returns {Promise<string>} Package URI (kpack://...)
   */
  async publish(manifest, blob) {
    if (!this.options.enablePublishing) {
      throw new Error('Publishing is disabled in this registry adapter')
    }
    
    if (!manifest || typeof manifest !== 'object') {
      throw new Error('Invalid package manifest provided')
    }
    
    if (!blob || !(blob instanceof Uint8Array)) {
      throw new Error('Invalid package blob provided')
    }

    try {
      // Validate manifest structure
      this._validateManifest(manifest)
      
      // Create content hash for deterministic URI
      const contentHash = this._computeHash(blob)
      
      // Generate package URI
      const packageUri = `kpack://${manifest.name}@${manifest.version}#${contentHash}`
      
      // For now, simulate publishing by storing locally
      // TODO: Implement actual npm registry publishing when needed
      await this._storePackageLocally(manifest, blob, contentHash)
      
      return packageUri
    } catch (error) {
      throw new Error(`Failed to publish package: ${error.message}`)
    }
  }

  /**
   * Fetch package content by URI
   * @param {string} uri - Package URI to fetch
   * @returns {Promise<Uint8Array>} Package content blob
   */
  async fetch(uri) {
    if (!uri || typeof uri !== 'string') {
      throw new Error('Invalid package URI provided')
    }

    try {
      // Parse URI to extract package info
      const packageInfo = this._parsePackageUri(uri)
      
      if (packageInfo.scheme === 'kpack') {
        // Handle kpack:// URIs (local storage)
        return await this._fetchLocalPackage(packageInfo)
      } else if (packageInfo.scheme === 'npm') {
        // Handle npm:// URIs (npm registry)
        return await this._fetchNpmPackage(packageInfo)
      } else {
        throw new Error(`Unsupported URI scheme: ${packageInfo.scheme}`)
      }
    } catch (error) {
      throw new Error(`Failed to fetch package: ${error.message}`)
    }
  }

  /**
   * Get package manifest from registry
   * @param {string} packageSpec - Package specification (name@version)
   * @returns {Promise<object>} Package manifest
   */
  async getManifest(packageSpec) {
    if (!packageSpec || typeof packageSpec !== 'string') {
      throw new Error('Invalid package specification provided')
    }

    try {
      const manifestData = await manifest(packageSpec, {
        registry: this.options.registry,
        cache: this.options.cache,
        timeout: this.options.timeout
      })
      
      return manifestData
    } catch (error) {
      throw new Error(`Failed to get package manifest: ${error.message}`)
    }
  }

  /**
   * Get package metadata (packument)
   * @param {string} packageName - Package name
   * @returns {Promise<object>} Package metadata
   */
  async getPackument(packageName) {
    if (!packageName || typeof packageName !== 'string') {
      throw new Error('Invalid package name provided')
    }

    try {
      const packumentData = await packument(packageName, {
        registry: this.options.registry,
        cache: this.options.cache,
        timeout: this.options.timeout
      })
      
      return packumentData
    } catch (error) {
      throw new Error(`Failed to get package metadata: ${error.message}`)
    }
  }

  /**
   * Extract package to directory
   * @param {string} packageSpec - Package specification
   * @param {string} destination - Destination directory
   * @returns {Promise<object>} Extraction result
   */
  async extractPackage(packageSpec, destination) {
    if (!packageSpec || typeof packageSpec !== 'string') {
      throw new Error('Invalid package specification provided')
    }
    
    if (!destination || typeof destination !== 'string') {
      throw new Error('Invalid destination directory provided')
    }

    try {
      await fs.mkdir(destination, { recursive: true })
      
      const result = await extract(packageSpec, destination, {
        registry: this.options.registry,
        cache: this.options.cache,
        timeout: this.options.timeout
      })
      
      return {
        destination,
        packageSpec,
        extracted: true,
        ...result
      }
    } catch (error) {
      throw new Error(`Failed to extract package: ${error.message}`)
    }
  }

  /**
   * Validate package manifest structure
   * @private
   */
  _validateManifest(manifest) {
    const required = ['name', 'version']
    
    for (const field of required) {
      if (!manifest[field]) {
        throw new Error(`Missing required manifest field: ${field}`)
      }
    }
    
    // Validate name format
    if (!/^[a-z0-9]([a-z0-9._-]*[a-z0-9])?$/.test(manifest.name)) {
      throw new Error('Invalid package name format')
    }
    
    // Validate version format (semver-like)
    if (!/^\d+\.\d+\.\d+/.test(manifest.version)) {
      throw new Error('Invalid package version format')
    }
  }

  /**
   * Parse package URI
   * @private
   */
  _parsePackageUri(uri) {
    try {
      const url = new URL(uri)
      const scheme = url.protocol.slice(0, -1) // Remove trailing ':'
      
      if (scheme === 'kpack') {
        // kpack://name@version#hash
        const [nameVersion, hash] = url.pathname.split('#')
        const [name, version] = nameVersion.split('@')
        
        return {
          scheme,
          name: name.replace('//', ''), // Remove leading //
          version,
          hash
        }
      } else if (scheme === 'npm') {
        // npm://name@version
        const nameVersion = url.pathname.replace('//', '')
        const [name, version] = nameVersion.split('@')
        
        return {
          scheme,
          name,
          version: version || 'latest'
        }
      }
      
      throw new Error(`Unsupported URI scheme: ${scheme}`)
    } catch (error) {
      throw new Error(`Invalid package URI format: ${error.message}`)
    }
  }

  /**
   * Store package locally for testing
   * @private
   */
  async _storePackageLocally(manifest, blob, contentHash) {
    const storageDir = join(this.options.cache, 'kpack-storage')
    const packageDir = join(storageDir, manifest.name, manifest.version)
    const blobFile = join(packageDir, `${contentHash}.blob`)
    const manifestFile = join(packageDir, 'manifest.json')
    
    await fs.mkdir(packageDir, { recursive: true })
    
    await Promise.all([
      fs.writeFile(blobFile, blob),
      fs.writeFile(manifestFile, JSON.stringify(manifest, null, 2))
    ])
    
    return { blobFile, manifestFile }
  }

  /**
   * Fetch package from local storage
   * @private
   */
  async _fetchLocalPackage(packageInfo) {
    const storageDir = join(this.options.cache, 'kpack-storage')
    const packageDir = join(storageDir, packageInfo.name, packageInfo.version)
    const blobFile = join(packageDir, `${packageInfo.hash}.blob`)
    
    try {
      const blob = await fs.readFile(blobFile)
      return new Uint8Array(blob)
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error(`Package not found: ${packageInfo.name}@${packageInfo.version}`)
      }
      throw error
    }
  }

  /**
   * Fetch package from npm registry
   * @private
   */
  async _fetchNpmPackage(packageInfo) {
    try {
      const spec = `${packageInfo.name}@${packageInfo.version}`
      
      const tarballData = await tarball(spec, {
        registry: this.options.registry,
        cache: this.options.cache,
        timeout: this.options.timeout
      })
      
      return new Uint8Array(tarballData)
    } catch (error) {
      throw new Error(`Failed to fetch npm package: ${error.message}`)
    }
  }

  /**
   * Compute SHA-256 hash of content
   * @private
   */
  _computeHash(content) {
    return createHash('sha256').update(content).digest('hex')
  }

  /**
   * Get registry configuration
   * @returns {object} Current configuration
   */
  getConfig() {
    return {
      registry: this.options.registry,
      cache: this.options.cache,
      timeout: this.options.timeout,
      enablePublishing: this.options.enablePublishing,
      userAgent: this.options.userAgent
    }
  }

  /**
   * Clear registry cache
   * @returns {Promise<void>}
   */
  async clearCache() {
    try {
      await fs.rm(this.options.cache, { recursive: true, force: true })
      await fs.mkdir(this.options.cache, { recursive: true })
    } catch (error) {
      throw new Error(`Failed to clear cache: ${error.message}`)
    }
  }
}

export default PacoteRegistryAdapter