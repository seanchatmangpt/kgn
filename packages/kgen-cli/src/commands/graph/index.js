/**
 * Graph command group - Knowledge graph operations
 * Commands: kgen graph hash|diff|index
 */

import { defineCommand } from 'citty';
import { success, output } from '../../utils/output.js';

import hashCommand from './hash.js';
import diffCommand from './diff.js';
import indexCommand from './indexCmd.js';

export default defineCommand({
  meta: {
    name: 'graph',
    description: 'Knowledge graph operations (hash, diff, index)'
  },
  subCommands: {
    hash: hashCommand,
    diff: diffCommand,
    index: indexCommand
  },
  async run({ args }) {
    // Default help for graph tool - JSON output
    const result = success('graph:help', {
      tool: 'graph',
      description: 'Knowledge graph operations (hash, diff, index)',
      verbs: [
        {
          name: 'hash',
          description: 'Generate canonical CID hash of a knowledge graph',
          usage: 'kgen graph hash <file.ttl> [options]'
        },
        {
          name: 'diff',
          description: 'Compare two knowledge graphs and show differences',
          usage: 'kgen graph diff <file1.ttl> <file2.ttl> [options]'
        },
        {
          name: 'index',
          description: 'Index knowledge graph for fast querying',
          usage: 'kgen graph index <file.ttl> [options]'
        }
      ]
    });

    output(result, args.format);
    return result;
  }
});