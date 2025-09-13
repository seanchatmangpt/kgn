/**
 * Context-sensitive help system for KGEN CLI
 *
 * Provides rich, contextual help with examples and suggestions.
 */

import { existsSync, readdirSync } from 'fs';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { output } from './output.js';

/**
 * Help context types
 */
export const HELP_CONTEXTS = {
  GLOBAL: 'global',
  COMMAND: 'command',
  GENERATOR: 'generator',
  ERROR: 'error'
};

/**
 * Enhanced help system with contextual information
 */
export class HelpSystem {
  constructor() {
    this.commands = new Map();
    this.generators = new Map();
    this.examples = new Map();
    this.troubleshooting = new Map();
    this.initializeHelp();
  }

  /**
   * Initialize help content
   */
  initializeHelp() {
    // Command help
    this.commands.set('artifact', {
      name: 'artifact',
      description: 'Generate, validate, and explain artifacts from knowledge graphs',
      usage: 'kgen artifact <verb> [options]',
      verbs: {
        generate: {
          description: 'Generate artifacts from knowledge graph',
          args: [
            { name: 'graph', description: 'Knowledge graph file (.ttl, .rdf, .owl)', required: true },
            { name: 'template', description: 'Template name or path', required: true },
            { name: 'out', description: 'Output directory', default: './generated' },
            { name: 'force', description: 'Overwrite existing files', type: 'boolean' }
          ],
          examples: [
            'kgen artifact generate --graph api.ttl --template rest-service',
            'kgen artifact generate --graph model.owl --template typescript-types --out ./src/types'
          ]
        },
        drift: {
          description: 'Detect drift in generated artifacts',
          args: [
            { name: 'check', description: 'Directory to check for drift', required: true },
            { name: 'tolerance', description: 'Drift tolerance (0-1)', default: 0.95 }
          ]
        },
        explain: {
          description: 'Explain artifact generation process',
          args: [
            { name: 'artifact', description: 'Artifact file to explain', required: true }
          ]
        }
      }
    });

    this.commands.set('generators', {
      name: 'generators',
      description: 'Discover, select, and execute code generators',
      usage: 'kgen generators <verb> [options]',
      verbs: {
        list: {
          description: 'List available generators',
          args: [
            { name: 'ontology', description: 'Filter by ontology type' },
            { name: 'capability', description: 'Filter by capability' }
          ]
        },
        execute: {
          description: 'Execute a generator interactively',
          args: [
            { name: 'generator', description: 'Generator name', required: true },
            { name: 'interactive', description: 'Use interactive prompts', type: 'boolean', default: true }
          ]
        }
      }
    });

    // Global examples
    this.examples.set('quickstart', [
      {
        title: 'Initialize a new project',
        command: 'kgen init',
        description: 'Set up KGEN project structure with config and templates'
      },
      {
        title: 'Generate API service from ontology',
        command: 'kgen artifact generate --graph api-model.ttl --template rest-service',
        description: 'Create REST API service from RDF knowledge graph'
      },
      {
        title: 'List available generators',
        command: 'kgen generators list',
        description: 'Show all available code generators with capabilities'
      },
      {
        title: 'Interactive generator execution',
        command: 'kgen generators execute component --interactive',
        description: 'Run generator with interactive prompts for missing variables'
      }
    ]);

    // Troubleshooting
    this.troubleshooting.set('common-issues', [
      {
        issue: 'Generator not found',
        solutions: [
          'Check if generator exists in _templates directory',
          'Verify generator.json manifest is present',
          'Use `kgen generators list` to see available generators'
        ]
      },
      {
        issue: 'Permission denied errors',
        solutions: [
          'Check file permissions: chmod +w directory',
          'Ensure output directory is writable',
          'Run with appropriate user permissions'
        ]
      },
      {
        issue: 'Template parsing errors',
        solutions: [
          'Validate template syntax',
          'Check for undefined variables in templates',
          'Ensure all required variables are provided'
        ]
      }
    ]);
  }

  /**
   * Show global help
   */
  showGlobalHelp(options = {}) {
    const { format = 'text' } = options;

    const helpContent = {
      name: 'kgen',
      version: '1.0.0',
      description: 'Knowledge Graph to Artifact Compilation Tool',
      usage: 'kgen <tool> <verb> [options]',
      tools: Array.from(this.commands.values()).map(cmd => ({
        name: cmd.name,
        description: cmd.description,
        verbs: Object.keys(cmd.verbs || {})
      })),
      globalOptions: [
        { name: '--config, -c', description: 'Path to kgen.config.js file' },
        { name: '--verbose, -v', description: 'Enable verbose output' },
        { name: '--format, -f', description: 'Output format (json|yaml)' },
        { name: '--help, -h', description: 'Show help information' }
      ],
      examples: this.examples.get('quickstart') || [],
      tips: [
        'Use --help after any command for specific help: kgen artifact --help',
        'Enable JSON output for automation: --format json',
        'Interactive mode will prompt for missing required arguments'
      ]
    };

    if (format === 'json') {
      console.log(JSON.stringify(helpContent, null, 2));
    } else {
      this.renderTextHelp(helpContent);
    }

    return helpContent;
  }

