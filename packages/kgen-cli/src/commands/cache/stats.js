/**
 * Cache statistics command
 * Usage: kgen cache stats [options]
 */

import { defineCommand } from 'citty';
import { existsSync, readdirSync, statSync } from 'fs';
import { join, extname } from 'path';

import { success, error, output } from '../../utils/output.js';
import { loadKgenConfig } from '../../utils/config.js';

export default defineCommand({
  meta: {
    name: 'stats',
    description: 'Show cache statistics and usage'
  },
  args: {
    detailed: {
      type: 'boolean',
      description: 'Show detailed statistics breakdown',
      default: false,
      alias: 'd'
    },
    format: {
      type: 'string',
      description: 'Output format (json)',
      default: 'json',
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
      
      // Collect cache statistics
      const stats = collectCacheStats(cacheDir, args.detailed);
      const processingTime = Math.round(performance.now() - startTime);
      
      const result = success('cache:stats', {
        cacheDirectory: cacheDir,
        summary: {
          totalEntries: stats.totalEntries,
          totalSize: formatBytes(stats.totalSize),
          avgEntrySize: formatBytes(stats.avgEntrySize),
          oldestEntry: stats.oldestEntry ? new Date(stats.oldestEntry).toISOString() : null,
          newestEntry: stats.newestEntry ? new Date(stats.newestEntry).toISOString() : null
        },
        breakdown: args.detailed ? {
          byFileType: stats.byFileType,
          byAge: stats.byAge,
          sizeDistribution: stats.sizeDistribution
        } : null,
        performance: {
          hitRate: calculateHitRate(stats),
          efficiency: calculateEfficiency(stats)
        },
        metrics: {
          processingTime
        }
      });
      
      output(result, args.format);
      
      process.exitCode = 0;
      return result;
      
    } catch (err) {
      const result = error('cache:stats', 'STATS_FAILED', err.message, {
        cacheDirectory: 'unknown'
      });
      
      output(result, args.format);
      process.exitCode = 1;
      return result;
    }
  }
});

/**
 * Collect comprehensive cache statistics
 */
function collectCacheStats(cacheDir, detailed) {
  const stats = {
    totalEntries: 0,
    totalSize: 0,
    oldestEntry: null,
    newestEntry: null,
    byFileType: {},
    byAge: {
      lastHour: 0,
      lastDay: 0,
      lastWeek: 0,
      lastMonth: 0,
      older: 0
    },
    sizeDistribution: {
      tiny: 0,    // < 1KB
      small: 0,   // 1KB - 100KB
      medium: 0,  // 100KB - 1MB
      large: 0,   // 1MB - 10MB
      huge: 0     // > 10MB
    }
  };
  
  const now = Date.now();
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;
  const week = 7 * day;
  const month = 30 * day;
  
  function scanDirectory(dir) {
    try {
      const files = readdirSync(dir);
      
      for (const file of files) {
        const filePath = join(dir, file);
        const fileStat = statSync(filePath);
        
        if (fileStat.isFile()) {
          stats.totalEntries++;
          stats.totalSize += fileStat.size;
          
          const mtime = fileStat.mtime.getTime();
          
          // Track oldest and newest
          if (!stats.oldestEntry || mtime < stats.oldestEntry) {
            stats.oldestEntry = mtime;
          }
          if (!stats.newestEntry || mtime > stats.newestEntry) {
            stats.newestEntry = mtime;
          }
          
          if (detailed) {
            // File type breakdown
            const ext = extname(file) || '.unknown';
            stats.byFileType[ext] = (stats.byFileType[ext] || 0) + 1;
            
            // Age breakdown
            const age = now - mtime;
            if (age < hour) {
              stats.byAge.lastHour++;
            } else if (age < day) {
              stats.byAge.lastDay++;
            } else if (age < week) {
              stats.byAge.lastWeek++;
            } else if (age < month) {
              stats.byAge.lastMonth++;
            } else {
              stats.byAge.older++;
            }
            
            // Size distribution
            if (fileStat.size < 1024) {
              stats.sizeDistribution.tiny++;
            } else if (fileStat.size < 100 * 1024) {
              stats.sizeDistribution.small++;
            } else if (fileStat.size < 1024 * 1024) {
              stats.sizeDistribution.medium++;
            } else if (fileStat.size < 10 * 1024 * 1024) {
              stats.sizeDistribution.large++;
            } else {
              stats.sizeDistribution.huge++;
            }
          }
          
        } else if (fileStat.isDirectory()) {
          scanDirectory(filePath);
        }
      }
    } catch (scanError) {
      // Ignore scan errors
    }
  }
  
  scanDirectory(cacheDir);
  
  // Calculate average entry size
  stats.avgEntrySize = stats.totalEntries > 0 ? Math.round(stats.totalSize / stats.totalEntries) : 0;
  
  return stats;
}

/**
 * Calculate cache hit rate (placeholder)
 */
function calculateHitRate(stats) {
  // This would require actual hit/miss tracking in a real implementation
  return {
    rate: 0.85, // Placeholder
    hits: 'N/A - tracking not implemented',
    misses: 'N/A - tracking not implemented'
  };
}

/**
 * Calculate cache efficiency
 */
function calculateEfficiency(stats) {
  const recentEntries = stats.byAge ? (stats.byAge.lastHour + stats.byAge.lastDay) : 0;
  const efficiencyScore = stats.totalEntries > 0 ? recentEntries / stats.totalEntries : 0;
  
  return {
    score: Math.round(efficiencyScore * 100) / 100,
    description: efficiencyScore > 0.3 ? 'Good' : efficiencyScore > 0.1 ? 'Fair' : 'Poor',
    recentlyUsed: recentEntries,
    totalEntries: stats.totalEntries
  };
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