import { defineCommand } from 'citty';
import { consola } from 'consola';
import * as daemon from '@kgen/gitvan-daemon';

export const daemonCommands = defineCommand({
  meta: {
    name: 'daemon',
    description: 'Daemon management commands'
  },
  subCommands: {
    start: defineCommand({
      meta: {
        name: 'start',
        description: 'Start the GITVAN workflow daemon'
      },
      args: {
        interval: {
          type: 'string',
          description: 'Polling interval in milliseconds',
          default: '1500'
        },
        once: {
          type: 'boolean',
          description: 'Run once and exit',
          default: false
        },
        verbose: {
          type: 'boolean',
          description: 'Enable verbose logging',
          default: false
        },
        dryRun: {
          type: 'boolean',
          description: 'Show what would be executed without running',
          default: false
        }
      },
      async run({ args }) {
        try {
          const intervalMs = Number(args.interval);
          
          if (isNaN(intervalMs) || intervalMs < 100) {
            consola.error('Invalid interval. Must be a number >= 100');
            process.exit(1);
          }
          
          consola.info('Starting GITVAN daemon...');
          consola.info(`Polling interval: ${intervalMs}ms`);
          consola.info(`Dry run: ${args.dryRun}`);
          consola.info(`Verbose: ${args.verbose}`);
          
          // Set up daemon configuration
          await daemon.configure({
            verbose: args.verbose,
            dryRun: args.dryRun,
            intervalMs
          });
          
          if (args.once) {
            consola.info('Running single daemon tick...');
            await daemon.tick();
            consola.success('Daemon tick completed');
          } else {
            consola.info('Daemon started. Press Ctrl+C to stop.');
            
            // Handle graceful shutdown
            process.on('SIGINT', async () => {
              consola.info('\nReceived SIGINT, shutting down gracefully...');
              await daemon.shutdown();
              process.exit(0);
            });
            
            process.on('SIGTERM', async () => {
              consola.info('\nReceived SIGTERM, shutting down gracefully...');
              await daemon.shutdown();
              process.exit(0);
            });
            
            await daemon.loop({ intervalMs });
          }
        } catch (error) {
          consola.error('Daemon failed:', error.message);
          if (args.verbose) {
            consola.error(error.stack);
          }
          process.exit(1);
        }
      }
    }),

    once: defineCommand({
      meta: {
        name: 'once',
        description: 'Run daemon once and exit'
      },
      args: {
        verbose: {
          type: 'boolean',
          description: 'Enable verbose logging',
          default: false
        },
        dryRun: {
          type: 'boolean',
          description: 'Show what would be executed without running',
          default: false
        }
      },
      async run({ args }) {
        try {
          consola.info('Running daemon once...');
          
          await daemon.configure({
            verbose: args.verbose,
            dryRun: args.dryRun
          });
          
          const results = await daemon.tick();
          
          if (results.processed === 0) {
            consola.info('No workflow notes found to process');
          } else {
            consola.success(`Processed ${results.processed} workflow notes`);
            if (results.executed > 0) {
              consola.info(`Executed ${results.executed} actions`);
            }
            if (results.skipped > 0) {
              consola.info(`Skipped ${results.skipped} actions (already executed)`);
            }
            if (results.errors > 0) {
              consola.warn(`Failed ${results.errors} actions`);
            }
          }
        } catch (error) {
          consola.error('Daemon tick failed:', error.message);
          if (args.verbose) {
            consola.error(error.stack);
          }
          process.exit(1);
        }
      }
    })
  }
});
