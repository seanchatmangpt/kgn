#!/usr/bin/env node
import { defineCommand, runMain } from 'citty';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { renderReport } from './mini-engine-csv.js';

const main = defineCommand({
  meta: {
    name: 'mini-engine',
    version: '1.0.0',
    description: 'RDF-based financial report generator'
  },
  args: {
    template: {
      type: 'positional',
      description: 'Path to template markdown file with frontmatter',
      required: true
    },
    data: {
      type: 'positional',
      description: 'Path to CSV data file',
      required: true
    },
    output: {
      type: 'string',
      description: 'Output file path (optional, defaults to stdout)',
      alias: 'o'
    }
  },
  async run({ args }) {
    try {
      // Validate inputs exist
      if (!existsSync(args.template)) {
        throw new Error(`Template file not found: ${args.template}`);
      }
      if (!existsSync(args.data)) {
        throw new Error(`Data file not found: ${args.data}`);
      }

      // Load required files
      const templateMd = await readFile(resolve(args.template), 'utf8');

      // Load default ontology, shapes, and query from assets
      const ontologyTtl = await readFile(resolve('assets/ontology.ttl'), 'utf8');
      const shapesTtl = await readFile(resolve('assets/shapes.ttl'), 'utf8');
      const sparql = await readFile(resolve('assets/query-with-time.sparql'), 'utf8');

      // Process CSV data
      const csvPaths = [resolve(args.data)];

      // Generate report
      const report = await renderReport({
        templateMd,
        dataTtls: [ontologyTtl],
        csvPaths,
        shapesTtl,
        sparql,
        baseIRI: 'https://kgen.dev/'
      });

      // Output
      if (args.output) {
        await writeFile(resolve(args.output), report, 'utf8');
        console.error(`✅ Report saved to: ${args.output}`);
      } else {
        console.log(report);
      }

    } catch (error) {
      console.error('❌ Error:', error.message);
      process.exit(1);
    }
  }
});

runMain(main);