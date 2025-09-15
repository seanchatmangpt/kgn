#!/usr/bin/env node

/**
 * Corrected Mini-Engine CLI with Multi-Format Output
 */

import { defineCommand, runMain } from 'citty';
import { renderReport } from './mini-engine-correct.js';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname, extname } from 'node:path';
import { existsSync } from 'node:fs';
import { markdownToLaTeX, resultsToExcel, resultsToPowerPoint, markdownToDocx } from './output-renderers.js';

const main = defineCommand({
  meta: {
    name: 'mini-engine',
    version: '3.0.0',
    description: 'Universal semantic data processor with correct architecture'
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
      description: 'Output file path',
      alias: 'o'
    },
    debug: {
      type: 'boolean',
      description: 'Enable debug output',
      alias: 'd',
      default: false
    }
  },
  async run({ args }) {
    try {
      // Validate template exists
      if (!existsSync(args.template)) {
        throw new Error(`Template file not found: ${args.template}`);
      }

      // Read template
      const templateMd = await readFile(resolve(args.template), 'utf8');
      const templateDir = dirname(resolve(args.template));

      // Parse frontmatter to get configuration
      const { default: matter } = await import('gray-matter');
      const { data: frontmatter } = matter(templateMd);

      // Resolve paths relative to template directory
      const resolvePath = (path) => {
        if (!path) return null;
        return path.startsWith('/') ? path : resolve(templateDir, path);
      };

      // Collect data files
      const csvPaths = [];
      const dataFiles = [];

      if (frontmatter.csvPath) {
        const csvPath = resolvePath(frontmatter.csvPath);
        if (existsSync(csvPath)) {
          csvPaths.push(csvPath);
        } else {
          console.error(`Warning: CSV file not found: ${csvPath}`);
        }
      }

      if (frontmatter.dataPath) {
        const dataPath = resolvePath(frontmatter.dataPath);
        if (existsSync(dataPath)) {
          dataFiles.push(dataPath);
        }
      }

      // Generate report
      console.error('🔄 Processing data with Mini-Engine...');

      const report = await renderReport({
        templateMd,
        csvPaths,
        dataFiles,
        debug: args.debug
      });

      // Get raw query results for Excel/PowerPoint
      let queryResults = {};

      // Re-run the query to get raw results for Excel
      if (frontmatter.query) {
        const { buildStore, runSelect, csvToRDF } = await import('./mini-engine-correct.js');

        const allTtls = [];

        // Load CSV data
        for (const csvPath of csvPaths) {
          const csvContent = await readFile(csvPath, 'utf8');
          const ttl = csvToRDF(
            csvContent,
            frontmatter.baseIRI || 'http://example.org/',
            frontmatter.entityType || 'Record'
          );
          allTtls.push(ttl);
        }

        const store = buildStore(allTtls, frontmatter.baseIRI || 'http://example.org/');
        const rows = await runSelect(
          store,
          frontmatter.query,
          frontmatter.baseIRI || 'http://example.org/'
        );

        queryResults[frontmatter.queryName || 'results'] = rows;

        if (args.debug) {
          console.error(`Query returned ${rows.length} results for Excel/PowerPoint`);
        }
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
            fullPath = resolvePath(outputPath);
            await writeFile(fullPath, latex, 'utf8');
            console.error(`✅ LaTeX saved to: ${fullPath}`);
          } else {
            console.log(latex);
          }
          break;

        case 'docx':
          if (!outputPath) outputPath = 'output.docx';
          if (!outputPath.endsWith('.docx')) outputPath += '.docx';
          fullPath = resolvePath(outputPath);
          await markdownToDocx(report, fullPath);
          console.error(`✅ Word document saved to: ${fullPath}`);
          break;

        case 'xlsx':
        case 'excel':
          if (!outputPath) outputPath = 'output.xlsx';
          if (!outputPath.endsWith('.xlsx')) outputPath += '.xlsx';
          fullPath = resolvePath(outputPath);
          await resultsToExcel(queryResults, frontmatter, fullPath);
          console.error(`✅ Excel spreadsheet saved to: ${fullPath}`);

          // Verify the Excel file
          if (args.debug) {
            const ExcelJS = await import('exceljs');
            const workbook = new ExcelJS.Workbook();
            await workbook.xlsx.readFile(fullPath);
            console.error(`📊 Excel file verified: ${workbook.worksheets.length} worksheets`);
            workbook.worksheets.forEach(ws => {
              console.error(`  - ${ws.name}: ${ws.rowCount} rows, ${ws.columnCount} columns`);
            });
          }
          break;

        case 'pptx':
        case 'powerpoint':
          if (!outputPath) outputPath = 'output.pptx';
          if (!outputPath.endsWith('.pptx')) outputPath += '.pptx';
          fullPath = resolvePath(outputPath);
          await resultsToPowerPoint(queryResults, frontmatter, fullPath);
          console.error(`✅ PowerPoint presentation saved to: ${fullPath}`);
          break;

        case 'html':
          const { marked } = await import('marked');
          const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${frontmatter.title || 'Report'}</title>
  <style>
    body { font-family: -apple-system, sans-serif; max-width: 900px; margin: 0 auto; padding: 2rem; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #ddd; padding: 8px; }
    th { background: #f5f5f5; }
  </style>
</head>
<body>
${marked(report)}
</body>
</html>`;

          if (outputPath) {
            if (!outputPath.endsWith('.html')) outputPath += '.html';
            fullPath = resolvePath(outputPath);
            await writeFile(fullPath, html, 'utf8');
            console.error(`✅ HTML saved to: ${fullPath}`);
          } else {
            console.log(html);
          }
          break;

        case 'md':
        case 'markdown':
        default:
          if (outputPath) {
            if (!outputPath.endsWith('.md')) outputPath += '.md';
            fullPath = resolvePath(outputPath);
            await writeFile(fullPath, report, 'utf8');
            console.error(`✅ Markdown saved to: ${fullPath}`);
          } else {
            console.log(report);
          }
      }

    } catch (error) {
      console.error('❌ Error:', error.message);
      if (args.debug && error.stack) {
        console.error('\nStack trace:', error.stack);
      }
      process.exit(1);
    }
  }
});

runMain(main);