  /**
   * Show command-specific help
   */
  showCommandHelp(commandName, subCommand = null, options = {}) {
    const { format = 'text' } = options;
    const command = this.commands.get(commandName);

    if (!command) {
      const availableCommands = Array.from(this.commands.keys());
      throw new Error(`Unknown command: ${commandName}. Available: ${availableCommands.join(', ')}`);
    }

    let helpContent = {
      command: commandName,
      description: command.description,
      usage: command.usage
    };

    if (subCommand && command.verbs && command.verbs[subCommand]) {
      const verb = command.verbs[subCommand];
      helpContent = {
        ...helpContent,
        subCommand,
        subCommandDescription: verb.description,
        usage: `${command.usage.replace('<verb>', subCommand)}`,
        args: verb.args || [],
        examples: verb.examples || []
      };
    } else if (command.verbs) {
      helpContent.verbs = Object.entries(command.verbs).map(([name, verb]) => ({
        name,
        description: verb.description,
        args: verb.args?.filter(arg => arg.required)?.length || 0
      }));
    }

    if (format === 'json') {
      console.log(JSON.stringify(helpContent, null, 2));
    } else {
      this.renderCommandHelp(helpContent);
    }

    return helpContent;
  }

  /**
   * Show generator-specific help
   */
  async showGeneratorHelp(generatorName, options = {}) {
    const { format = 'text' } = options;

    try {
      const generatorPath = join(process.cwd(), '_templates', generatorName);
      const manifestPath = join(generatorPath, 'generator.json');

      if (!existsSync(manifestPath)) {
        throw new Error(`Generator '${generatorName}' not found or missing manifest`);
      }

      const manifestContent = await readFile(manifestPath, 'utf8');
      const manifest = JSON.parse(manifestContent);

      const helpContent = {
        generator: generatorName,
        description: manifest.description,
        version: manifest.version,
        variables: manifest.variables || {},
        templates: manifest.templates || [],
        examples: manifest.examples || [],
        tags: manifest.tags || [],
        capabilities: manifest.capabilities || []
      };

      if (format === 'json') {
        console.log(JSON.stringify(helpContent, null, 2));
      } else {
        this.renderGeneratorHelp(helpContent);
      }

      return helpContent;
    } catch (error) {
      throw new Error(`Failed to load generator help: ${error.message}`);
    }
  }

  /**
   * Show error help with suggestions
   */
  showErrorHelp(error, context = {}) {
    const { command, args } = context;

    const helpContent = {
      error: error.message,
      code: error.code || 'UNKNOWN_ERROR',
      suggestions: error.suggestions || [],
      context: {
        command,
        args: args ? Object.keys(args) : []
      }
    };

    // Add relevant troubleshooting
    const troubleshooting = this.troubleshooting.get('common-issues') || [];
    const relevantTrouble = troubleshooting.find(item =>
      error.message.toLowerCase().includes(item.issue.toLowerCase())
    );

    if (relevantTrouble) {
      helpContent.troubleshooting = relevantTrouble;
    }

    console.error('\n❌ Error Help:\n');
    console.error(`Problem: ${helpContent.error}`);

    if (helpContent.suggestions.length > 0) {
      console.error('\n💡 Suggestions:');
      helpContent.suggestions.forEach((suggestion, index) => {
        console.error(`   ${index + 1}. ${suggestion}`);
      });
    }

    if (helpContent.troubleshooting) {
      console.error('\n🔧 Solutions:');
      helpContent.troubleshooting.solutions.forEach((solution, index) => {
        console.error(`   ${index + 1}. ${solution}`);
      });
    }

    console.error('\n📚 For more help:');
    console.error(`   kgen help ${command || ''}`);
    console.error('   kgen --help\n');

    return helpContent;
  }

  /**
   * Render text-based global help
   */
  renderTextHelp(helpContent) {
    console.log(`
🔧 ${helpContent.name} v${helpContent.version}
${helpContent.description}

Usage: ${helpContent.usage}

Tools:`);

    helpContent.tools.forEach(tool => {
      console.log(`  ${tool.name.padEnd(12)} ${tool.description}`);
      if (tool.verbs && tool.verbs.length > 0) {
        console.log(`               Verbs: ${tool.verbs.join(', ')}`);
      }
    });

    console.log('\nGlobal Options:');
    helpContent.globalOptions.forEach(option => {
      const [name, desc] = option.description ? [option.name, option.description] : [option, ''];
      console.log(`  ${name.padEnd(20)} ${desc}`);
    });

    if (helpContent.examples && helpContent.examples.length > 0) {
      console.log('\n📚 Examples:');
      helpContent.examples.forEach((example, index) => {
        console.log(`  ${index + 1}. ${example.title}`);
        console.log(`     ${example.command}`);
        if (example.description) {
          console.log(`     ${example.description}`);
        }
        console.log();
      });
    }

    if (helpContent.tips && helpContent.tips.length > 0) {
      console.log('💡 Tips:');
      helpContent.tips.forEach((tip, index) => {
        console.log(`  ${index + 1}. ${tip}`);
      });
    }

    console.log();
  }

