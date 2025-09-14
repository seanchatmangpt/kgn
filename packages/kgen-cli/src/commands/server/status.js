/**
 * Get KGEN REST API Server Status
 */

import { defineCommand } from 'citty';
import { request } from 'node:http';

export default defineCommand({
  meta: {
    name: 'status',
    description: 'Check KGEN REST API server status'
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
    timeout: {
      type: 'number',
      description: 'Request timeout in ms',
      default: 5000
    }
  },
  async run({ args }) {
    const url = `http://${args.host}:${args.port}/api/v1/health`;

    try {
      const health = await makeRequest(url, args.timeout);

      return {
        success: true,
        operation: 'server:status',
        data: {
          status: 'running',
          url: `http://${args.host}:${args.port}`,
          health,
          reachable: true
        }
      };

    } catch (error) {
      return {
        success: false,
        operation: 'server:status',
        data: {
          status: 'not_running',
          url: `http://${args.host}:${args.port}`,
          error: error.message,
          reachable: false
        }
      };
    }
  }
});

/**
 * Make HTTP request with timeout
 */
function makeRequest(url, timeout) {
  return new Promise((resolve, reject) => {
    const req = request(url, { timeout }, (res) => {
      let data = '';

      res.on('data', chunk => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve(parsed.data || parsed);
        } catch (error) {
          resolve({ raw: data });
        }
      });
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    req.end();
  });
}