/**
 * KGEN REST API Server Commands
 *
 * Provides HTTP REST API endpoints for KGEN operations
 */

import { defineCommand } from 'citty';
import startServerCommand from './start.js';
import statusServerCommand from './status.js';
import stopServerCommand from './stop.js';

export default defineCommand({
  meta: {
    name: 'server',
    description: 'REST API server operations'
  },
  subCommands: {
    start: startServerCommand,
    status: statusServerCommand,
    stop: stopServerCommand
  }
});