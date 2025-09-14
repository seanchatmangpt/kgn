/**
 * Graph index command - Index knowledge graph for fast querying
 * Usage: kgen graph index <file.ttl> [options]
 */

import { defineCommand } from 'citty';
import { readFileSync, existsSync } from 'fs';
import { Parser, Store } from 'n3';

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

      try {
        // Parse RDF using N3.js
        const parser = new Parser();
        const store = new Store();
        const quads = parser.parse(content);

        const subjects = new Map();
        const predicates = new Map();
        const objects = new Map();
        const classes = new Set();
        const properties = new Set();

        // Build index from quads
        quads.forEach(quad => {
          store.addQuad(quad);

          // Index subjects
          const subjectValue = quad.subject.value;
          if (!subjects.has(subjectValue)) {
            subjects.set(subjectValue, {
              type: quad.subject.termType,
              predicates: new Set(),
              triples: 0
            });
          }
          subjects.get(subjectValue).predicates.add(quad.predicate.value);
          subjects.get(subjectValue).triples++;

          // Index predicates
          const predicateValue = quad.predicate.value;
          if (!predicates.has(predicateValue)) {
            predicates.set(predicateValue, {
              usage: 0,
              subjects: new Set(),
              objects: new Set()
            });
          }
          predicates.get(predicateValue).usage++;
          predicates.get(predicateValue).subjects.add(subjectValue);
          predicates.get(predicateValue).objects.add(quad.object.value);

          // Index objects
          const objectValue = quad.object.value;
          if (!objects.has(objectValue)) {
            objects.set(objectValue, {
              type: quad.object.termType,
              usage: 0,
              predicates: new Set()
            });
          }
          objects.get(objectValue).usage++;
          objects.get(objectValue).predicates.add(predicateValue);

          // Track RDF types
          if (predicateValue === 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type') {
            classes.add(objectValue);
          }

          // Track properties (anything used as a predicate)
          properties.add(predicateValue);
        });

        // Generate statistics
        const topSubjects = Array.from(subjects.entries())
          .sort((a, b) => b[1].triples - a[1].triples)
          .slice(0, args.detailed ? 20 : 10)
          .map(([uri, data]) => ({
            uri,
            type: data.type,
            triples: data.triples,
            predicates: data.predicates.size
          }));

        const topPredicates = Array.from(predicates.entries())
          .sort((a, b) => b[1].usage - a[1].usage)
          .slice(0, args.detailed ? 20 : 10)
          .map(([uri, data]) => ({
            uri,
            usage: data.usage,
            uniqueSubjects: data.subjects.size,
            uniqueObjects: data.objects.size
          }));

        const result = {
          success: true,
          file: args.file,
          mode: 'semantic',
          statistics: {
            totalTriples: store.size,
            uniqueSubjects: subjects.size,
            uniquePredicates: predicates.size,
            uniqueObjects: objects.size,
            classes: classes.size,
            properties: properties.size
          },
          index: {
            topSubjects,
            topPredicates,
            classes: Array.from(classes).slice(0, 10),
            ...(args.detailed ? {
              allPredicates: Array.from(properties),
              namespaces: extractNamespaces(Array.from(predicates.keys()))
            } : {})
          },
          timestamp: new Date().toISOString()
        };

        output(result, 'json');
        return result;

      } catch (parseError) {
        // Fall back to text-based indexing if RDF parsing fails
        const lines = content.split('\n').filter(line => line.trim() && !line.startsWith('#'));

        const result = {
          success: true,
          file: args.file,
          mode: 'text',
          parseError: parseError.message,
          statistics: {
            lines: lines.length,
            nonEmptyLines: lines.filter(l => l.trim()).length
          },
          timestamp: new Date().toISOString()
        };

        output(result, 'json');
        return result;
      }

    } catch (err) {
      const result = { success: false, error: err.message };
      output(result, 'json');
      return result;
    }
  }
});

/**
 * Extract namespaces from URIs
 */
function extractNamespaces(uris) {
  const namespaces = new Set();

  uris.forEach(uri => {
    // Extract namespace from URI (everything before the last # or /)
    const match = uri.match(/^(.*[#/])/);
    if (match) {
      namespaces.add(match[1]);
    }
  });

  return Array.from(namespaces);
}