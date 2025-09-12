/**
 * Cache show command - Show specific cache entry details
 * Usage: kgen cache show <cache-key>
 */

import { defineCommand } from 'citty';
import { existsSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import crypto from 'crypto';

import { success, error, output } from '../../utils/output.js';
import { loadKgenConfig, hashContent } from '../../utils/config.js';

export default defineCommand({
  meta: {
    name: 'show',
    description: 'Show specific cache entry details'
  },
  args: {
    key: {
      type: 'positional',
      description: 'Cache key or hash to show',
      required: true
    },
    content: {
      type: 'boolean',
      description: 'Include content preview',
      default: false,
      alias: 'c'
    },
    verify: {
      type: 'boolean',
      description: 'Verify content integrity',
      default: false,
      alias: 'v'
    }
  },
  async run({ args }) {
    try {
      const startTime = performance.now();
      
      // Load configuration to get cache directory
      const config = await loadKgenConfig(args.config);
      const cacheDir = config.directories.cache;
      
      if (!existsSync(cacheDir)) {
        throw new Error(`Cache directory not found: ${cacheDir}`);
      }
      
      // Find cache entry
      const entryPath = findCacheEntry(cacheDir, args.key);
      
      if (!entryPath) {
        throw new Error(`Cache entry not found: ${args.key}`);
      }
      
      // Read entry details
      const stats = statSync(entryPath);
      const content = readFileSync(entryPath, 'utf8');
      
      // Verify integrity if requested
      let verification = null;
      if (args.verify) {
        const actualHash = hashContent(content);
        const expectedHash = args.key;
        verification = {
          verified: actualHash === expectedHash || actualHash.startsWith(expectedHash) || expectedHash.startsWith(actualHash),
          expectedHash: expectedHash,
          actualHash: actualHash
        };
      }
      
      const processingTime = Math.round(performance.now() - startTime);
      
      const result = success('cache:show', {
        key: args.key,
        entry: {
          path: entryPath,
          size: formatBytes(stats.size),
          created: stats.birthtime.toISOString(),
          modified: stats.mtime.toISOString(),
          accessed: stats.atime.toISOString()
        },
        content: args.content ? {
          preview: content.substring(0, 500) + (content.length > 500 ? '...' : ''),
          lines: content.split('\n').length,
          encoding: detectEncoding(content)
        } : null,
        verification,
        metrics: {
          processingTime
        }
      });
      
      output(result, 'json');
      
      process.exitCode = verification && !verification.verified ? 1 : 0;
      return result;
      
    } catch (err) {
      const result = error('cache:show', 'SHOW_FAILED', err.message, {
        key: args.key
      });
      
      output(result, 'json');
      process.exitCode = 1;
      return result;
    }
  }
});

/**
 * Find cache entry by key/hash
 */
function findCacheEntry(cacheDir, key) {
  // Try direct path first
  const directPath = join(cacheDir, key);
  if (existsSync(directPath)) {
    return directPath;
  }
  
  // Try with common extensions
  const extensions = ['.json', '.txt', '.cache', '.dat'];
  for (const ext of extensions) {
    const pathWithExt = join(cacheDir, key + ext);
    if (existsSync(pathWithExt)) {
      return pathWithExt;
    }
  }
  
  // Try to find by partial hash match
  try {
    const files = require('fs').readdirSync(cacheDir);
    for (const file of files) {
      if (file.startsWith(key) || file.includes(key)) {
        const fullPath = join(cacheDir, file);
        if (statSync(fullPath).isFile()) {
          return fullPath;
        }
      }
    }
  } catch (searchError) {
    // Ignore search errors
  }
  
  return null;
}

/**
 * Detect content encoding
 */
function detectEncoding(content) {
  // Simple encoding detection
  try {
    JSON.parse(content);
    return 'JSON';
  } catch {
    // Not JSON
  }
  
  if (content.includes('<?xml')) {
    return 'XML';
  }
  
  if (content.includes('@prefix') || content.includes('<http')) {
    return 'RDF/Turtle';
  }
  
  return 'Text/Plain';
}

/**
 * Format bytes in human-readable format
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}