/**
 * Project Lock Command
 * 
 * Generate lockfile for reproducible builds
 */

import { defineCommand } from 'citty';
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'fs';
import { join, resolve, extname } from 'path';
import crypto from 'crypto';

import { success, error, output, getDeterministicTimestamp } from '../../utils/output.js';

export default defineCommand({
  meta: {
    name: 'lock',
    description: 'Generate lockfile for reproducible builds'
  },
  args: {
    directory: {
      type: 'string',
      description: 'Project directory (default: current)',
      default: '.'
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
      const directory = resolve(args.directory);
      const lockfilePath = join(directory, 'kgen.lock.json');
      
      // Find all RDF/Turtle files
      const rdfFiles = findRDFFiles(directory);
      const lockData = {
        version: '1.0.0',
        timestamp: getDeterministicTimestamp(),
        directory: directory,
        files: {}
      };

      for (const file of rdfFiles) {
        try {
          const content = readFileSync(file, 'utf8');
          const hash = crypto.createHash('sha256').update(content).digest('hex');
          lockData.files[file] = {
            hash: hash,
            size: content.length,
            modified: statSync(file).mtime.toISOString()
          };
        } catch (err) {
          lockData.files[file] = { error: err.message };
        }
      }

      writeFileSync(lockfilePath, JSON.stringify(lockData, null, 2));

      const result = success('project:lock', {
        lockfile: lockfilePath,
        filesHashed: Object.keys(lockData.files).length,
        rdfFiles: rdfFiles.length,
        directory: directory
      });
      
      output(result, args.format);
      return result;
      
    } catch (err) {
      const result = error('project:lock', 'LOCK_FAILED', err.message, {
        directory: args.directory
      });
      
      output(result, args.format);
      process.exitCode = 1;
      return result;
    }
  }
});

/**
 * Find RDF files in directory
 */
function findRDFFiles(directory) {
  const rdfExtensions = ['.ttl', '.rdf', '.n3', '.nt', '.jsonld'];
  const files = [];
  
  try {
    const entries = readdirSync(directory, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = join(directory, entry.name);
      
      if (entry.isFile()) {
        const ext = extname(entry.name).toLowerCase();
        if (rdfExtensions.includes(ext)) {
          files.push(fullPath);
        }
      } else if (entry.isDirectory() && !entry.name.startsWith('.') && !entry.name.includes('node_modules')) {
        files.push(...findRDFFiles(fullPath));
      }
    }
  } catch (err) {
    // Ignore directory read errors
  }
  
  return files;
}