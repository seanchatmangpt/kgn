/**
 * CLI Command Builder
 * 
 * Builder for creating CLI command configurations
 */

export class CLICommandBuilder {
  constructor() {
    this.reset();
  }

  reset() {
    this.data = {
      name: "test-command",
      description: "Test command for KGEN CLI",
      arguments: [],
      options: [],
      subcommands: [],
      examples: [],
      implementation: null
    };
    return this;
  }

  withName(name) {
    this.data.name = name;
    return this;
  }

  withDescription(description) {
    this.data.description = description;
    return this;
  }

  withArgument(name, type, description, required = false, defaultValue = null) {
    this.data.arguments.push({
      name,
      type,
      description,
      required,
      defaultValue
    });
    return this;
  }

  withOption(name, short, type, description, defaultValue = null) {
    this.data.options.push({
      name,
      short,
      type,
      description,
      defaultValue
    });
    return this;
  }

  withSubcommand(name, description) {
    this.data.subcommands.push({
      name,
      description,
      arguments: [],
      options: []
    });
    return this;
  }

  withExample(command, description) {
    this.data.examples.push({ command, description });
    return this;
  }

  withImplementation(implementation) {
    this.data.implementation = implementation;
    return this;
  }

  // Common argument types
  withFileArgument(name, description, required = true) {
    return this.withArgument(name, "string", description, required)
      .withOption("exists", null, "boolean", "Check if file exists", false);
  }

  withDirectoryArgument(name, description, required = true) {
    return this.withArgument(name, "string", description, required)
      .withOption("create", "c", "boolean", "Create directory if it doesn't exist", false);
  }

  withOutputOption() {
    return this.withOption("output", "o", "string", "Output directory", "generated/");
  }

  withVerboseOption() {
    return this.withOption("verbose", "v", "boolean", "Enable verbose output", false);
  }

  withQuietOption() {
    return this.withOption("quiet", "q", "boolean", "Suppress output", false);
  }

  withForceOption() {
    return this.withOption("force", "f", "boolean", "Force operation", false);
  }

  withDryRunOption() {
    return this.withOption("dry-run", "d", "boolean", "Show what would be done without executing", false);
  }

  // Preset command types
  asGenerateCommand() {
    return this
      .withName("generate")
      .withDescription("Generate artifacts from knowledge graphs")
      .withFileArgument("graph", "Path to knowledge graph file")
      .withOutputOption()
      .withVerboseOption()
      .withForceOption()
      .withExample("kgen generate knowledge/project.ttl", "Generate from project knowledge graph")
      .withExample("kgen generate --output dist/ knowledge/project.ttl", "Generate to dist/ directory");
  }

  asValidateCommand() {
    return this
      .withName("validate")
      .withDescription("Validate knowledge graphs against SHACL shapes")
      .withArgument("graph", "string", "Knowledge graph to validate", true)
      .withOption("shacl", "s", "string", "SHACL shapes file", null)
      .withOption("strict", null, "boolean", "Enable strict validation", false)
      .withVerboseOption()
      .withExample("kgen validate knowledge/project.ttl", "Validate knowledge graph")
      .withExample("kgen validate --shacl shapes.ttl knowledge/project.ttl", "Validate with custom SHACL shapes");
  }

  asAttestCommand() {
    return this
      .withName("attest")
      .withDescription("Create signed attestation for project artifacts")
      .withDirectoryArgument("project", "Project directory to attest")
      .withOption("key", "k", "string", "Signing key path", null)
      .withOption("format", null, "string", "Output format (json|turtle)", "json")
      .withOutputOption()
      .withExample("kgen attest ./project", "Create attestation for project")
      .withExample("kgen attest --key ./key.pem --format turtle ./project", "Create turtle attestation with custom key");
  }

  asDriftCommand() {
    return this
      .withName("drift")
      .withDescription("Detect semantic drift in generated artifacts")
      .withDirectoryArgument("directory", "Directory containing artifacts")
      .withOption("baseline", "b", "string", "Baseline reference", null)
      .withOption("exit-code", null, "boolean", "Exit with non-zero code if drift detected", false)
      .withVerboseOption()
      .withExample("kgen drift generated/", "Check for drift in generated artifacts")
      .withExample("kgen drift --baseline v1.0.0 --exit-code generated/", "Check drift against baseline with CI exit code");
  }

  asInitCommand() {
    return this
      .withName("init")
      .withDescription("Initialize new KGEN project")
      .withArgument("name", "string", "Project name", false, "my-kgen-project")
      .withOption("template", "t", "string", "Project template", "basic")
      .withOption("directory", "d", "string", "Project directory", ".")
      .withForceOption()
      .withExample("kgen init my-project", "Initialize project with name")
      .withExample("kgen init --template cli my-cli", "Initialize CLI project template");
  }

