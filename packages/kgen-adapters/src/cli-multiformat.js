#!/usr/bin/env node
import { defineCommand, runMain } from 'citty';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname, extname } from 'node:path';
import { existsSync } from 'node:fs';
import { renderReport } from './mini-engine-universal.js';
import matter from 'gray-matter';
import { markdownToLaTeX, markdownToDocx, resultsToExcel, resultsToPowerPoint } from './output-renderers.js';

const main = defineCommand({
  meta: {
    name: 'mini-engine',
    version: '2.0.0',
    description: 'Universal semantic data processor with multi-format output'
  },
  args: {
    template: {
      type: 'positional',
      description: 'Template file with frontmatter configuration',
      required: true
    },
    format: {
      type: 'string',
      description: 'Output format: md, latex, docx, xlsx, pptx, html',
      alias: 'f',
      default: 'auto'
    },
    output: {
      type: 'string',
      description: 'Output file path (overrides template setting)',
      alias: 'o'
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
        // If path is absolute, use it; otherwise resolve relative to template dir
        return path.startsWith('/') ? resolve(path) : resolve(templateDir, path);
      };

      // Load data files based on frontmatter config
      const dataFiles = [];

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
        sparql = frontmatter.query;
      } else {
        sparql = `SELECT * WHERE { ?s ?p ?o } LIMIT 10`;
      }

      // Generate report
      console.error('🔄 Processing data with Mini-Engine...');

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

      // Also get raw query results for Excel/PowerPoint
      const { QueryEngine } = await import('@comunica/query-sparql');
      const { buildStore } = await import('./mini-engine.js');

      let queryResults = {};
      try {
        const allTtls = [];
        if (ontologyTtl) allTtls.push(ontologyTtl);

        // Load CSV data
        for (const csvPath of dataFiles.filter(f => f.endsWith('.csv'))) {
          const { universalCsvToRDF } = await import('./universal-csv-to-rdf.js');
          const csvContent = await readFile(csvPath, 'utf8');
          allTtls.push(universalCsvToRDF(csvContent, frontmatter.baseIRI || 'http://example.org/'));
        }

        const store = buildStore(allTtls, frontmatter.baseIRI || 'http://example.org/');
        const queryEngine = new QueryEngine();

        const bindingsStream = await queryEngine.queryBindings(sparql, {
          sources: [store],
          baseIRI: frontmatter.baseIRI || 'http://example.org/'
        });

        const bindings = await bindingsStream.toArray();
        const rows = [];

        for (const binding of bindings) {
          const row = {};
          for (const [key, value] of binding) {
            const val = value.value;
            row[key.value] = !isNaN(val) && val !== '' ? parseFloat(val) : val;
          }
          rows.push(row);
        }

        queryResults[frontmatter.queryName || 'results'] = rows;
      } catch (e) {
        console.error('⚠️  Could not extract raw data for Excel/PowerPoint:', e.message);
      }

      // Determine output format
      let outputPath = args.output || frontmatter.outputPath;
      let format = args.format;

      if (format === 'auto' && outputPath) {
        const ext = extname(outputPath).toLowerCase();
        switch (ext) {
          case '.tex':
          case '.latex':
            format = 'latex';
            break;
          case '.docx':
            format = 'docx';
            break;
          case '.xlsx':
          case '.xls':
            format = 'xlsx';
            break;
          case '.pptx':
          case '.ppt':
            format = 'pptx';
            break;
          case '.html':
          case '.htm':
            format = 'html';
            break;
          default:
            format = 'md';
        }
      }

      // Generate output based on format
      console.error(`📄 Generating ${format.toUpperCase()} output...`);

      let fullPath;

      switch (format) {
        case 'latex':
        case 'tex':
          const latex = markdownToLaTeX(report);
          if (outputPath) {
            if (!outputPath.endsWith('.tex')) outputPath += '.tex';
            fullPath = outputPath.startsWith('/') ? outputPath : resolvePath(outputPath);
            await writeFile(fullPath, latex, 'utf8');
            console.error(`✅ LaTeX saved to: ${outputPath}`);
          } else {
            console.log(latex);
          }
          break;

        case 'docx':
          if (!outputPath) outputPath = 'output.docx';
          if (!outputPath.endsWith('.docx')) outputPath += '.docx';
          fullPath = outputPath.startsWith('/') ? outputPath : resolvePath(outputPath);
          await markdownToDocx(report, fullPath);
          console.error(`✅ Word document saved to: ${outputPath}`);
          break;

        case 'xlsx':
        case 'excel':
          if (!outputPath) outputPath = 'output.xlsx';
          if (!outputPath.endsWith('.xlsx')) outputPath += '.xlsx';
          fullPath = outputPath.startsWith('/') ? outputPath : resolvePath(outputPath);
          await resultsToExcel(queryResults, frontmatter, fullPath);
          console.error(`✅ Excel spreadsheet saved to: ${outputPath}`);
          break;

        case 'pptx':
        case 'powerpoint':
          if (!outputPath) outputPath = 'output.pptx';
          if (!outputPath.endsWith('.pptx')) outputPath += '.pptx';
          fullPath = outputPath.startsWith('/') ? outputPath : resolvePath(outputPath);
          await resultsToPowerPoint(queryResults, frontmatter, fullPath);
          console.error(`✅ PowerPoint presentation saved to: ${outputPath}`);
          break;

        case 'html':
          const { marked } = await import('marked');
          const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${frontmatter.title || 'Report'}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 900px; margin: 0 auto; padding: 2rem; }
    h1 { color: #2c3e50; border-bottom: 3px solid #3498db; padding-bottom: 0.5rem; }
    h2 { color: #34495e; margin-top: 2rem; }
    h3 { color: #7f8c8d; }
    table { border-collapse: collapse; width: 100%; margin: 1rem 0; }
    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    th { background-color: #3498db; color: white; }
    tr:nth-child(even) { background-color: #f2f2f2; }
    code { background: #f4f4f4; padding: 2px 5px; border-radius: 3px; }
    pre { background: #f4f4f4; padding: 1rem; border-radius: 5px; overflow-x: auto; }
    .success { color: #27ae60; }
    .warning { color: #f39c12; }
    .error { color: #e74c3c; }
  </style>
</head>
<body>
${marked(report)}
<footer style="margin-top: 3rem; padding-top: 1rem; border-top: 1px solid #ddd; color: #7f8c8d; text-align: center;">
  Generated by Mini-Engine • ${new Date().toISOString()}
</footer>
</body>
</html>`;

          if (outputPath) {
            if (!outputPath.endsWith('.html')) outputPath += '.html';
            fullPath = outputPath.startsWith('/') ? outputPath : resolvePath(outputPath);
            await writeFile(fullPath, html, 'utf8');
            console.error(`✅ HTML saved to: ${outputPath}`);
          } else {
            console.log(html);
          }
          break;

        case 'md':
        case 'markdown':
        default:
          if (outputPath) {
            if (!outputPath.endsWith('.md')) outputPath += '.md';
            fullPath = outputPath.startsWith('/') ? outputPath : resolvePath(outputPath);
            await writeFile(fullPath, report, 'utf8');
            console.error(`✅ Markdown saved to: ${outputPath}`);
          } else {
            console.log(report);
          }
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