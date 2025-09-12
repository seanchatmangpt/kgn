/**
 * Validate command group - Validation operations
 * Commands: kgen validate graph|artifacts
 */

import { defineCommand } from 'citty';
import { success, output } from '../../utils/output.js';

import graphCommand from './graph.js';
import artifactsCommand from './artifacts.js';

export default defineCommand({
  meta: {
    name: 'validate',
    description: 'Validate graphs, artifacts, and compliance'
  },
  subCommands: {
    graph: graphCommand,
    artifacts: artifactsCommand
  },
  async run({ args }) {
    // Default help for validate tool - JSON output
    const result = success('validate:help', {
      tool: 'validate',
      description: 'Validate graphs, artifacts, and compliance',
      verbs: [
        {
          name: 'graph',
          description: 'Validate RDF graphs for syntax and semantics',
          usage: 'kgen validate graph <file.ttl> [options]'
        },
        {
          name: 'artifacts',
          description: 'Validate generated artifacts against schemas',
          usage: 'kgen validate artifacts <directory> [options]'
        }
      ]
    });

    output(result, args.format);
    return result;
  }
});