  asServeCommand() {
    return this
      .withName("serve")
      .withDescription("Start KGEN development server")
      .withOption("port", "p", "number", "Server port", 3000)
      .withOption("host", "h", "string", "Server host", "localhost")
      .withOption("watch", "w", "boolean", "Watch for changes", true)
      .withVerboseOption()
      .withExample("kgen serve", "Start development server")
      .withExample("kgen serve --port 8080 --host 0.0.0.0", "Start server on custom port and host");
  }

  // Complex commands with subcommands
  asProjectCommand() {
    this
      .withName("project")
      .withDescription("Project management commands")
      .withSubcommand("init", "Initialize new project")
      .withSubcommand("build", "Build project artifacts")
      .withSubcommand("clean", "Clean generated files")
      .withSubcommand("status", "Show project status")
      .withSubcommand("attest", "Create project attestation");
    
    // Add common options to subcommands
    this.data.subcommands.forEach(sub => {
      sub.options = [
        { name: "verbose", short: "v", type: "boolean", description: "Verbose output", defaultValue: false },
        { name: "config", short: "c", type: "string", description: "Config file path", defaultValue: null }
      ];
    });
    
    return this;
  }

  asTemplateCommand() {
    return this
      .withName("template")
      .withDescription("Template management commands")
      .withSubcommand("list", "List available templates")
      .withSubcommand("show", "Show template details")
      .withSubcommand("create", "Create new template")
      .withSubcommand("test", "Test template rendering")
      .withVerboseOption();
  }

  // Utility methods
  getLastSubcommand() {
    return this.data.subcommands[this.data.subcommands.length - 1];
  }

  addArgumentToSubcommand(subcommandName, name, type, description, required = false) {
    const subcommand = this.data.subcommands.find(sub => sub.name === subcommandName);
    if (subcommand) {
      subcommand.arguments = subcommand.arguments || [];
      subcommand.arguments.push({ name, type, description, required });
    }
    return this;
  }

  addOptionToSubcommand(subcommandName, name, short, type, description, defaultValue = null) {
    const subcommand = this.data.subcommands.find(sub => sub.name === subcommandName);
    if (subcommand) {
      subcommand.options = subcommand.options || [];
      subcommand.options.push({ name, short, type, description, defaultValue });
    }
    return this;
  }

  // Build methods
  build() {
    return JSON.parse(JSON.stringify(this.data));
  }

  buildAsCittyCommand() {
    const cmd = this.build();
    
    return {
      meta: {
        name: cmd.name,
        description: cmd.description
      },
      args: cmd.arguments.reduce((acc, arg) => {
        acc[arg.name] = {
          type: arg.type,
          description: arg.description,
          required: arg.required,
          default: arg.defaultValue
        };
        return acc;
      }, {}),
      options: cmd.options.reduce((acc, opt) => {
        acc[opt.name] = {
          type: opt.type,
          description: opt.description,
          alias: opt.short,
          default: opt.defaultValue
        };
        return acc;
      }, {}),
      subCommands: cmd.subcommands.reduce((acc, sub) => {
        acc[sub.name] = {
          meta: {
            name: sub.name,
            description: sub.description
          }
        };
        return acc;
      }, {}),
      run: cmd.implementation || (async () => {
        console.log(`Executing ${cmd.name} command`);
      })
    };
  }

  buildMany(count) {
    const commands = [];
    for (let i = 0; i < count; i++) {
      const cmd = this.build();
      cmd.name = `${cmd.name}-${i}`;
      commands.push(cmd);
    }
    return commands;
  }

  // Validation
  validate() {
    const errors = [];
    
    if (!this.data.name) {
      errors.push('Command name is required');
    }
    
    if (!this.data.description) {
      errors.push('Command description is required');
    }
    
    // Validate command name format
    if (this.data.name && !/^[a-z][a-z0-9-]*$/.test(this.data.name)) {
      errors.push('Command name must be lowercase with hyphens');
    }
    
    // Validate required arguments come before optional ones
    let foundOptional = false;
    for (const arg of this.data.arguments) {
      if (!arg.required && !foundOptional) {
        foundOptional = true;
      } else if (arg.required && foundOptional) {
        errors.push('Required arguments must come before optional arguments');
        break;
      }
    }
    
    return {
      valid: errors.length === 0,
      errors
    };
  }

  buildValid() {
    const validation = this.validate();
    if (!validation.valid) {
      throw new Error(`Invalid command: ${validation.errors.join(', ')}`);
    }
    return this.build();
  }
}

// Convenience factory function
export function createCLICommand() {
  return new CLICommandBuilder();
}