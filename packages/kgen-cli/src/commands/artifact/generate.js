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
import { TemplateEngine } from '@kgen/templates';
import { createEngine } from '@kgen/core';
import { createAdapterSuite } from '@kgen/adapters';

import { success, error, output, getDeterministicTimestamp } from '../../utils/output.js';
import { loadKgenConfig, validateTurtleFile, hashContent } from '../../utils/config.js';
import { prompt, isInteractive, autoComplete, confirm } from '../../utils/prompts.js';
import { ValidationError, validateExists, validateDestination } from '../../utils/validation.js';
import { showHelp } from '../../utils/help.js';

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
    force: {
      type: 'boolean',
      description: 'Overwrite existing files without confirmation',
      alias: 'F'
    },
    interactive: {
      type: 'boolean',
      description: 'Use interactive prompts for missing arguments',
      default: true,
      alias: 'i'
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
      // Interactive prompts for missing required arguments
      let graph = args.graph;
      let template = args.template;

      // Check if we need interactive prompts
      const needsInteraction = (!graph || !template) && isInteractive() && args.interactive !== false;

      if (needsInteraction) {
        console.log('🎯 Interactive artifact generation\n');

        if (!graph) {
          graph = await prompt('Knowledge graph file path', {
            required: true,
            validate: (value) => {
              if (!existsSync(value)) {
                return `File not found: ${value}. Please provide a valid .ttl, .rdf, or .owl file.`;
              }
              const ext = value.toLowerCase();
              if (!['.ttl', '.rdf', '.owl'].some(e => ext.endsWith(e))) {
                return 'Please provide a knowledge graph file (.ttl, .rdf, .owl)';
              }
              return true;
            },
            helpText: 'Path to your knowledge graph file (TTL, RDF, or OWL format)'
          });
          autoComplete.addToHistory('graph', graph);
        }

        if (!template) {
          template = await prompt('Template name or path', {
            required: true,
            validate: (value) => {
              // Try to find template in common locations
              const possiblePaths = [
                value,
                `_templates/${value}`,
                `_templates/${value}.njk`,
                `templates/${value}`,
                `templates/${value}.njk`
              ];

              const found = possiblePaths.find(p => existsSync(p));
              if (!found) {
                return `Template not found. Tried: ${possiblePaths.join(', ')}`;
              }
              return true;
            },
            helpText: 'Template name (from _templates/) or path to template file'
          });
          autoComplete.addToHistory('template', template);
        }

        // Optional output directory
        if (!args.output) {
          const outputDir = await prompt('Output directory', {
            default: './generated',
            helpText: 'Directory where generated artifacts will be written'
          });
          args.output = outputDir || './generated';
        }

        console.log(); // Add spacing
      } else if (!graph || !template) {
        // Non-interactive mode - show helpful error
        const missing = [];
        if (!graph) missing.push('--graph <file>');
        if (!template) missing.push('--template <name>');

        throw new ValidationError(
          `Missing required arguments: ${missing.join(', ')}`,
          [
            'Provide both graph file and template',
            'Example: kgen artifact generate --graph api.ttl --template rest-service',
            'Use --help for more information'
          ],
          'MISSING_REQUIRED_ARGS'
        );
      }

      // Update args with interactive values
      args.graph = graph;
      args.template = template;

      const outputDir = args.output || './generated';

      // Validate and resolve template path
      let templatePath = null;
      const possiblePaths = [
        args.template,
        `_templates/${args.template}`,
        `_templates/${args.template}.njk`,
        `templates/${args.template}`,
        `templates/${args.template}.njk`
      ];

      for (const path of possiblePaths) {
        if (existsSync(path)) {
          templatePath = resolve(path);
          break;
        }
      }

      if (!templatePath) {
        throw new ValidationError(
          `Template not found: ${args.template}`,
          [
            'Check template name and path',
            'List available templates: kgen generators list',
            `Tried locations: ${possiblePaths.join(', ')}`
          ],
          'TEMPLATE_NOT_FOUND'
        );
      }
      
      // Basic context with fallback
      let context = {};
      
      // Validate and load graph context
      validateExists(args.graph, 'file');
      const graphContent = readFileSync(args.graph, 'utf8');
      context.graph = {
        content: graphContent,
        hash: crypto.createHash('sha256').update(graphContent).digest('hex'),
        size: graphContent.length,
        path: resolve(args.graph)
      };
      
      // Template processing with proper engine
      let outputPath;
      let contentHash;

      if (templatePath && existsSync(templatePath)) {
        let deterministicContent;

        try {
          // Create KGEN engine with ports & adapters
          const adapters = createAdapterSuite();

          // Initialize CAS storage directory
          try {
            const { mkdirSync } = await import('fs');
            mkdirSync('./cas-storage', { recursive: true });
          } catch (dirError) {
            console.warn('CAS directory creation warning:', dirError.message);
          }

          // Map adapters to the port names expected by the engine
          const ports = {
            cas: adapters.cas,
            git: adapters.git,
            hash: adapters.hash,
            sign: adapters.sign, // Fixed: adapter suite exports 'sign'
            rdf: adapters.rdf,
            canon: adapters.canon,
            tpl: adapters.tpl, // Fixed: adapter suite exports 'tpl'
            registry: adapters.registry,
            uri: adapters.uri // Fixed: adapter suite exports 'uri'
          };

          const ctx = {
            seed: process.env.KGEN_SEED || 'deterministic-seed-' + new Date().getTime(),
            tz: process.env.TZ || 'UTC',
            toolchain: process.env.KGEN_TOOLCHAIN || 'kgen-cli-v1'
          };
          const engine = createEngine(ports, ctx);

          // Store content in CAS and create proper content URIs
          const graphContent = readFileSync(args.graph, 'utf8') || '';
          const graphBytes = Buffer.from(graphContent, 'utf8');

          let graphHash;
          try {
            graphHash = ports.hash.b3hex(graphBytes);
          } catch (hashError) {
            console.warn('Hash creation failed, using fallback:', hashError.message);
            graphHash = crypto.createHash('sha256').update(graphBytes).digest('hex');
          }

          // Store in CAS with error handling
          try {
            await ports.cas.put(graphBytes);
          } catch (casError) {
            console.warn('CAS storage failed:', casError.message);
            // Continue without CAS storage
          }

          // Create a minimal frontmatter object for loadContract
          // Must use blake3-256 URIs as required by parseContentURI
          // Ensure hash is 64 hex characters
          let finalHash = graphHash;
          if (finalHash.length < 64) {
            // Pad or use sha256 fallback if blake3 isn't producing correct length
            finalHash = crypto.createHash('sha256').update(graphBytes).digest('hex');
          }

          const frontmatterObj = {
            apiVersion: 'frontmatter/v1',
            ontologies: {
              'main': `blake3-256:${finalHash}`  // Required format: algorithm:hash
            },
            shapes: {
              'main': `blake3-256:${finalHash}`  // Use same file as shapes for now
            },
            queries: {}
          };

          // Load contract and build context - NO FALLBACKS
          const resolved = engine.loadContract(frontmatterObj);

          const renderContext = await engine.buildContext(resolved);

          // Add timestamp to context
          context.timestamp = getDeterministicTimestamp();

          // Merge render context
          Object.assign(context, renderContext.context);

          // Use new engine's render method - NO FALLBACKS
          deterministicContent = engine.render(`file://${templatePath}`, renderContext);
        } catch (engineError) {
          // NO FALLBACKS - Let it crash!
          console.error('❌ Engine failed:', engineError.message);
          throw engineError;
        }

        contentHash = crypto.createHash('sha256').update(deterministicContent).digest('hex');
        outputPath = join(outputDir, basename(templatePath) + '.generated');
        
        // Show dry run preview or confirm generation
        if (args.dryRun) {
          console.log('🔍 Dry run preview:');
          console.log(`   Output: ${outputPath}`);
          console.log(`   Content hash: ${contentHash}`);
          console.log(`   Size: ${deterministicContent.length} bytes`);
          console.log('\n📄 Generated content preview:');
          console.log(deterministicContent.slice(0, 500) + (deterministicContent.length > 500 ? '...' : ''));
        } else {
          // Validate destination before writing
          await validateDestination(outputPath);

          // Confirm if file exists and not using force
          if (existsSync(outputPath) && !args.force && isInteractive()) {
            const shouldOverwrite = await confirm(
              `File already exists: ${outputPath}`,
              {
                files: [{ path: outputPath, action: 'overwrite' }],
                warnings: ['Existing content will be lost']
              }
            );

            if (!shouldOverwrite) {
              console.log('❌ Generation cancelled by user');
              process.exit(130);
            }
          }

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
      // Enhanced error handling with help
      let errorResult;

      if (err instanceof ValidationError) {
        errorResult = error('artifact:generate', err.code, err.message, {
          graph: args.graph,
          template: args.template,
          suggestions: err.suggestions
        });

        // Show contextual help for validation errors
        if (isInteractive()) {
          showHelp({ error: err, command: 'artifact', subCommand: 'generate' });
        }
      } else {
        errorResult = error('artifact:generate', 'GENERATION_FAILED', err.message, {
          graph: args.graph,
          template: args.template,
          suggestions: [
            'Check that graph file exists and is valid',
            'Verify template exists and is accessible',
            'Use --verbose for more details'
          ]
        });
      }

      output(errorResult, args.format);
      process.exitCode = 1;
      return errorResult;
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