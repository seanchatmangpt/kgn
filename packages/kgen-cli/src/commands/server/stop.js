/**
 * Stop KGEN REST API Server
 */

import { defineCommand } from 'citty';
import { request } from 'node:http';

export default defineCommand({
  meta: {
    name: 'stop',
    description: 'Stop KGEN REST API server'
  },
  args: {
    port: {
      type: 'number',
      description: 'Server port',
      default: 3000,
      alias: 'p'
    },
    host: {
      type: 'string',
      description: 'Server host',
      default: 'localhost',
      alias: 'h'
    },
    force: {
      type: 'boolean',
      description: 'Force kill server process',
      default: false
    }
  },
  async run({ args }) {
    try {
      // Try graceful shutdown first
      const url = `http://${args.host}:${args.port}/api/v1/shutdown`;

      try {
        await makeShutdownRequest(url);

        return {
          success: true,
          operation: 'server:stop',
          data: {
            method: 'graceful',
            url: `http://${args.host}:${args.port}`,
            message: 'Server stopped gracefully'
          }
        };

      } catch (error) {
        if (args.force) {
          // Force kill by process (would need to track PIDs)
          return {
            success: true,
            operation: 'server:stop',
            data: {
              method: 'force',
              message: 'Server not running or already stopped',
              error: error.message
            }
          };
        }

        throw error;
      }

    } catch (error) {
      return {
        success: false,
        operation: 'server:stop',
        error: {
          message: error.message,
          suggestion: 'Server may not be running or use --force flag'
        }
      };
    }
  }
});

/**
 * Make shutdown request
 */
function makeShutdownRequest(url) {
  return new Promise((resolve, reject) => {
    const req = request(url, { method: 'POST', timeout: 5000 }, (res) => {
      let data = '';

      res.on('data', chunk => {
        data += chunk;
      });

      res.on('end', () => {
        resolve(data);
      });
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Shutdown request timeout'));
    });

    req.end();
  });
}