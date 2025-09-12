/**
 * Init Command
 * 
 * Initialize a new KGEN project
 */

import { defineCommand } from 'citty';
import { writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

import { success, error, output, getDeterministicTimestamp } from '../utils/output.js';

export default defineCommand({
  meta: {
    name: 'init',
    description: 'Initialize a new KGEN project'
  },
  args: {
    directory: {
      type: 'string',
      description: 'Project directory (default: current)',
      default: '.'
    },
    template: {
      type: 'string',
      description: 'Project template',
      default: 'basic'
    },
    format: {
      type: 'string',
      description: 'Output format (json)',
      default: 'json',
      alias: 'f'
    }
  },
  async run({ args }) {
    try {
      const projectDir = args.directory;
      
      // Create directories
      const dirs = [
        '_templates',
        'generated',
        'knowledge',
        'rules',
        '.kgen/state',
        '.kgen/cache'
      ];
      
      for (const dir of dirs) {
        const fullPath = join(projectDir, dir);
        if (!existsSync(fullPath)) {
          mkdirSync(fullPath, { recursive: true });
        }
      }
      
      // Create basic config file
      const configPath = join(projectDir, 'kgen.config.js');
      if (!existsSync(configPath)) {
        const config = `export default {
  directories: {
    out: './generated',
    state: './.kgen/state',
    cache: './.kgen/cache',
    templates: '_templates',
    rules: './rules',
    knowledge: './knowledge'
  },
  generate: {
    defaultTemplate: 'base',
    attestByDefault: true,
    enableContentAddressing: true
  },
  drift: {
    onDrift: 'fail',
    exitCode: 3,
    tolerance: 0.95
  },
  impact: {
    maxBlastRadius: 5,
    includeInverseRelationships: true
  }
};
`;
        
        writeFileSync(configPath, config, 'utf8');
      }
      
      // Create basic template
      const templatePath = join(projectDir, '_templates', 'base.njk');
      if (!existsSync(templatePath)) {
        const template = `---
title: Basic Template
description: Basic KGEN template
---
# Generated from Knowledge Graph

Graph: {{ graph.path }}
Hash: {{ graph.hash }}
Timestamp: {{ timestamp }}
`;
        
        writeFileSync(templatePath, template, 'utf8');
      }
      
      const result = success('init', {
        directory: projectDir,
        template: args.template,
        created: {
          directories: dirs,
          config: 'kgen.config.js',
          template: '_templates/base.njk'
        },
        timestamp: getDeterministicTimestamp()
      });
      
      output(result, args.format);
      return result;
      
    } catch (err) {
      const result = error('init', 'INIT_FAILED', err.message, {
        directory: args.directory
      });
      
      output(result, args.format);
      process.exitCode = 1;
      return result;
    }
  }
});