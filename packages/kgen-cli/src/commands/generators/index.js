/**
 * KGEN Generators CLI Commands
 *
 * Implements the complete generators command suite for KGEN CLI:
 * - kgen generators discover
 * - kgen generators list
 * - kgen generators select
 * - kgen generators execute
 * - kgen generators help
 *
 * All commands provide JSON output for autonomous agent consumption.
 */

import { defineCommand } from 'citty';
import { GeneratorManager } from '../../generators/index.js';

/**
 * Main generators command with subcommands
 */
export default defineCommand({
  meta: {
    name: 'generators',
    description: 'KGEN generator discovery, selection, and execution system'
  },
  args: {
    templatesDir: {
      type: 'string',
      description: 'Templates directory path',
      alias: 't',
      default: './templates'
    },
    format: {
      type: 'string',
      description: 'Output format (json|table)',
      alias: 'f',
      default: 'json'
    },
    verbose: {
      type: 'boolean',
      description: 'Enable verbose output',
      alias: 'v',
      default: false
    }
  },
  subCommands: {
    discover: defineCommand({
      meta: {
        name: 'discover',
        description: 'Discover available generators in templates directory'
      },
      args: {
        cached: {
          type: 'boolean',
          description: 'Use cached results if available',
          default: true
        },
        ontology: {
          type: 'string',
          description: 'Filter by ontology dependency',
          alias: 'o'
        },
        capability: {
          type: 'string',
          description: 'Filter by capability',
          alias: 'c'
        },
        maxComplexity: {
          type: 'string',
          description: 'Maximum complexity level (low|medium|high)',
          alias: 'm'
        },
        verifyIntegrity: {
          type: 'boolean',
          description: 'Verify generator integrity',
          default: false
        },
        nested: {
          type: 'boolean',
          description: 'Include nested generators',
          default: true
        }
      },
      async run({ args, parent }) {
        const parentArgs = parent?.args || {};
        const manager = new GeneratorManager({
          templatesDir: parentArgs.templatesDir || "./templates",
          verbose: parentArgs.verbose || false
        });

        const result = await manager.discover({
          cached: args.cached,
          ontology: args.ontology,
          capability: args.capability,
          maxComplexity: args.maxComplexity,
          verifyIntegrity: args.verifyIntegrity,
          verbose: parentArgs.verbose || false
        });

        if ((parentArgs.format || "json") === "json") {
          console.log(JSON.stringify(result, null, 2));
        } else {
          // Table format output
          if (result.success && result.data.generators) {
            console.table(result.data.generators.map(g => ({
              Name: g.name,
              Description: g.description || 'No description',
              Version: g.version || 'N/A'
            })));
          } else {
            console.log(JSON.stringify(result, null, 2));
          }
        }

        return result;
      }
    }),

    list: defineCommand({
      meta: {
        name: 'list',
        description: 'List generators with filtering and sorting options'
      },
      args: {
        detailed: {
          type: 'boolean',
          description: 'Show detailed generator information',
          alias: 'd',
          default: false
        },
        minimal: {
          type: 'boolean',
          description: 'Show only generator names',
          default: false
        },
        ontology: {
          type: 'string',
          description: 'Filter by ontology dependency',
          alias: 'o'
        },
        capability: {
          type: 'string',
          description: 'Filter by capability',
          alias: 'c'
        },
        search: {
          type: 'string',
          description: 'Search generators by name or description',
          alias: 's'
        },
        sort: {
          type: 'string',
          description: 'Sort by: name|version|modified|size',
          default: 'name'
        },
        limit: {
          type: 'number',
          description: 'Limit number of results',
          alias: 'l'
        },
        offset: {
          type: 'number',
          description: 'Skip number of results',
          default: 0
        }
      },
      async run({ args, parent }) {
        const parentArgs = parent?.args || {};
        const manager = new GeneratorManager({
          templatesDir: parentArgs.templatesDir || "./templates",
          verbose: parentArgs.verbose || false
        });

        const result = await manager.list({
          verbose: args.detailed,
          ontology: args.ontology,
          capability: args.capability,
          search: args.search,
          sort: args.sort,
          limit: args.limit,
          offset: args.offset
        });

        if ((parentArgs.format || "json") === "json") {
          console.log(JSON.stringify(result, null, 2));
        } else if (args.minimal && result.success) {
          // Minimal output - just names
          result.data.generators.forEach(g => console.log(g.name));
        } else {
          // Table format
          if (result.success && result.data.generators) {
            const tableData = result.data.generators.map(g => ({
              Name: g.name,
              Description: (g.description || 'No description').substring(0, 50),
              Version: g.version || 'N/A',
              Ontologies: (g.ontologies || []).join(', ') || 'None',
              Capabilities: (g.capabilities || []).join(', ') || 'None'
            }));
            console.table(tableData);
          } else {
            console.log(JSON.stringify(result, null, 2));
          }
        }

        return result;
      }
    }),

    select: defineCommand({
      meta: {
        name: 'select',
        description: 'Select generator with intelligent matching'
      },
      args: {
        generator: {
          type: 'positional',
          description: 'Generator name or selection criteria',
          required: false
        },
        interactive: {
          type: 'boolean',
          description: 'Interactive selection mode',
          alias: 'i',
          default: false
        },
        ontology: {
          type: 'string',
          description: 'Filter by ontology requirement',
          alias: 'o'
        },
        capability: {
          type: 'string',
          description: 'Filter by capability requirement',
          alias: 'c'
        },
        contextAware: {
          type: 'boolean',
          description: 'Enable context-aware recommendations',
          default: true
        },
        autoSelectBest: {
          type: 'boolean',
          description: 'Auto-select best match when ambiguous',
          default: false
        },
        maxComplexity: {
          type: 'string',
          description: 'Maximum complexity level',
          alias: 'm'
        },
        minVersion: {
          type: 'string',
          description: 'Minimum version requirement'
        }
      },
      async run({ args, parent }) {
        const parentArgs = parent?.args || {};
        const manager = new GeneratorManager({
          templatesDir: parentArgs.templatesDir || "./templates",
          verbose: parentArgs.verbose || false
        });

        let criteria = args.generator;

        // Build complex criteria object if needed
        if (!criteria || args.interactive || args.ontology || args.capability) {
          criteria = {
            name: args.generator,
            interactive: args.interactive || !args.generator,
            ontology: args.ontology,
            capability: args.capability,
            maxComplexity: args.maxComplexity,
            minVersion: args.minVersion,
            contextAware: args.contextAware
          };
        }

        const result = await manager.select(criteria, {
          autoSelectBest: args.autoSelectBest
        });

        console.log(JSON.stringify(result, null, 2));
        return result;
      }
    }),

    execute: defineCommand({
      meta: {
        name: 'execute',
        description: 'Execute generator with variables'
      },
      args: {
        generator: {
          type: 'positional',
          description: 'Generator name to execute',
          required: true
        },
        variablesFile: {
          type: 'string',
          description: 'JSON file containing variables',
          alias: 'f'
        },
        variablesJson: {
          type: 'string',
          description: 'JSON string with variables',
          alias: 'j'
        },
        outputDir: {
          type: 'string',
          description: 'Output directory for generated files',
          alias: 'o',
          default: process.cwd()
        },
        dryRun: {
          type: 'boolean',
          description: 'Preview without creating files',
          alias: 'n',
          default: false
        },
        force: {
          type: 'boolean',
          description: 'Overwrite existing files',
          default: false
        },
        atomic: {
          type: 'boolean',
          description: 'Use atomic operations with rollback',
          default: true
        },
        hooks: {
          type: 'boolean',
          description: 'Enable pre/post generation hooks',
          default: false
        },
        parallel: {
          type: 'boolean',
          description: 'Enable parallel template processing',
          alias: 'p',
          default: false
        },
        storeCas: {
          type: 'boolean',
          description: 'Store artifacts in content-addressed storage',
          default: false
        },
        deterministic: {
          type: 'boolean',
          description: 'Enable deterministic mode',
          default: true
        },
        metrics: {
          type: 'boolean',
          description: 'Include performance metrics',
          default: false
        }
      },
      async run({ args, parent }) {
        const parentArgs = parent?.args || {};
        const manager = new GeneratorManager({
          templatesDir: parentArgs.templatesDir || "./templates",
          verbose: parentArgs.verbose || false,
          deterministic: args.deterministic,
          atomic: args.atomic
        });

        // Extract direct variable arguments (not internal options)
        const internalOptions = new Set([
          'generator', 'variablesFile', 'variablesJson', 'outputDir', 'dryRun',
          'force', 'atomic', 'hooks', 'parallel', 'storeCas', 'deterministic', 'metrics'
        ]);

        const directVariables = {};
        for (const [key, value] of Object.entries(args)) {
          if (!internalOptions.has(key)) {
            directVariables[key] = value;
          }
        }

        const result = await manager.execute(args.generator, {
          ...directVariables,
          variablesFile: args.variablesFile,
          variablesJson: args.variablesJson,
          outputDir: args.outputDir,
          dryRun: args.dryRun,
          force: args.force,
          hooks: args.hooks,
          parallel: args.parallel,
          storeCas: args.storeCas,
          metrics: args.metrics
        });

        console.log(JSON.stringify(result, null, 2));
        return result;
      }
    }),

    help: defineCommand({
      meta: {
        name: 'help',
        description: 'Get help and documentation for generators'
      },
      args: {
        generator: {
          type: 'positional',
          description: 'Generator name for specific help',
          required: false
        },
        interactive: {
          type: 'boolean',
          description: 'Interactive help browser',
          alias: 'i',
          default: false
        },
        search: {
          type: 'string',
          description: 'Search help content',
          alias: 's'
        },
        contextAware: {
          type: 'boolean',
          description: 'Show context-aware recommendations',
          default: false
        },
        focus: {
          type: 'string',
          description: 'Focus on specific aspect (variables|templates|examples|ontologies|capabilities)'
        },
        examples: {
          type: 'boolean',
          description: 'Show detailed examples',
          default: false
        },
        lang: {
          type: 'string',
          description: 'Language for help content',
          default: 'en'
        },
        export: {
          type: 'string',
          description: 'Export format (markdown|html|json)'
        },
        output: {
          type: 'string',
          description: 'Output directory for exported docs'
        }
      },
      async run({ args, parent }) {
        const parentArgs = parent?.args || {};
        const manager = new GeneratorManager({
          templatesDir: parentArgs.templatesDir || "./templates",
          verbose: parentArgs.verbose || false
        });

        let result;

        if (args.search) {
          // Search help content
          result = await manager.searchHelp(args.search, {
            language: args.lang
          });
        } else if (args.contextAware) {
          // Context-aware help
          result = await manager.getContextualHelp({
            language: args.lang
          });
        } else if (args.export) {
          // Export documentation
          result = await manager.help.exportDocumentation({
            format: args.export,
            outputDir: args.output || './docs',
            language: args.lang
          });
        } else {
          // General or generator-specific help
          result = await manager.help(args.generator, {
            language: args.lang,
            interactive: args.interactive,
            focus: args.focus,
            examples: args.examples,
            verbose: parentArgs.verbose || false
          });
        }

        console.log(JSON.stringify(result, null, 2));
        return result;
      }
    })
  },

  async run({ args }) {
    // Default action - show general help
    const manager = new GeneratorManager({
      templatesDir: args.templatesDir,
      verbose: args.verbose
    });

    const result = await manager.help(null, {
      interactive: false,
      verbose: args.verbose
    });

    console.log(JSON.stringify(result, null, 2));
    return result;
  }
});