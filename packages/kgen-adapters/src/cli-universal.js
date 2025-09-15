#!/usr/bin/env node
import { defineCommand, runMain } from 'citty';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { existsSync } from 'node:fs';
import { renderReport } from './mini-engine-universal.js';
import matter from 'gray-matter';

const main = defineCommand({
  meta: {
    name: 'mini-engine',
    version: '1.0.0',
    description: 'Universal semantic data processor'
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

      const templateDir = dirname(resolve(args.template));

      // Resolve paths relative to template directory
      const resolvePath = (path, defaultPath) => {
        if (!path) return defaultPath ? resolve(templateDir, defaultPath) : null;
        return resolve(templateDir, path);
      };

      // Load data files based on frontmatter config
      const dataFiles = [];

      // Handle different data path configurations
      if (frontmatter.dataPath) {
        const dataPath = resolvePath(frontmatter.dataPath);
        if (!existsSync(dataPath)) {
          throw new Error(`Data file not found: ${dataPath}`);
        }
        dataFiles.push(dataPath);
      }

      if (frontmatter.csvPath) {
        const csvPath = resolvePath(frontmatter.csvPath);
        if (!existsSync(csvPath)) {
          throw new Error(`CSV file not found: ${csvPath}`);
        }
        dataFiles.push(csvPath);
      }

      if (frontmatter.ttlPath) {
        const ttlPath = resolvePath(frontmatter.ttlPath);
        if (!existsSync(ttlPath)) {
          throw new Error(`TTL file not found: ${ttlPath}`);
        }
        dataFiles.push(ttlPath);
      }

      // Load ontology, shapes, and query
      const ontologyPath = resolvePath(frontmatter.ontologyPath, '../assets/ontology.ttl');
      const shapesPath = resolvePath(frontmatter.shapesPath, '../assets/shapes.ttl');
      const queryPath = resolvePath(frontmatter.queryPath, '../assets/query-with-time.sparql');

      let ontologyTtl = '';
      let shapesTtl = '';
      let sparql = '';

      if (existsSync(ontologyPath)) {
        ontologyTtl = await readFile(ontologyPath, 'utf8');
      }

      if (existsSync(shapesPath)) {
        shapesTtl = await readFile(shapesPath, 'utf8');
      } else {
        // Default minimal shapes with proper prefix
        const baseIRI = frontmatter.baseIRI || 'http://example.org/';
        shapesTtl = `
          @prefix : <${baseIRI}> .
          @prefix sh: <http://www.w3.org/ns/shacl#> .
          @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
          :DefaultShape a sh:NodeShape .
        `;
      }

      if (existsSync(queryPath)) {
        sparql = await readFile(queryPath, 'utf8');
      } else if (frontmatter.query) {
        // Query can be inline in frontmatter
        sparql = frontmatter.query;
      } else {
        // Default query
        sparql = `
          SELECT * WHERE { ?s ?p ?o } LIMIT 10
        `;
      }

      // Generate report
      const report = await renderReport({
        templateMd,
        dataTtls: ontologyTtl ? [ontologyTtl] : [],
        csvPaths: dataFiles.filter(f => f.endsWith('.csv')),
        dataFiles: dataFiles.filter(f => !f.endsWith('.csv')),
        shapesTtl,
        sparql,
        baseIRI: frontmatter.baseIRI || 'http://example.org/',
        queryName: frontmatter.queryName || 'financials'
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
      if (error.stack && process.env.DEBUG) {
        console.error('\nStack trace:', error.stack);
      }
      process.exit(1);
    }
  }
});

runMain(main);