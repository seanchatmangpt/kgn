import { defineCommand, runMain } from 'citty';
import { consola } from 'consola';
import { repoCommands } from './commands/repo.js';
import { recipeCommands } from './commands/recipe.js';
import { cookbookCommands } from './commands/cookbook.js';
import { daemonCommands } from './commands/daemon.js';
import { llmCommands } from './commands/llm.js';

// Store CLI structure in memory for coordination
if (typeof global !== 'undefined') {
  global.gitvanCliStructure = {
    commands: ['repo', 'recipe', 'cookbook', 'daemon', 'llm'],
    subcommands: {
      repo: ['init', 'verify', 'diagnose'],
      recipe: ['add', 'list', 'run'],
      cookbook: ['install'],
      daemon: ['start', 'once'],
      llm: ['call']
    }
  };
}

const main = defineCommand({
  meta: {
    name: 'gitvan',
    description: 'Git-native workflow patterns (van der Aalst 43 patterns)',
    version: '1.0.0'
  },
  subCommands: {
    repo: repoCommands,
    recipe: recipeCommands,
    cookbook: cookbookCommands,
    daemon: daemonCommands,
    llm: llmCommands
  },
  setup() {
    consola.info('GITVAN - Git-native workflow patterns');
  }
});

runMain(main);
