import { defineCommand } from 'citty';
import { consola } from 'consola';
import * as core from '@kgen/gitvan-core';

export const repoCommands = defineCommand({
  meta: {
    name: 'repo',
    description: 'Repository management commands'
  },
  subCommands: {
    init: defineCommand({
      meta: {
        name: 'init',
        description: 'Initialize GITVAN workflow repository'
      },
      args: {
        dir: {
          type: 'string',
          description: 'Directory to initialize',
          default: process.cwd()
        },
        branch: {
          type: 'string',
          description: 'Default branch name',
          default: 'main'
        },
        signing: {
          type: 'boolean',
          description: 'Require commit signing',
          default: false
        }
      },
      async run({ args }) {
        try {
          await core.configure({
            dir: args.dir,
            defaultBranch: args.branch,
            signing: { require: args.signing },
            notesRef: 'refs/notes/gitvan'
          });
          
          await core.git.init({ dir: args.dir });
          await core.git.configUser('Workflow Bot', 'bot@example.com');
          
          consola.success(`GITVAN repository initialized at ${args.dir}`);
          consola.info(`Default branch: ${args.branch}`);
          consola.info(`Signing required: ${args.signing}`);
        } catch (error) {
          consola.error('Failed to initialize repository:', error.message);
          process.exit(1);
        }
      }
    }),

    verify: defineCommand({
      meta: {
        name: 'verify',
        description: 'Verify repository configuration and state'
      },
      async run() {
        try {
          const status = await core.verifyRepository();
          
          consola.info('Repository verification:');
          consola.info(`✓ Git repository: ${status.isGitRepo}`);
          consola.info(`✓ GITVAN configured: ${status.isConfigured}`);
          consola.info(`✓ Notes ref exists: ${status.notesRefExists}`);
          consola.info(`✓ Workflow patterns: ${status.patternsAvailable}`);
          
          if (status.warnings.length > 0) {
            consola.warn('Warnings:');
            status.warnings.forEach(warning => consola.warn(`  - ${warning}`));
          }
          
          consola.success('Repository verification complete');
        } catch (error) {
          consola.error('Repository verification failed:', error.message);
          process.exit(1);
        }
      }
    }),

    diagnose: defineCommand({
      meta: {
        name: 'diagnose',
        description: 'Diagnose repository issues and show configuration'
      },
      async run() {
        try {
          const config = await core.getConfiguration();
          const diagnostics = await core.diagnoseRepository();
          
          consola.info('GITVAN Configuration:');
          consola.info(`  Directory: ${config.dir}`);
          consola.info(`  Default branch: ${config.defaultBranch}`);
          consola.info(`  Notes ref: ${config.notesRef}`);
          consola.info(`  Signing required: ${config.signing?.require || false}`);
          
          consola.info('\nDiagnostics:');
          diagnostics.checks.forEach(check => {
            const icon = check.passed ? '✓' : '✗';
            consola.info(`  ${icon} ${check.name}: ${check.message}`);
          });
          
          if (diagnostics.suggestions.length > 0) {
            consola.info('\nSuggestions:');
            diagnostics.suggestions.forEach(suggestion => 
              consola.info(`  💡 ${suggestion}`)
            );
          }
        } catch (error) {
          consola.error('Diagnosis failed:', error.message);
          process.exit(1);
        }
      }
    })
  }
});
