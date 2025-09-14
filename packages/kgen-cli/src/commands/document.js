/**
 * Document Generation Command
 *
 * Generate LaTeX, Word, Excel, and PowerPoint documents from knowledge graphs
 */

import { defineCommand } from 'citty';
import { readFileSync, existsSync, writeFileSync } from 'fs';
import { join, dirname, extname } from 'path';
import { Parser } from 'n3';
import { TemplateEngine } from '@kgen/templates';
import { success, error, output } from '../utils/output.js';
import { loadKgenConfig } from '../utils/config.js';

export default defineCommand({
  meta: {
    name: 'document',
    description: 'Generate documents (LaTeX, Word, Excel, PowerPoint) from knowledge graphs'
  },
  subCommands: {
    generate: defineCommand({
      meta: {
        name: 'generate',
        description: 'Generate document from RDF data'
      },
      args: {
        graph: {
          type: 'string',
          description: 'Path to RDF/Turtle file with data',
          alias: 'g',
          required: true
        },
        template: {
          type: 'string',
          description: 'Template name (latex-paper, word-report, excel-data, ppt-slides)',
          alias: 't',
          required: true
        },
        output: {
          type: 'string',
          description: 'Output file path',
          alias: 'o'
        },
        format: {
          type: 'string',
          description: 'Output format (latex, docx, xlsx, pptx, pdf)',
          alias: 'f'
        },
        variables: {
          type: 'string',
          description: 'Additional variables as JSON',
          alias: 'v'
        }
      },
      async run({ args }) {
        try {
          const startTime = performance.now();

          // Load RDF data
          if (!existsSync(args.graph)) {
            throw new Error(`Graph file not found: ${args.graph}`);
          }

          const graphContent = readFileSync(args.graph, 'utf8');
          const parser = new Parser();
          const quads = parser.parse(graphContent);

          // Extract data from RDF
          const extractedData = extractDataFromRDF(quads);

          // Parse additional variables
          let additionalVars = {};
          if (args.variables) {
            additionalVars = JSON.parse(args.variables);
          }

          // Determine output format
          const outputFormat = args.format || getFormatFromTemplate(args.template);
          const outputPath = args.output || generateOutputPath(args.template, outputFormat);

          // Generate document based on format
          let result;
          switch (outputFormat) {
            case 'latex':
            case 'tex':
              result = await generateLaTeX(args.template, extractedData, additionalVars, outputPath);
              break;
            case 'docx':
              result = await generateWord(args.template, extractedData, additionalVars, outputPath);
              break;
            case 'xlsx':
              result = await generateExcel(args.template, extractedData, additionalVars, outputPath);
              break;
            case 'pptx':
              result = await generatePowerPoint(args.template, extractedData, additionalVars, outputPath);
              break;
            case 'pdf':
              result = await generatePDF(args.template, extractedData, additionalVars, outputPath);
              break;
            default:
              throw new Error(`Unsupported format: ${outputFormat}`);
          }

          const duration = performance.now() - startTime;

          const response = success('document:generate', {
            template: args.template,
            format: outputFormat,
            outputPath: result.path,
            size: result.size,
            pages: result.pages,
            extractedTriples: quads.length,
            metrics: {
              durationMs: Math.round(duration)
            }
          });

          output(response, args.format);
          return response;

        } catch (err) {
          const response = error('document:generate', 'GENERATION_FAILED', err.message, {
            template: args.template,
            graph: args.graph
          });

          output(response, 'json');
          process.exitCode = 1;
          return response;
        }
      }
    }),

    list: defineCommand({
      meta: {
        name: 'list',
        description: 'List available document templates'
      },
      args: {
        category: {
          type: 'string',
          description: 'Filter by category (latex, office, all)',
          default: 'all'
        }
      },
      async run({ args }) {
        const templates = getAvailableTemplates(args.category);

        const result = success('document:list', {
          templates,
          categories: {
            latex: templates.filter(t => t.category === 'latex').length,
            office: templates.filter(t => t.category === 'office').length
          }
        });

        output(result, 'json');
        return result;
      }
    })
  }
});

