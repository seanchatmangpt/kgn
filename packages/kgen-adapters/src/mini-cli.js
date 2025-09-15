#!/usr/bin/env node
import { defineCommand, runMain } from 'citty';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { existsSync } from 'node:fs';
import { renderReport } from './mini-engine-csv.js';
import matter from 'gray-matter';

const main = defineCommand({
  meta: {
    name: 'mini-engine',
    version: '1.0.0',
    description: 'Execute template with configuration from frontmatter'
  },
  args: {
    template: {
      type: 'positional',
      description: 'Template file with frontmatter configuration',
      required: true
    }
  },
  async run({ args }) {
    try {
      // Validate template exists
      if (!existsSync(args.template)) {
        throw new Error(`Template file not found: ${args.template}`);
      }

      // Read template and extract frontmatter
      const templateMd = await readFile(resolve(args.template), 'utf8');
      const { data: frontmatter } = matter(templateMd);

      // Frontmatter can specify:
      // - dataPath: path to CSV file (required)
      // - ontologyPath: path to ontology file (optional, defaults to assets/ontology.ttl)
      // - shapesPath: path to shapes file (optional, defaults to assets/shapes.ttl)
      // - queryPath: path to SPARQL query (optional, defaults to assets/query-with-time.sparql)
      // - outputPath: where to save report (optional, defaults to stdout)
      // - baseIRI: base IRI for RDF (optional, defaults to https://kgen.dev/)

      const templateDir = dirname(resolve(args.template));

      // Resolve paths relative to template directory
      const resolvePath = (path, defaultPath) => {
        if (!path) return resolve(templateDir, defaultPath);
        return resolve(templateDir, path);
      };

      // Load files based on frontmatter config
      if (!frontmatter.dataPath) {
        throw new Error('Template frontmatter must specify dataPath for CSV data');
      }

      const csvPath = resolvePath(frontmatter.dataPath);
      if (!existsSync(csvPath)) {
        throw new Error(`CSV data file not found: ${csvPath}`);
      }

      const ontologyPath = resolvePath(frontmatter.ontologyPath, '../assets/ontology.ttl');
      const shapesPath = resolvePath(frontmatter.shapesPath, '../assets/shapes.ttl');
      const queryPath = resolvePath(frontmatter.queryPath, '../assets/query-with-time.sparql');

      // Load all files
      const ontologyTtl = await readFile(ontologyPath, 'utf8');
      const shapesTtl = await readFile(shapesPath, 'utf8');
      const sparql = await readFile(queryPath, 'utf8');

      // Generate report
      const report = await renderReport({
        templateMd,
        dataTtls: [ontologyTtl],
        csvPaths: [csvPath],
        shapesTtl,
        sparql,
        baseIRI: frontmatter.baseIRI || 'https://kgen.dev/'
      });

      // Output
      if (frontmatter.outputPath) {
        const outputPath = resolvePath(frontmatter.outputPath);
        await writeFile(outputPath, report, 'utf8');
        console.error(`✅ Report saved to: ${outputPath}`);
      } else {
        console.log(report);
      }

    } catch (error) {
      console.error('❌ Error:', error.message);
      if (error.stack) {
        console.error('\nStack trace:', error.stack);
      }
      process.exit(1);
    }
  }
});

runMain(main);