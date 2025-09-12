/**
 * Cache command group - Content-addressed storage operations
 * Commands: kgen cache gc|stats|show
 */

import { defineCommand } from 'citty';
import { success, output } from '../../utils/output.js';

import gcCommand from './gc.js';
import statsCommand from './stats.js';
import showCommand from './show.js';

export default defineCommand({
  meta: {
    name: 'cache',
    description: 'Manage content-addressed cache'
  },
  subCommands: {
    gc: gcCommand,
    stats: statsCommand,
    show: showCommand
  },
  async run({ args }) {
    const result = success('cache:help', {
      tool: 'cache',
      description: 'Manage content-addressed cache',
      verbs: [
        {
          name: 'gc',
          description: 'Garbage collect unused cache entries',
          usage: 'kgen cache gc [--maxAge 30d] [--dryRun]'
        },
        {
          name: 'stats',
          description: 'Show cache statistics and usage',
          usage: 'kgen cache stats [--detailed]'
        },
        {
          name: 'show',
          description: 'Show specific cache entry details',
          usage: 'kgen cache show <cache-key>'
        }
      ]
    });
    
    output(result, args.format);
    return result;
  }
});