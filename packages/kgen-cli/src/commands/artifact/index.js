/**
 * Artifact Command Group
 * 
 * Commands for generating, validating, and explaining artifacts from knowledge graphs.
 */

import { defineCommand } from 'citty';
import { success, output } from '../../utils/output.js';

import generateCommand from './generate.js';
import driftCommand from './drift.js';
import explainCommand from './explain.js';

export default defineCommand({
  meta: {
    name: 'artifact',
    description: 'Generate, validate, and explain artifacts from knowledge graphs'
  },
  subCommands: {
    generate: generateCommand,
    drift: driftCommand,
    explain: explainCommand
  },
  async run({ args }) {
    // Default help for artifact tool
    const result = success('artifact:help', {
      tool: 'artifact',
      description: 'Generate, validate, and explain artifacts from knowledge graphs',
      verbs: [
        {
          name: 'generate',
          description: 'Generate artifacts from knowledge graph using templates',
          usage: 'kgen artifact generate --graph <file> --template <name> [options]'
        },
        {
          name: 'drift',
          description: 'Check for drift between expected and actual artifacts',
          usage: 'kgen artifact drift --directory <path> [options]'
        },
        {
          name: 'explain',
          description: 'Explain provenance and generation details of an artifact',
          usage: 'kgen artifact explain --artifact <path> [options]'
        }
      ]
    });

    output(result, args.format);
    return result;
  }
});