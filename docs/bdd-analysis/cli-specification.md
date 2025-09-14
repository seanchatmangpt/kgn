# KGEN CLI Complete Specification

## Overview
This document provides the complete specification for the KGEN Command Line Interface (CLI) based on BDD feature analysis. The CLI is designed as a comprehensive tool for knowledge graph artifact generation with deterministic, verifiable outputs.

## Command Structure

### Main Command Pattern
```bash
kgen <tool> <verb> [options]
```

## Primary Tools and Commands

### 1. Core Commands

#### `kgen --help`
- **Purpose**: Display global help and overview
- **Output**: Tool version, usage patterns, available commands
- **Format**: Contextual help with examples and tips
- **Features**: Progressive help disclosure, searchable content

#### `kgen --version`
- **Purpose**: Display version information
- **Output**: Version number in standard format
- **Verification**: Version matches expected semantic versioning

#### `kgen init`
- **Purpose**: Initialize new KGEN project
- **Actions**:
  - Creates `kgen.config.js` with defaults
  - Sets up default template paths
  - Creates example RDF files
  - Initializes directory structure
- **Output**: Project scaffolding confirmation

### 2. Artifact Management (`kgen artifact`)

#### `kgen artifact generate`
- **Primary Purpose**: Generate deterministic artifacts from knowledge graphs
- **Required Arguments**:
  - `--graph <file>`: Knowledge graph file path (.ttl, .rdf, .owl)
  - `--template <name|path>`: Template name or path
- **Optional Arguments**:
  - `--output-dir <path>`: Output directory (default: generated/)
  - `--var <key=value>`: Custom template variables
  - `--format <format>`: Output format specification
  - `--dry-run`: Preview without creating files
  - `--verbose`: Detailed execution logging
- **Interactive Features**:
  - Prompts for missing arguments in interactive terminals
  - File validation during prompts
  - Template validation and suggestions
  - Overwrite confirmation for existing files
  - Cancel support (Ctrl+C)
- **Deterministic Verification**: Identical inputs produce identical outputs
- **Exit Codes**: 0 (success), 1 (error), 130 (cancelled)

#### `kgen artifact drift`
- **Purpose**: Detect semantic drift in generated artifacts
- **Usage**: `kgen artifact drift <directory> [options]`
- **Key Options**:
  - `--exit-code`: Set exit code based on drift detection
  - `--detailed`: Comprehensive drift analysis report
  - `--baseline <hash>`: Compare against specific baseline
- **Drift Detection**:
  - Semantic change identification
  - Partial drift detection (subset of artifacts)
  - Cosmetic change filtering
  - Lockfile integrity validation
- **CI/CD Integration**: Exit codes for pipeline control
- **Exit Codes**: 0 (no drift), 3 (semantic drift), 1 (error)

#### `kgen artifact explain`
- **Purpose**: Provide explanations for generated artifacts
- **Usage**: `kgen artifact explain <file>`
- **Output**: Artifact provenance and generation logic

### 3. Graph Operations (`kgen graph`)

#### `kgen graph hash`
- **Purpose**: Generate deterministic hash of knowledge graph
- **Usage**: `kgen graph hash <file>`
- **Output**: SHA-256 hash with metadata
- **Features**: Integrity verification, deterministic across runs

#### `kgen graph diff`
- **Purpose**: Compare knowledge graphs for differences
- **Usage**: `kgen graph diff <file1> <file2>`
- **Output**:
  - Semantic differences highlighting
  - Added, removed, and modified triples
  - "No differences found" for identical graphs

#### `kgen graph merge`
- **Purpose**: Merge multiple knowledge graphs
- **Usage**: `kgen graph merge <files...> --output <file>`
- **Features**:
  - Namespace conflict resolution
  - Complete triple preservation
  - Semantic consistency maintenance

