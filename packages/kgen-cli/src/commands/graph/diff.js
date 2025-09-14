/**
 * Graph diff command - Compare two RDF graphs and show differences
 * Usage: kgen graph diff <file1.ttl> <file2.ttl> [options]
 */

import { defineCommand } from 'citty';
import { readFileSync, existsSync } from 'fs';
import { Parser, Store } from 'n3';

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

      if (args.semantic) {
        // Semantic RDF comparison
        const parser1 = new Parser();
        const parser2 = new Parser();
        const store1 = new Store();
        const store2 = new Store();

        try {
          // Parse both graphs
          const quads1 = parser1.parse(content1);
          const quads2 = parser2.parse(content2);

          quads1.forEach(quad => store1.addQuad(quad));
          quads2.forEach(quad => store2.addQuad(quad));

          // Find added triples (in graph2 but not in graph1)
          const added = [];
          store2.forEach(quad => {
            if (!store1.has(quad)) {
              added.push({
                subject: quad.subject.value,
                predicate: quad.predicate.value,
                object: quad.object.value,
                type: 'added'
              });
            }
          });

          // Find removed triples (in graph1 but not in graph2)
          const removed = [];
          store1.forEach(quad => {
            if (!store2.has(quad)) {
              removed.push({
                subject: quad.subject.value,
                predicate: quad.predicate.value,
                object: quad.object.value,
                type: 'removed'
              });
            }
          });

          const result = {
            success: true,
            file1: args.graph1,
            file2: args.graph2,
            mode: 'semantic',
            statistics: {
              graph1Triples: store1.size,
              graph2Triples: store2.size,
              addedTriples: added.length,
              removedTriples: removed.length
            },
            added: added.slice(0, args.maxChanges),
            removed: removed.slice(0, args.maxChanges),
            identical: added.length === 0 && removed.length === 0
          };

          output(result, 'json');
          return result;

        } catch (parseError) {
          // Fall back to text diff if RDF parsing fails
          console.error('RDF parsing failed, falling back to text diff:', parseError.message);
        }
      }

      // Text-based comparison (fallback or when semantic=false)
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
        mode: 'text',
        differences: differences.length,
        changes: differences.slice(0, args.maxChanges),
        identical: differences.length === 0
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