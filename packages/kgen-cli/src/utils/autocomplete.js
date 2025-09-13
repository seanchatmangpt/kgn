/**
 * Autocomplete support for KGEN CLI
 *
 * Provides shell completion for commands, arguments, and values.
 */

import { existsSync, readdirSync } from 'fs';
import { join } from 'path';
import { readFile, writeFile } from 'fs/promises';

/**
 * Autocomplete provider for shell completion
 */
export class AutocompleteProvider {
  constructor(config = {}) {
    this.config = {
      cacheFile: '.kgen/autocomplete-cache.json',
      historyFile: '.kgen/cli-history.json',
      ...config
    };
    this.cache = new Map();
    this.loadCache();
  }

  /**
   * Load autocomplete cache
   */
  async loadCache() {
    try {
      if (existsSync(this.config.cacheFile)) {
        const data = await readFile(this.config.cacheFile, 'utf8');
        const parsed = JSON.parse(data);

        for (const [key, value] of Object.entries(parsed)) {
          this.cache.set(key, value);
        }
      }
    } catch (error) {
      // Cache file doesn't exist or is corrupted - start fresh
      this.cache.clear();
    }
  }

  /**
   * Save autocomplete cache
   */
  async saveCache() {
    try {
      const data = Object.fromEntries(this.cache);
      await writeFile(this.config.cacheFile, JSON.stringify(data, null, 2));
    } catch (error) {
      // Ignore save errors
    }
  }

  /**
   * Generate completions for bash/zsh
   */
  generateBashCompletions() {
    return `
# KGEN CLI Bash Completion
_kgen_completion() {
    local cur prev words cword
    _init_completion || return

    case $cword in
        1)
            # Main commands
            COMPREPLY=($(compgen -W "artifact graph project validate cache generators init template help" -- "$cur"))
            ;;
        2)
            # Subcommands based on main command
            case $prev in
                artifact)
                    COMPREPLY=($(compgen -W "generate drift explain" -- "$cur"))
                    ;;
                graph)
                    COMPREPLY=($(compgen -W "hash diff index" -- "$cur"))
                    ;;
                project)
                    COMPREPLY=($(compgen -W "lock" -- "$cur"))
                    ;;
                validate)
                    COMPREPLY=($(compgen -W "graph artifacts" -- "$cur"))
                    ;;
                cache)
                    COMPREPLY=($(compgen -W "gc stats show" -- "$cur"))
                    ;;
                generators)
                    COMPREPLY=($(compgen -W "discover list select execute help" -- "$cur"))
                    ;;
                template)
                    COMPREPLY=($(compgen -W "render analyze verify" -- "$cur"))
                    ;;
            esac
            ;;
        *)
            # Options and file completions
            if [[ "$cur" == -* ]]; then
                case "${words[1]}_${words[2]}" in
                    artifact_generate)
                        COMPREPLY=($(compgen -W "--graph --template --output --variables --attest --dryRun --force --interactive --format --verbose --help" -- "$cur"))
                        ;;
                    generators_execute)
                        COMPREPLY=($(compgen -W "--generator --interactive --output --force --dryRun --format --verbose --help" -- "$cur"))
                        ;;
                    generators_list)
                        COMPREPLY=($(compgen -W "--detailed --minimal --ontology --capability --search --sort --limit --offset --format --verbose --help" -- "$cur"))
                        ;;
                    *)
                        COMPREPLY=($(compgen -W "--format --verbose --help --config" -- "$cur"))
                        ;;
                esac
            else
                # File/directory completions
                case "$prev" in
                    --graph|--config)
                        # Complete with files
                        COMPREPLY=($(compgen -f -- "$cur"))
                        ;;
                    --template|--generator)
                        # Complete with templates/generators
                        if [[ -d "_templates" ]]; then
                            COMPREPLY=($(compgen -W "$(ls _templates)" -- "$cur"))
                        elif [[ -d "templates" ]]; then
                            COMPREPLY=($(compgen -W "$(ls templates)" -- "$cur"))
                        fi
                        ;;
                    --output|--dest)
                        # Complete with directories
                        COMPREPLY=($(compgen -d -- "$cur"))
                        ;;
                    --format)
                        COMPREPLY=($(compgen -W "json yaml table text" -- "$cur"))
                        ;;
                    --ontology)
                        COMPREPLY=($(compgen -W "owl rdf rdfs skos foaf" -- "$cur"))
                        ;;
                    --capability)
                        COMPREPLY=($(compgen -W "validation generation transformation analysis" -- "$cur"))
                        ;;
                esac
            fi
            ;;
    esac
}

complete -F _kgen_completion kgen
`;
  }

