/**
 * KGEN CLI Main Entry Point - Enhanced Interactive Version
 *
 * Defines the citty command structure with noun-verb pattern:
 * kgen <tool> <verb> [options]
 *
 * Features:
 * - Interactive prompts for missing arguments
 * - Context-sensitive help system
 * - Rich error reporting with recovery suggestions
 * - Autocomplete support
 * - JSON output for autonomous agent consumption
 */

import { defineCommand, runMain } from 'citty';
import { isInteractive } from './utils/prompts.js';
import { showHelp, helpSystem } from './utils/help.js';
import { installCompletions } from './utils/autocomplete.js';

// Import command groups
import artifactCommands from './commands/artifact/index.js';
import graphCommands from './commands/graph/index.js';
import projectCommands from './commands/project/index.js';
import validateCommands from './commands/validate/index.js';
import cacheCommands from './commands/cache/index.js';
import initCommand from './commands/init.js';
import templateCommand from './commands/template.js';
import determinismCommand from './commands/determinism.js';
import gitAnchorCommand from './commands/git-anchor.js';
import ingestCommand from './commands/ingest.js';

const main = defineCommand({
  meta: {
    name: 'kgen',
    version: '1.0.0',
    description: 'Knowledge Graph to Artifact Compilation Tool for Autonomous Agents'
  },
  args: {
    config: {
      type: 'string',
      description: 'Path to kgen.config.js file',
      alias: 'c'
    },
    verbose: {
      type: 'boolean',
      description: 'Enable verbose output for debugging',
      alias: 'v'
    },
    format: {
      type: 'string',
      description: 'Output format (json|yaml|text)',
      default: 'auto',
      alias: 'f'
    },
    interactive: {
      type: 'boolean',
      description: 'Force interactive mode on/off',
      alias: 'i'
    }
  },
  subCommands: {
    artifact: artifactCommands,
    graph: graphCommands,
    project: projectCommands,
    validate: validateCommands,
    cache: cacheCommands,
    init: initCommand,
    template: templateCommand,
    determinism: determinismCommand,
    'git-anchor': gitAnchorCommand,
    ingest: ingestCommand,
    completion: defineCommand({
      meta: {
        name: 'completion',
        description: 'Install shell completion support'
      },
      subCommands: {
        install: defineCommand({
          meta: {
            name: 'install',
            description: 'Install shell completions'
          },
          args: {
            shell: {
              type: 'string',
              description: 'Shell type (bash|zsh)',
              default: 'bash'
            }
          },
          async run({ args }) {
            const installPath = await installCompletions(args.shell);
            return {
              success: true,
              operation: 'completion:install',
              data: {
                shell: args.shell,
                installPath,
                instructions: `Add to your ${args.shell} config and restart shell`
              }
            };
          }
        })
      }
    })
  },
  async run({ args }) {
    // Enhanced global help with interactive features
    const shouldUseJson = args.format === 'json' || (!isInteractive() && args.format === 'auto');

    if (!shouldUseJson) {
      // Show rich interactive help
      return helpSystem.showGlobalHelp({ format: 'text' });
    } else {
      // JSON output for automation and non-interactive mode
      const result = {
        success: true,
        operation: 'help',
        data: {
          name: 'kgen',
          version: '1.0.0',
          description: 'Knowledge Graph to Artifact Compilation Tool for Autonomous Agents',
          features: [
            'Interactive prompts for missing arguments',
            'Context-sensitive help system',
            'Rich error reporting with recovery suggestions',
            'Shell autocomplete support',
            'Deterministic artifact generation',
            'JSON output for autonomous agents'
          ],
          tools: [
            {
              name: 'artifact',
              description: 'Generate, validate, and explain artifacts from knowledge graphs',
              verbs: ['generate', 'drift', 'explain'],
              interactive: true
            },
            {
              name: 'graph',
              description: 'Process and analyze knowledge graphs',
              verbs: ['hash', 'diff', 'index'],
              interactive: false
            },
            {
              name: 'project',
              description: 'Project lifecycle management',
              verbs: ['lock'],
              interactive: false
            },
            {
              name: 'validate',
              description: 'Validate graphs, artifacts, and compliance',
              verbs: ['graph', 'artifacts'],
              interactive: false
            },
            {
              name: 'cache',
              description: 'Manage content-addressed cache',
              verbs: ['gc', 'stats', 'show'],
              interactive: false
            },
            {
              name: 'template',
              description: 'Render templates with deterministic output',
              verbs: ['render', 'analyze', 'verify'],
              interactive: false
            },
            {
              name: 'determinism',
              description: 'Create and verify determinism proofs',
              verbs: ['create', 'verify', 'compare'],
              interactive: false
            },
            {
              name: 'git-anchor',
              description: 'Git-based provenance anchoring',
              verbs: ['create', 'verify', 'list'],
              interactive: false
            },
            {
              name: 'ingest',
              description: 'Universal data ingestion pipeline',
              verbs: ['run', 'map', 'validate'],
              interactive: false
            },
            {
              name: 'completion',
              description: 'Install shell completion support',
              verbs: ['install'],
              interactive: false
            }
          ],
          usage: 'kgen <tool> <verb> [options]',
          quickStart: [
            {
              title: 'Initialize new project',
              command: 'kgen init',
              description: 'Set up KGEN project structure'
            },
            {
              title: 'Run ingestion pipeline',
              command: 'kgen ingest run manifest.json',
              description: 'Transform data to RDF with AI'
            },
            {
              title: 'Generate artifacts',
              command: 'kgen artifact generate --graph data.ttl',
              description: 'Generate code from knowledge graph'
            },
            {
              title: 'Validate knowledge graph',
              command: 'kgen validate graph data.ttl --shacl shapes.ttl',
              description: 'Ensure data quality with SHACL'
            }
          ],
          examples: [
            'kgen artifact generate --graph api-model.ttl --template api-service',
            'kgen ingest run manifest.json --source data.csv --deterministic',
            'kgen validate graph ontology.ttl --shacl shapes.ttl',
            'kgen determinism create ./output --proof proof.json',
            'kgen git-anchor create proof.json',
            'kgen completion install --shell bash'
          ],
          tips: [
            'Use interactive mode by omitting required arguments',
            'Add --help to any command for specific guidance',
            'Enable shell completion: kgen completion install',
            'Use --format json for automation scripts'
          ]
        },
        timestamp: new Date().toISOString()
      };

      console.log(JSON.stringify(result, null, 2));
      return result;
    }
  }
});

// Export the main command and run it if called directly
export { main };

// Auto-run when executed directly
runMain(main);