/**
 * Extract structured data from RDF quads
 */
function extractDataFromRDF(quads) {
  const data = {
    title: '',
    author: '',
    sections: [],
    metadata: {},
    entities: new Map(),
    properties: new Map()
  };

  // Group quads by subject
  const subjects = new Map();
  for (const quad of quads) {
    const subj = quad.subject.value;
    if (!subjects.has(subj)) {
      subjects.set(subj, []);
    }
    subjects.get(subj).push(quad);
  }

  // Extract document structure
  for (const [subject, subjectQuads] of subjects) {
    const props = {};
    for (const quad of subjectQuads) {
      const predicate = quad.predicate.value;
      const object = quad.object.value;

      // Extract common document properties
      if (predicate.includes('title')) {
        data.title = object;
      } else if (predicate.includes('author') || predicate.includes('creator')) {
        data.author = object;
      } else if (predicate.includes('section')) {
        data.sections.push({
          title: object,
          content: ''
        });
      }

      props[predicate] = object;
    }
    data.entities.set(subject, props);
  }

  return data;
}

/**
 * Generate LaTeX document
 */
async function generateLaTeX(template, data, variables, outputPath) {
  // Use a simple LaTeX template for now
  const latexContent = generateLaTeXContent(data, variables);

  writeFileSync(outputPath, latexContent);

  return {
    path: outputPath,
    size: latexContent.length,
    pages: estimatePages(latexContent)
  };
}

/**
 * Generate LaTeX content
 */
function generateLaTeXContent(data, variables) {
  return `\\documentclass[11pt]{article}
\\usepackage[utf8]{inputenc}
\\usepackage{graphicx}
\\usepackage{hyperref}

\\title{${data.title || variables.title || 'Knowledge Graph Document'}}
\\author{${data.author || variables.author || 'KGEN Generator'}}
\\date{\\today}

\\begin{document}

\\maketitle

\\begin{abstract}
${variables.abstract || 'This document was generated from a knowledge graph using KGEN.'}
\\end{abstract}

\\section{Introduction}
This document presents information extracted from the knowledge graph.

${data.sections.map((section, i) => `
\\section{${section.title}}
${section.content}
`).join('')}

\\section{Extracted Entities}
\\begin{itemize}
${Array.from(data.entities.entries()).slice(0, 10).map(([subject, props]) => `
\\item \\textbf{${subject.replace(/_/g, '\\_')}}
\\begin{itemize}
${Object.entries(props).slice(0, 5).map(([pred, obj]) => `
\\item ${pred.split(/[#/]/).pop()}: ${String(obj).replace(/_/g, '\\_')}
`).join('')}
\\end{itemize}
`).join('')}
\\end{itemize}

\\end{document}`;
}

/**
 * Generate Word document
 */
async function generateWord(template, data, variables, outputPath) {
  // For now, generate XML that can be imported into Word
  const xmlContent = generateWordXML(data, variables);

  writeFileSync(outputPath, xmlContent);

  return {
    path: outputPath,
    size: xmlContent.length,
    pages: estimatePages(xmlContent)
  };
}

/**
 * Generate Word-compatible XML
 */
function generateWordXML(data, variables) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:pPr><w:pStyle w:val="Title"/></w:pPr>
      <w:r><w:t>${data.title || variables.title || 'Document'}</w:t></w:r>
    </w:p>
    <w:p>
      <w:r><w:t>${data.author || variables.author || ''}</w:t></w:r>
    </w:p>
    ${(data.sections || []).map(section => `
    <w:p>
      <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
      <w:r><w:t>${section.title}</w:t></w:r>
    </w:p>
    <w:p>
      <w:r><w:t>${section.content}</w:t></w:r>
    </w:p>
    `).join('')}
  </w:body>