  /**
   * Generate completions for zsh
   */
  generateZshCompletions() {
    return `
#compdef kgen

# KGEN CLI Zsh Completion
_kgen() {
    local context curcontext="$curcontext" state line
    local -A opt_args

    _arguments -C \
        '1: :_kgen_commands' \
        '2: :_kgen_subcommands' \
        '*: :_kgen_arguments' \
        && return 0

    case $state in
        commands)
            _kgen_commands
            ;;
        subcommands)
            _kgen_subcommands
            ;;
        arguments)
            _kgen_arguments
            ;;
    esac
}

_kgen_commands() {
    local commands=(
        'artifact:Generate, validate, and explain artifacts from knowledge graphs'
        'graph:Process and analyze knowledge graphs'
        'project:Project lifecycle management'
        'validate:Validate graphs, artifacts, and compliance'
        'cache:Manage content-addressed cache'
        'generators:Discover, select, and execute code generators'
        'init:Initialize a new KGEN project'
        'template:Render templates with deterministic output'
        'help:Show help information'
    )
    _describe -t commands 'KGEN commands' commands
}

_kgen_subcommands() {
    case $words[2] in
        artifact)
            local subcommands=(
                'generate:Generate artifacts from knowledge graph'
                'drift:Detect drift in generated artifacts'
                'explain:Explain artifact generation process'
            )
            _describe -t subcommands 'artifact subcommands' subcommands
            ;;
        generators)
            local subcommands=(
                'discover:Discover available generators'
                'list:List generators with filtering'
                'select:Select generator with intelligent matching'
                'execute:Execute generator interactively'
                'help:Get help for generators'
            )
            _describe -t subcommands 'generator subcommands' subcommands
            ;;
        # Add other subcommands as needed
    esac
}

_kgen_arguments() {
    local -a args

    case "${words[2]}_${words[3]}" in
        artifact_generate)
            args=(
                '--graph[Knowledge graph file]:file:_files'
                '--template[Template name or path]:template:_kgen_templates'
                '--output[Output directory]:directory:_directories'
                '--variables[Template variables]:file:_files'
                '--attest[Generate attestation sidecars]:bool:(true false)'
                '--dryRun[Preview without creating files]:bool:(true false)'
                '--force[Overwrite existing files]:bool:(true false)'
                '--interactive[Use interactive prompts]:bool:(true false)'
                '--format[Output format]:format:(json yaml table)'
                '--verbose[Enable verbose output]:bool:(true false)'
                '--help[Show help]'
            )
            ;;
        generators_execute)
            args=(
                '--generator[Generator name]:generator:_kgen_generators'
                '--interactive[Use interactive mode]:bool:(true false)'
                '--output[Output directory]:directory:_directories'
                '--force[Overwrite existing files]:bool:(true false)'
                '--dryRun[Preview without creating files]:bool:(true false)'
                '--format[Output format]:format:(json yaml table)'
                '--verbose[Enable verbose output]:bool:(true false)'
                '--help[Show help]'
            )
            ;;
    esac

    _arguments $args
}

_kgen_templates() {
    local templates=()
    if [[ -d "_templates" ]]; then
        templates=($(_kgen_list_directory "_templates"))
    elif [[ -d "templates" ]]; then
        templates=($(_kgen_list_directory "templates"))
    fi
    _describe -t templates 'templates' templates
}

_kgen_generators() {
    _kgen_templates  # Generators are templates for now
}

_kgen_list_directory() {
    local dir=$1
    if [[ -d "$dir" ]]; then
        find "$dir" -maxdepth 1 -type d -printf '%f\n' | tail -n +2
    fi
}

_kgen "$@"
`;
  }

  /**
   * Get completions for current context
   */
  async getCompletions(args, currentWord = '') {
    const completions = [];

    if (args.length === 0 || (args.length === 1 && currentWord)) {
      // Complete main commands
      return [
        'artifact', 'graph', 'project', 'validate',
        'cache', 'generators', 'init', 'template', 'help'
      ].filter(cmd => cmd.startsWith(currentWord));
    }

    const command = args[0];
    const subCommand = args[1];

    // Complete subcommands
    if (args.length === 1 || (args.length === 2 && currentWord)) {
      const subCommands = this.getSubCommands(command);
      return subCommands.filter(sub => sub.startsWith(currentWord));
    }

    // Complete arguments and values
    if (currentWord.startsWith('--')) {
      return this.getArgumentCompletions(command, subCommand, currentWord);
    }

    // Complete values for specific arguments
    const prevArg = args[args.length - 1];
    if (prevArg.startsWith('--')) {
      return await this.getValueCompletions(command, subCommand, prevArg, currentWord);
    }

    return completions;
  }

  /**
   * Get subcommands for a main command
   */
  getSubCommands(command) {
    const subCommandMap = {
      artifact: ['generate', 'drift', 'explain'],
      graph: ['hash', 'diff', 'index'],
      project: ['lock'],
      validate: ['graph', 'artifacts'],
      cache: ['gc', 'stats', 'show'],
      generators: ['discover', 'list', 'select', 'execute', 'help'],
      template: ['render', 'analyze', 'verify']
    };

    return subCommandMap[command] || [];
  }

