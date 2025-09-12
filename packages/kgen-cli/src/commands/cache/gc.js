/**
 * Cache garbage collection command
 * Usage: kgen cache gc [options]
 */

import { defineCommand } from 'citty';
import { existsSync, readdirSync, statSync, unlinkSync } from 'fs';
import { join } from 'path';

import { success, error, output } from '../../utils/output.js';
import { loadKgenConfig } from '../../utils/config.js';

export default defineCommand({
  meta: {
    name: 'gc',
    description: 'Garbage collect unused cache entries'
  },
  args: {
    maxAge: {
      type: 'string',
      description: 'Maximum age of cache entries (e.g., 30d, 7d, 2h)',
      default: '30d'
    },
    dryRun: {
      type: 'boolean',
      description: 'Show what would be deleted without actually deleting',
      default: false,
      alias: 'dry'
    },
    force: {
      type: 'boolean',
      description: 'Force cleanup without confirmation',
      default: false,
      alias: 'f'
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
      
      // Parse max age
      const maxAgeMs = parseMaxAge(args.maxAge);
      const cutoffTime = Date.now() - maxAgeMs;
      
      // Find cache entries to clean
      const entries = findCacheEntries(cacheDir);
      const expiredEntries = entries.filter(entry => entry.mtime < cutoffTime);
      const activeEntries = entries.filter(entry => entry.mtime >= cutoffTime);
      
      // Calculate cleanup stats
      const totalSize = entries.reduce((sum, entry) => sum + entry.size, 0);
      const expiredSize = expiredEntries.reduce((sum, entry) => sum + entry.size, 0);
      
      // Perform cleanup (unless dry run)
      let deletedCount = 0;
      let deletedSize = 0;
      
      if (!args.dryRun) {
        for (const entry of expiredEntries) {
          try {
            unlinkSync(entry.path);
            deletedCount++;
            deletedSize += entry.size;
          } catch (deleteError) {
            // Continue with other files if one fails
          }
        }
      }
      
      const processingTime = Math.round(performance.now() - startTime);
      
      const result = success('cache:gc', {
        cacheDirectory: cacheDir,
        maxAge: args.maxAge,
        cutoffTime: new Date(cutoffTime).toISOString(),
        summary: {
          totalEntries: entries.length,
          activeEntries: activeEntries.length,
          expiredEntries: expiredEntries.length,
          totalSize: formatBytes(totalSize),
          expiredSize: formatBytes(expiredSize),
          spaceFreed: args.dryRun ? formatBytes(expiredSize) + ' (would be freed)' : formatBytes(deletedSize),
          deletedEntries: args.dryRun ? expiredEntries.length + ' (would be deleted)' : deletedCount
        },
        dryRun: args.dryRun,
        metrics: {
          processingTime
        }
      });
      
      output(result, 'json');
      
      process.exitCode = 0;
      return result;
      
    } catch (err) {
      const result = error('cache:gc', 'GC_FAILED', err.message, {
        maxAge: args.maxAge
      });
      
      output(result, 'json');
      process.exitCode = 1;
      return result;
    }
  }
});

/**
 * Parse max age string to milliseconds
 */
function parseMaxAge(maxAge) {
  const match = maxAge.match(/^(\d+)([dhm])$/);
  if (!match) {
    throw new Error(`Invalid maxAge format: ${maxAge}. Use format like 30d, 7d, 2h`);
  }
  
  const value = parseInt(match[1], 10);
  const unit = match[2];
  
  switch (unit) {
    case 'd':
      return value * 24 * 60 * 60 * 1000; // days to milliseconds
    case 'h':
      return value * 60 * 60 * 1000; // hours to milliseconds
    case 'm':
      return value * 60 * 1000; // minutes to milliseconds
    default:
      throw new Error(`Unsupported time unit: ${unit}`);
  }
}

/**
 * Find cache entries in directory
 */
function findCacheEntries(cacheDir) {
  const entries = [];
  
  function scanDirectory(dir) {
    try {
      const files = readdirSync(dir);
      
      for (const file of files) {
        const filePath = join(dir, file);
        const stats = statSync(filePath);
        
        if (stats.isFile()) {
          entries.push({
            path: filePath,
            size: stats.size,
            mtime: stats.mtime.getTime(),
            name: file
          });
        } else if (stats.isDirectory()) {
          scanDirectory(filePath);
        }
      }
    } catch (scanError) {
      // Ignore scan errors
    }
  }
  
  scanDirectory(cacheDir);
  return entries;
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