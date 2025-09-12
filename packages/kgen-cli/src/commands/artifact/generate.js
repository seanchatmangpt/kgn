/**
 * Artifact Generate Command
 * 
 * Generate byte-for-byte identical artifacts from knowledge graphs.
 * Core deterministic compilation functionality for autonomous agents.
 */

import { defineCommand } from 'citty';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { resolve, dirname, join, basename } from 'path';
import crypto from 'crypto';

import { success, error, output, getDeterministicTimestamp } from '../../utils/output.js';
import { loadKgenConfig, validateTurtleFile, hashContent } from '../../utils/config.js';

export default defineCommand({
  meta: {
    name: 'generate',
    description: 'Generate artifacts from knowledge graph using templates'
  },
  args: {
    graph: {
      type: 'string',
      description: 'Path to TTL/RDF knowledge graph file',
      alias: 'g'
    },
    template: {
      type: 'string', 
      description: 'Template name or path to use for generation',
      alias: 't'
    },
    output: {
      type: 'string',
      description: 'Output directory for generated artifacts',
      alias: 'o'
    },
    variables: {
      type: 'string',
      description: 'JSON string or file path with template variables',
      alias: 'vars'
    },
    attest: {
      type: 'boolean',
      description: 'Generate attestation sidecars (default: true)',
      default: true
    },
    dryRun: {
      type: 'boolean',
      description: 'Preview generation without writing files',
      alias: 'dry'
    },
    format: {
      type: 'string',
      description: 'Output format (json)',
      default: 'json',
      alias: 'f'
    }
  },
  async run({ args }) {
    try {
      // Use fallback approach if dependencies are missing
      if (!args.graph && !args.template) {
        throw new Error('Either --graph or --template is required');
      }

      const outputDir = args.output || './generated';
      const templatePath = args.template ? resolve(args.template) : null;
      
      // Basic context with fallback
      let context = {};
      
      // Load graph context if provided
      if (args.graph && existsSync(args.graph)) {
        const graphContent = readFileSync(args.graph, 'utf8');
        context.graph = {
          content: graphContent,
          hash: crypto.createHash('sha256').update(graphContent).digest('hex'),
          size: graphContent.length,
          path: resolve(args.graph)
        };
      }
      
      // Basic template processing
      let outputPath;
      let contentHash;
      
      if (templatePath && existsSync(templatePath)) {
        const templateContent = readFileSync(templatePath, 'utf8');
        
        // Simple template rendering
        let rendered = templateContent;
        if (context.graph) {
          rendered = rendered.replace(/\{\{\s*graph\s*\}\}/g, JSON.stringify(context.graph, null, 2));
        }
        
        // Create deterministic content
        const deterministicContent = createDeterministicContent(rendered);
        contentHash = crypto.createHash('sha256').update(deterministicContent).digest('hex');
        outputPath = join(outputDir, basename(templatePath) + '.generated');
        
        // Write files unless dry run
        if (!args.dryRun) {
          writeFileSync(outputPath, deterministicContent, 'utf8');
          
          // Generate attestation if requested
          if (args.attest) {
            const attestation = {
              version: '1.0',
              artifact: {
                path: outputPath,
                hash: contentHash,
                size: deterministicContent.length
              },
              generation: {
                timestamp: getDeterministicTimestamp(),
                tool: 'kgen-cli',
                version: '1.0.0',
                template: templatePath,
                graph: args.graph,
                graphHash: context.graph?.hash
              }
            };
            
            const attestPath = outputPath + '.attest.json';
            writeFileSync(attestPath, JSON.stringify(attestation, null, 2), 'utf8');
          }
        }
      } else {
        throw new Error(`Template not found: ${templatePath}`);
      }

      const result = success('artifact:generate', {
        graph: args.graph,
        template: args.template,
        templatePath: templatePath,
        outputPath: outputPath,
        contentHash: contentHash,
        attestationPath: args.attest ? `${outputPath}.attest.json` : null,
        context: Object.keys(context),
        timestamp: getDeterministicTimestamp()
      });
      
      output(result, args.format);
      return result;
      
    } catch (err) {
      const result = error('artifact:generate', 'GENERATION_FAILED', err.message, {
        graph: args.graph,
        template: args.template
      });
      
      output(result, args.format);
      process.exitCode = 1;
      return result;
    }
  }
});

/**
 * Create deterministic content by removing/fixing non-deterministic elements
 */
function createDeterministicContent(content) {
  // Remove or fix timestamps and other non-deterministic elements
  const fixedTimestamp = '2024-01-01T00:00:00.000Z';
  
  return content
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/g, fixedTimestamp)
    .replace(/Generated at: [^\n]+/g, `Generated at: ${fixedTimestamp}`)
    .replace(/\r\n/g, '\n') // Normalize line endings
    .trim() + '\n'; // Ensure consistent trailing newline
}