  /**
   * Get argument completions
   */
  getArgumentCompletions(command, subCommand, currentWord) {
    const argMap = {
      'artifact_generate': [
        '--graph', '--template', '--output', '--variables',
        '--attest', '--dryRun', '--force', '--interactive',
        '--format', '--verbose', '--help'
      ],
      'generators_execute': [
        '--generator', '--interactive', '--output', '--force',
        '--dryRun', '--format', '--verbose', '--help'
      ],
      'generators_list': [
        '--detailed', '--minimal', '--ontology', '--capability',
        '--search', '--sort', '--limit', '--offset',
        '--format', '--verbose', '--help'
      ]
    };

    const key = `${command}_${subCommand}`;
    const args = argMap[key] || ['--format', '--verbose', '--help', '--config'];

    return args.filter(arg => arg.startsWith(currentWord));
  }

  /**
   * Get value completions for specific arguments
   */
  async getValueCompletions(command, subCommand, argument, currentWord) {
    switch (argument) {
      case '--format':
        return ['json', 'yaml', 'table', 'text'].filter(f => f.startsWith(currentWord));

      case '--template':
      case '--generator':
        return await this.getTemplateCompletions(currentWord);

      case '--graph':
      case '--config':
        return await this.getFileCompletions(currentWord, ['.ttl', '.rdf', '.owl', '.js']);

      case '--output':
      case '--dest':
        return await this.getDirectoryCompletions(currentWord);

      case '--ontology':
        return ['owl', 'rdf', 'rdfs', 'skos', 'foaf'].filter(o => o.startsWith(currentWord));

      case '--capability':
        return ['validation', 'generation', 'transformation', 'analysis'].filter(c => c.startsWith(currentWord));

      default:
        return [];
    }
  }

  /**
   * Get template/generator completions
   */
  async getTemplateCompletions(currentWord) {
    const completions = [];

    // Check _templates directory
    if (existsSync('_templates')) {
      const templates = readdirSync('_templates', { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name)
        .filter(name => name.startsWith(currentWord));

      completions.push(...templates);
    }

    // Check templates directory
    if (existsSync('templates')) {
      const templates = readdirSync('templates', { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name)
        .filter(name => name.startsWith(currentWord));

      completions.push(...templates);
    }

    return completions;
  }

  /**
   * Get file completions with extension filter
   */
  async getFileCompletions(currentWord, extensions = []) {
    // This is a simplified implementation
    // In a real shell completion, this would be handled by the shell
    return [];
  }

  /**
   * Get directory completions
   */
  async getDirectoryCompletions(currentWord) {
    // This is a simplified implementation
    // In a real shell completion, this would be handled by the shell
    return [];
  }

  /**
   * Update completion cache with recent values
   */
  updateCache(key, value) {
    if (!this.cache.has(key)) {
      this.cache.set(key, []);
    }

    const values = this.cache.get(key);

    // Add to front, remove duplicates, limit size
    const updated = [value, ...values.filter(v => v !== value)].slice(0, 10);
    this.cache.set(key, updated);

    // Save cache asynchronously
    this.saveCache().catch(() => {
      // Ignore save errors
    });
  }

  /**
   * Get cached completions for a key
   */
  getCachedCompletions(key, currentWord = '') {
    const values = this.cache.get(key) || [];
    return values.filter(value => value.startsWith(currentWord));
  }

  /**
   * Install shell completions
   */
  async installCompletions(shell = 'bash') {
    const completions = shell === 'zsh'
      ? this.generateZshCompletions()
      : this.generateBashCompletions();

    const filename = shell === 'zsh' ? '_kgen' : 'kgen-completion.bash';
    const installPath = join(process.cwd(), '.kgen', filename);

    await writeFile(installPath, completions);

    console.log(`\n✅ Shell completions installed to: ${installPath}`);
    console.log('\nTo enable completions, add to your shell config:');

    if (shell === 'zsh') {
      console.log(`  echo 'fpath=(${join(process.cwd(), '.kgen')} $fpath)' >> ~/.zshrc`);
      console.log('  echo "autoload -U compinit; compinit" >> ~/.zshrc');
    } else {
      console.log(`  echo 'source ${installPath}' >> ~/.bashrc`);
    }

    console.log('  # Then restart your shell or source the config file\n');

    return installPath;
  }
}

// Global autocomplete provider
export const autocomplete = new AutocompleteProvider();

/**
 * CLI command to handle completion requests
 */
export function handleCompletionRequest(args) {
  // This would be called by shell completion scripts
  const currentWord = process.env.COMP_CUR || '';
  const completions = autocomplete.getCompletions(args, currentWord);

  return completions.then(results => {
    results.forEach(result => console.log(result));
  });
}

/**
 * Install completion command
 */
export async function installCompletions(shell = 'bash') {
  return await autocomplete.installCompletions(shell);
}