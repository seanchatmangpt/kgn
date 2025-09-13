/**
 * KGEN CLI Main Entry Point
 * 
 * Defines the citty command structure with noun-verb pattern:
 * kgen <tool> <verb> [options]
 * 
 * All commands output JSON for autonomous agent consumption.
 */

import { defineCommand, runMain } from 'citty';

// Import command groups
import artifactCommands from './commands/artifact/index.js';
import graphCommands from './commands/graph/index.js';
import projectCommands from './commands/project/index.js';
import validateCommands from './commands/validate/index.js';
import cacheCommands from './commands/cache/index.js';
import initCommand from './commands/init.js';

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
      description: 'Output format (json|yaml)',
      default: 'json',
      alias: 'f'
    }
  },
  subCommands: {
    artifact: artifactCommands,
    graph: graphCommands,
    project: projectCommands,
    validate: validateCommands,
    cache: cacheCommands,
    init: initCommand
  },
  async run({ args }) {
    // Global help output in JSON format
    const result = {
      success: true,
      operation: 'help',
      data: {
        name: 'kgen',
        version: '1.0.0',
        description: 'Knowledge Graph to Artifact Compilation Tool for Autonomous Agents',
        tools: [
          {
            name: 'artifact',
            description: 'Generate, validate, and explain artifacts from knowledge graphs',
            verbs: ['generate', 'drift', 'explain']
          },
          {
            name: 'graph',
            description: 'Process and analyze knowledge graphs',
            verbs: ['hash', 'diff', 'index']
          },
          {
            name: 'project',
            description: 'Project lifecycle management',
            verbs: ['lock']
          },
          {
            name: 'validate',
            description: 'Validate graphs, artifacts, and compliance',
            verbs: ['graph', 'artifacts']
          },
          {
            name: 'cache',
            description: 'Manage content-addressed cache',
            verbs: ['gc', 'stats', 'show']
          }
        ],
        usage: 'kgen <tool> <verb> [options]',
        examples: [
          'kgen artifact generate --graph api-model.ttl --template api-service',
          'kgen graph hash knowledge.ttl',
          'kgen artifact drift --check dist/',
          'kgen cache gc --maxAge 30d'
        ]
      },
      timestamp: new Date().toISOString()
    };

    console.log(JSON.stringify(result, null, 2));
    return result;
  }
});

// Export the main command and run it if called directly
export { main };

// Auto-run when executed directly
runMain(main);