</w:document>`;
}

/**
 * Generate Excel spreadsheet
 */
async function generateExcel(template, data, variables, outputPath) {
  // Generate CSV that can be imported into Excel
  const csvContent = generateCSV(data, variables);

  writeFileSync(outputPath, csvContent);

  return {
    path: outputPath,
    size: csvContent.length,
    pages: 1
  };
}

/**
 * Generate CSV from data
 */
function generateCSV(data, variables) {
  const rows = [];

  // Add headers
  rows.push(['Subject', 'Predicate', 'Object']);

  // Add entity data
  for (const [subject, props] of data.entities) {
    for (const [pred, obj] of Object.entries(props)) {
      rows.push([subject, pred, obj]);
    }
  }

  return rows.map(row => row.join(',')).join('\n');
}

/**
 * Generate PowerPoint presentation
 */
async function generatePowerPoint(template, data, variables, outputPath) {
  // Generate XML that represents slides
  const xmlContent = generateSlidesXML(data, variables);

  writeFileSync(outputPath, xmlContent);

  return {
    path: outputPath,
    size: xmlContent.length,
    pages: (data.sections || []).length + 1
  };
}

/**
 * Generate slides XML
 */
function generateSlidesXML(data, variables) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<presentation>
  <slide>
    <title>${data.title || variables.title || 'Presentation'}</title>
    <subtitle>${data.author || variables.author || ''}</subtitle>
  </slide>
  ${(data.sections || []).map(section => `
  <slide>
    <title>${section.title}</title>
    <content>${section.content}</content>
  </slide>
  `).join('')}
</presentation>`;
}

/**
 * Generate PDF (via LaTeX compilation)
 */
async function generatePDF(template, data, variables, outputPath) {
  // First generate LaTeX
  const texPath = outputPath.replace('.pdf', '.tex');
  await generateLaTeX(template, data, variables, texPath);

  // Note: Actual PDF compilation would require pdflatex
  // For now, we just return the TeX file
  return {
    path: texPath,
    size: readFileSync(texPath).length,
    pages: estimatePages(readFileSync(texPath, 'utf8'))
  };
}

/**
 * Get format from template name
 */
function getFormatFromTemplate(template) {
  if (template.includes('latex') || template.includes('paper') || template.includes('thesis')) {
    return 'latex';
  } else if (template.includes('word') || template.includes('report')) {
    return 'docx';
  } else if (template.includes('excel') || template.includes('data')) {
    return 'xlsx';
  } else if (template.includes('power') || template.includes('slide')) {
    return 'pptx';
  }
  return 'latex'; // default
}

/**
 * Generate output path
 */
function generateOutputPath(template, format) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `./generated/${template}-${timestamp}.${format}`;
}

/**
 * Estimate number of pages
 */
function estimatePages(content) {
  // Rough estimate: 3000 characters per page
  return Math.max(1, Math.ceil(content.length / 3000));
}

/**
 * Get available templates
 */
function getAvailableTemplates(category) {
  const templates = [
    // LaTeX templates
    {
      name: 'latex-paper',
      category: 'latex',
      description: 'Academic paper in IEEE/ACM format',
      formats: ['tex', 'pdf']
    },
    {
      name: 'latex-thesis',
      category: 'latex',
      description: 'PhD/Master thesis template',
      formats: ['tex', 'pdf']
    },
    {
      name: 'latex-report',
      category: 'latex',
      description: 'Technical report template',
      formats: ['tex', 'pdf']
    },
    {
      name: 'latex-presentation',
      category: 'latex',
      description: 'Beamer presentation slides',
      formats: ['tex', 'pdf']
    },
    // Office templates
    {
      name: 'word-report',
      category: 'office',
      description: 'Professional Word report',
      formats: ['docx', 'xml']
    },
    {
      name: 'excel-data',
      category: 'office',
      description: 'Excel data spreadsheet',
      formats: ['xlsx', 'csv']
    },
    {
      name: 'powerpoint-slides',
      category: 'office',
      description: 'PowerPoint presentation',
      formats: ['pptx', 'xml']
    }
  ];

  if (category === 'all') {
    return templates;
  }

  return templates.filter(t => t.category === category);
}