#### `kgen graph validate`
- **Purpose**: Validate graph syntax and semantics
- **Usage**: `kgen graph validate <file> [--syntax] [--semantics]`
- **Output**: Validation results with triple count statistics

### 4. Validation Commands (`kgen validate`)

#### `kgen validate graph`
- **Purpose**: Validate knowledge graphs with SHACL shapes
- **Usage**: `kgen validate graph <file> [--shacl <shapes>]`
- **Features**:
  - SHACL constraint validation
  - Detailed validation metrics
  - Error reporting with line numbers
  - JSON output format option
- **Exit Codes**: 0 (valid), 1 (invalid), 2 (file not found), 3 (syntax error)

#### `kgen validate artifacts`
- **Purpose**: Validate generated artifacts
- **Usage**: `kgen validate artifacts <directory> [options]`
- **Validation Types**:
  - Semantic drift detection
  - Integrity verification
  - Lockfile validation

### 5. Generator Management (`kgen generators`)

#### `kgen generators list`
- **Purpose**: Display available generators/templates
- **Output**: Generator descriptions, categories, capabilities
- **Features**: Categorized listings, quick start commands

#### `kgen generators execute`
- **Purpose**: Execute specific generator interactively
- **Usage**: `kgen generators execute [<name>]`
- **Interactive Features**:
  - Generator selection menu
  - Parameter prompting with validation
  - Form validation with retry mechanisms
  - Variable autocompletion

#### `kgen generators help`
- **Purpose**: Contextual help for generators
- **Usage**: `kgen generators help [<name>] [options]`
- **Options**:
  - `--interactive`: Help browser interface
  - `--search <term>`: Search functionality
  - `--examples`: Detailed usage examples
  - `--export <format>`: Export documentation
  - `--focus <aspect>`: Focus on specific aspects

### 6. Cache Management (`kgen cache`)

#### Available Commands:
- `kgen cache show`: Display cache contents
- `kgen cache stats`: Show cache statistics
- `kgen cache gc`: Garbage collect cache

### 7. Configuration (`kgen config`)

#### `kgen config --show`
- **Purpose**: Display current configuration
- **Output**: Configuration values and sources
- **Features**: Source identification, validation status

## Interactive Features

### Interactive Prompt System
- **Trigger**: Missing required arguments in interactive terminals
- **Features**:
  - Contextual help for each parameter
  - File existence validation
  - Template validation with suggestions
  - Autocompletion with history
  - Maximum retry attempts (3) with helpful suggestions
  - Cancel support (Ctrl+C)

### Non-Interactive Mode
- **Behavior**: Skip prompts when terminal is not interactive
- **Output**: Clear error messages with usage examples
- **Exit**: Non-zero exit codes for missing arguments

### Overwrite Confirmation
- **Trigger**: When output files already exist
- **Display**: File details, modification time, size
- **Options**: Overwrite (y/n) with clear warnings
- **Safety**: Preserves existing content on decline

## Error Handling Patterns

### Error Categories and Exit Codes
- **0**: Success
- **1**: General errors, invalid arguments, unknown commands
- **2**: File not found errors
- **3**: Syntax/semantic errors, drift detection
- **4**: Permission errors
- **5**: Timeout errors
- **130**: User cancellation (Ctrl+C)

### Error Message Structure
1. **Clear Problem Statement**: What went wrong
2. **Actionable Suggestions**: How to fix it
3. **Related Commands**: Helper commands for resolution
4. **Context Information**: File paths, attempted locations
5. **Examples**: Valid usage patterns

### Error Recovery Features
- **Suggestion Engine**: "Did you mean..." for typos
- **Location Reporting**: Shows all attempted file/template locations
- **Batch Error Reporting**: Multiple validation errors in single output
- **Contextual Help**: Error-specific help sections
- **Resource Cleanup**: Removes partial artifacts on failure

## Help System Structure