  /**
   * Render command-specific help
   */
  renderCommandHelp(helpContent) {
    console.log(`
📘 ${helpContent.command} - ${helpContent.description}

Usage: ${helpContent.usage}
`);

    if (helpContent.verbs) {
      console.log('Available verbs:');
      helpContent.verbs.forEach(verb => {
        const argCount = verb.args > 0 ? ` (${verb.args} required args)` : '';
        console.log(`  ${verb.name.padEnd(12)} ${verb.description}${argCount}`);
      });
      console.log();
    }

    if (helpContent.args) {
      console.log('Arguments:');
      helpContent.args.forEach(arg => {
        const required = arg.required ? ' *' : '';
        const defaultValue = arg.default ? ` (default: ${arg.default})` : '';
        const type = arg.type && arg.type !== 'string' ? ` [${arg.type}]` : '';
        console.log(`  --${arg.name}${type}${required.padEnd(2)} ${arg.description}${defaultValue}`);
      });
      console.log('\n  * = required');
    }

    if (helpContent.examples && helpContent.examples.length > 0) {
      console.log('\n📚 Examples:');
      helpContent.examples.forEach((example, index) => {
        console.log(`  ${index + 1}. ${example}`);
      });
    }

    console.log();
  }

  /**
   * Render generator-specific help
   */
  renderGeneratorHelp(helpContent) {
    console.log(`
🎯 Generator: ${helpContent.generator}
${helpContent.description}
`);

    if (helpContent.version) {
      console.log(`Version: ${helpContent.version}`);
    }

    if (helpContent.capabilities && helpContent.capabilities.length > 0) {
      console.log(`Capabilities: ${helpContent.capabilities.join(', ')}`);
    }

    if (helpContent.tags && helpContent.tags.length > 0) {
      console.log(`Tags: ${helpContent.tags.join(', ')}`);
    }

    if (Object.keys(helpContent.variables).length > 0) {
      console.log('\n📝 Variables:');
      Object.entries(helpContent.variables).forEach(([name, config]) => {
        const required = config.required ? ' *' : '';
        const type = config.type ? ` [${config.type}]` : '';
        const defaultValue = config.default ? ` (default: ${config.default})` : '';
        console.log(`  ${name}${type}${required.padEnd(2)} ${config.description || ''}${defaultValue}`);
      });
      console.log('\n  * = required');
    }

    if (helpContent.templates && helpContent.templates.length > 0) {
      console.log('\n📁 Templates:');
      helpContent.templates.forEach(template => {
        console.log(`  ${template.source} → ${template.destination}`);
      });
    }

    if (helpContent.examples && helpContent.examples.length > 0) {
      console.log('\n📚 Examples:');
      helpContent.examples.forEach((example, index) => {
        console.log(`  ${index + 1}. ${example}`);
      });
    }

    console.log();
  }

  /**
   * Get contextual suggestions based on current state
   */
  getContextualSuggestions(context) {
    const { command, args, availableGenerators = [] } = context;
    const suggestions = [];

    if (!command) {
      suggestions.push('Start with: kgen init');
      suggestions.push('List generators: kgen generators list');
      suggestions.push('Generate from graph: kgen artifact generate --graph <file> --template <name>');
    }

    if (command === 'generators' && availableGenerators.length > 0) {
      suggestions.push(`Available generators: ${availableGenerators.slice(0, 3).join(', ')}`);
      if (availableGenerators.length > 3) {
        suggestions.push(`...and ${availableGenerators.length - 3} more`);
      }
    }

    if (args && Object.keys(args).length === 0) {
      suggestions.push(`Use: kgen ${command} --help for specific options`);
    }

    return suggestions;
  }
}

// Global help instance
export const helpSystem = new HelpSystem();

/**
 * Quick help functions for common use cases
 */
export function showHelp(context, options = {}) {
  const { command, subCommand, generator, error } = context;

  if (error) {
    return helpSystem.showErrorHelp(error, context);
  }

  if (generator) {
    return helpSystem.showGeneratorHelp(generator, options);
  }

  if (command) {
    return helpSystem.showCommandHelp(command, subCommand, options);
  }

  return helpSystem.showGlobalHelp(options);
}

/**
 * Get help for specific situations
 */
export function getQuickHelp(situation, data = {}) {
  const help = {
    'missing-generator': `Generator '${data.name}' not found. Use 'kgen generators list' to see available generators.`,
    'missing-args': `Missing required arguments. Use 'kgen ${data.command} --help' for details.`,
    'file-not-found': `File not found: ${data.file}. Check the path and try again.`,
    'permission-denied': `Permission denied. Check file permissions or run with appropriate privileges.`,
    'invalid-format': `Invalid format. Expected ${data.expected}, got ${data.actual}.`
  };

  return help[situation] || 'Use --help for assistance.';
}