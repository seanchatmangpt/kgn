/**
 * Graph diff command - Compare two RDF graphs and show differences
 * Usage: kgen graph diff <file1.ttl> <file2.ttl> [options]
 */

import { defineCommand } from 'citty';
import { readFileSync, existsSync } from 'fs';

import { success, error, output } from '../../utils/output.js';

export default defineCommand({
  meta: {
    name: 'diff', 
    description: 'Compare two RDF graphs and show differences'
  },
  args: {
    graph1: {
      type: 'positional',
      description: 'First graph file',
      required: true
    },
    graph2: {
      type: 'positional', 
      description: 'Second graph file',
      required: true
    },
    semantic: {
      type: 'boolean',
      description: 'Use semantic comparison (ignore formatting)',
      default: true
    },
    maxChanges: {
      type: 'number',
      description: 'Maximum number of changes to show',
      default: 10,
      alias: 'max'
    }
  },
  async run({ args }) {
    try {
      if (!existsSync(args.graph1) || !existsSync(args.graph2)) {
        const result = { success: false, error: 'One or both files not found' };
        output(result, 'json');
        return result;
      }

      const content1 = readFileSync(args.graph1, 'utf8');
      const content2 = readFileSync(args.graph2, 'utf8');
      
      const lines1 = content1.split('\n');
      const lines2 = content2.split('\n');
      
      const differences = [];
      const maxLines = Math.max(lines1.length, lines2.length);
      
      for (let i = 0; i < maxLines; i++) {
        const line1 = lines1[i] || '';
        const line2 = lines2[i] || '';
        
        if (line1 !== line2) {
          differences.push({
            line: i + 1,
            file1: line1,
            file2: line2
          });
        }
      }

      const result = {
        success: true,
        file1: args.graph1,
        file2: args.graph2,
        differences: differences.length,
        changes: differences.slice(0, 10), // First 10 changes
        identical: differences.length === 0,
        _mode: 'fallback'
      };

      output(result, 'json');
      return result;
      
    } catch (err) {
      const result = { success: false, error: err.message };
      output(result, 'json');
      return result;
    }
  }
});

/**
 * Normalize content for semantic comparison
 */
function normalizeForComparison(content) {
  return content
    .split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'))
    .sort(); // Sort for deterministic comparison
}

/**
 * Find semantic differences between normalized content
 */
function findSemanticDifferences(lines1, lines2, maxChanges) {
  const differences = [];
  const set1 = new Set(lines1);
  const set2 = new Set(lines2);
  
  // Find added lines
  for (const line of set2) {
    if (!set1.has(line) && differences.length < maxChanges) {
      differences.push({
        type: 'added',
        content: line
      });
    }
  }
  
  // Find removed lines
  for (const line of set1) {
    if (!set2.has(line) && differences.length < maxChanges) {
      differences.push({
        type: 'removed',
        content: line
      });
    }
  }
  
  return differences;
}

/**
 * Find line-by-line differences
 */
function findLineDifferences(lines1, lines2, maxChanges) {
  const differences = [];
  const maxLines = Math.max(lines1.length, lines2.length);
  
  for (let i = 0; i < maxLines && differences.length < maxChanges; i++) {
    const line1 = lines1[i] || '';
    const line2 = lines2[i] || '';
    
    if (line1 !== line2) {
      differences.push({
        type: 'changed',
        line: i + 1,
        before: line1,
        after: line2
      });
    }
  }
  
  return differences;
}