### Multi-Level Help Architecture
1. **Global Help** (`kgen --help`): Tool overview, main commands
2. **Command Help** (`kgen <tool> --help`): Tool-specific commands
3. **Subcommand Help** (`kgen <tool> <verb> --help`): Detailed argument info
4. **Generator Help** (`kgen generators help <name>`): Generator-specific info
5. **Interactive Help**: Real-time contextual assistance

### Help Features
- **Progressive Disclosure**: Basic → Detailed → Advanced
- **Search Functionality**: Find relevant help content
- **Export Capabilities**: Markdown, JSON formats
- **Multi-language Support**: Localized help content
- **Context Awareness**: Suggestions based on current directory
- **Integration**: Works with shell autocompletion

### Help Content Structure
- **Usage Patterns**: Clear command syntax
- **Argument Details**: Required (*), optional, defaults, types
- **Examples**: Complete working examples
- **Troubleshooting**: Common issues and solutions
- **Related Commands**: Cross-references to relevant functionality

## Command Chaining Capabilities

### Supported Patterns
1. **Sequential Execution**: `cmd1 && cmd2 && cmd3`
2. **Conditional Chains**: Success/failure based execution
3. **Parallel Processing**: Multiple operations concurrently
4. **Data Pipelines**: Output from one command feeds into next

### Pipeline Features
- **Data Flow**: Intermediate file preservation
- **Error Recovery**: Retry mechanisms with fallbacks
- **Performance Monitoring**: Execution time and resource usage
- **Variable Propagation**: Custom variables through chain
- **Integrity Maintenance**: Data consistency across stages

### Example Workflows
```bash
# Validation → Generation → Verification
kgen validate graph source.ttl && \
kgen artifact generate --graph source.ttl --output stage1/ && \
kgen validate artifacts stage1/ --exit-code

# Hash-based Pipeline
kgen graph hash source.ttl > source.hash && \
kgen artifact generate --graph source.ttl --output stage1/ && \
kgen artifact drift stage1/ --baseline source.hash
```

## Performance and Optimization

### Performance Features
- **Caching System**: Help content, validation results
- **Parallel Processing**: Multi-file operations
- **Resource Monitoring**: Memory and CPU usage
- **Timeout Management**: Configurable operation timeouts
- **Progress Indicators**: Long-running operation feedback

### Benchmarking
- **Target**: Operations complete within 5000ms for typical graphs
- **Memory**: Reasonable resource utilization
- **Scalability**: Handles large knowledge graphs efficiently

## Integration Points

### CI/CD Integration
- **Exit Code Standards**: Consistent across all commands
- **Drift Detection**: Pipeline gate functionality
- **Batch Processing**: Non-interactive operation support
- **Logging**: Structured output for automation

### Development Workflow
- **Watch Mode**: Continuous monitoring for changes
- **Real-time Notifications**: Immediate feedback on modifications
- **Dependency Tracking**: Understand artifact relationships
- **Version Compatibility**: Generator version requirements

## Security and Safety

### Input Validation
- **File Path Validation**: Prevents directory traversal
- **Template Security**: Safe template processing
- **Variable Sanitization**: Safe variable substitution
- **Permission Checking**: Validates write permissions

### Error Safety
- **Partial File Cleanup**: Removes incomplete artifacts
- **Atomic Operations**: Complete success or full rollback
- **Sensitive Information**: Redacted from logs and errors
- **Resource Limits**: Prevents resource exhaustion

## Extension Points

### Generator System
- **Manifest Structure**: Standardized generator definitions
- **Variable System**: Type validation, defaults, constraints
- **Template Engine**: Support for multiple template formats
- **Plugin Architecture**: Custom generator integration

### Configuration System
- **Hierarchical Config**: Project, user, system levels
- **Environment Integration**: Environment variable support
- **Validation**: Configuration file syntax validation
- **Override Mechanisms**: Command-line option precedence

This specification represents the complete CLI interface as defined by the BDD feature files, ensuring deterministic, verifiable, and user-friendly knowledge graph artifact generation.