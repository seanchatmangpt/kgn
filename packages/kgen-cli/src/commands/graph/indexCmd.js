/**
 * Graph index command - Index knowledge graph for fast querying
 * Usage: kgen graph index <file.ttl> [options]
 */

import { defineCommand } from 'citty';
import { readFileSync, existsSync } from 'fs';

import { success, error, output } from '../../utils/output.js';

export default defineCommand({
  meta: {
    name: 'index',
    description: 'Build searchable index of RDF graph'
  },
  args: {
    file: {
      type: 'positional',
      description: 'Path to RDF/Turtle file', 
      required: true
    },
    format: {
      type: 'string',
      description: 'RDF format (turtle, ntriples)',
      default: 'turtle',
      alias: 'f'
    },
    detailed: {
      type: 'boolean',
      description: 'Include detailed statistics',
      default: false,
      alias: 'd'
    }
  },
  async run({ args }) {
    try {
      if (!existsSync(args.file)) {
        const result = { success: false, error: `File not found: ${args.file}` };
        output(result, 'json');
        return result;
      }

      const content = readFileSync(args.file, 'utf8');
      const lines = content.split('\n').filter(line => line.trim() && !line.startsWith('#'));
      
      const subjects = new Set();
      const predicates = new Set();
      const objects = new Set();
      
      // Simple RDF triple parsing
      lines.forEach(line => {
        const parts = line.split(/\s+/);
        if (parts.length >= 3) {
          subjects.add(parts[0]);
          predicates.add(parts[1]);
          objects.add(parts.slice(2).join(' ').replace(/\s*\.\s*$/, ''));
        }
      });

      const result = {
        success: true,
        file: args.file,
        triples: lines.length,
        subjects: Array.from(subjects).length,
        predicates: Array.from(predicates).length,
        objects: Array.from(objects).length,
        index: {
          subjects: Array.from(subjects).slice(0, 10),
          predicates: Array.from(predicates).slice(0, 10),
          objects: Array.from(objects).slice(0, 5)
        },
        timestamp: new Date().toISOString(),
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
 * Simple RDF parsing and indexing
 */
function parseAndIndex(content) {
  const lines = content.split('\n').filter(line => line.trim() && !line.startsWith('#'));
  const subjects = new Set();
  const predicates = new Set();
  const objects = new Set();
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.endsWith('.')) {
      // Simple triple parsing (very basic)
      const parts = trimmed.slice(0, -1).split(/\s+/);
      if (parts.length >= 3) {
        subjects.add(parts[0]);
        predicates.add(parts[1]);
        objects.add(parts.slice(2).join(' '));
      }
    }
  }
  
  return {
    triples: lines.length,
    subjects,
    predicates,
    objects
  };
}