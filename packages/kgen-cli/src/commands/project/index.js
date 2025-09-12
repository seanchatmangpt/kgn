/**
 * Project Command Group
 * 
 * Project lifecycle management commands
 */

import { defineCommand } from 'citty';
import lockCommand from './lock.js';

export default defineCommand({
  meta: {
    name: 'project',
    description: 'Project lifecycle management'
  },
  subCommands: {
    lock: lockCommand
  }
});