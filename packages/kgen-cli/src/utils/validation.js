/**
 * Validation utilities for KGEN CLI
 *
 * Provides comprehensive validation with helpful error messages and recovery suggestions.
 */

import { existsSync, accessSync, constants } from 'fs';
import { join, basename, dirname, resolve } from 'path';
import { stat } from 'fs/promises';

/**
 * Validation error with recovery suggestions
 */
export class ValidationError extends Error {
  constructor(message, suggestions = [], code = 'VALIDATION_ERROR') {
    super(message);
    this.name = 'ValidationError';
    this.suggestions = suggestions;
    this.code = code;
  }

  toJSON() {
    return {
      error: this.message,
      suggestions: this.suggestions,
      code: this.code
    };
  }
}

/**
 * Validate that a file or directory exists
 */
export function validateExists(path, type = 'file') {
  if (!existsSync(path)) {
    const suggestions = [
      `Check the path: ${path}`,
      'Ensure the file/directory exists',
      'Use an absolute path if relative paths aren\'t working'
    ];

    if (type === 'file') {
      suggestions.push('Use `ls` to list files in the directory');
    }

    throw new ValidationError(
      `${type === 'file' ? 'File' : 'Directory'} not found: ${path}`,
      suggestions,
      'FILE_NOT_FOUND'
    );
  }
}

/**
 * Validate file permissions
 */
export async function validatePermissions(path, mode = 'read') {
  try {
    const modes = {
      read: constants.R_OK,
      write: constants.W_OK,
      execute: constants.X_OK,
      readwrite: constants.R_OK | constants.W_OK
    };

    accessSync(path, modes[mode] || constants.R_OK);
  } catch (error) {
    const suggestions = [
      `Check permissions for: ${path}`,
      `Try: chmod +${mode.charAt(0)} "${path}"`,
      'Run as administrator if needed'
    ];

    throw new ValidationError(
      `Permission denied: cannot ${mode} ${path}`,
      suggestions,
      'PERMISSION_DENIED'
    );
  }
}

/**
 * Validate that destination can be written to
 */
export async function validateDestination(destPath) {
  const resolvedPath = resolve(destPath);
  const parentDir = dirname(resolvedPath);

  // Check if parent directory exists and is writable
  if (!existsSync(parentDir)) {
    throw new ValidationError(
      `Destination directory does not exist: ${parentDir}`,
      [
        `Create the directory: mkdir -p "${parentDir}"`,
        'Ensure parent directories exist',
        'Use an existing directory path'
      ],
      'DEST_DIR_NOT_FOUND'
    );
  }

  try {
    await validatePermissions(parentDir, 'write');
  } catch (error) {
    throw error;
  }

  // Check if file exists (for overwrite warning)
  if (existsSync(resolvedPath)) {
    const stats = await stat(resolvedPath);
    if (stats.isDirectory()) {
      throw new ValidationError(
        `Destination is a directory, not a file: ${resolvedPath}`,
        [
          'Specify a file name, not a directory',
          'Use a different destination path'
        ],
        'DEST_IS_DIRECTORY'
      );
    }
  }

  return true;
}

/**
 * Validate variable names and formats
 */
export function validateVariableName(name) {
  if (!name || typeof name !== 'string') {
    throw new ValidationError(
      'Variable name must be a non-empty string',
      ['Provide a valid variable name'],
      'INVALID_VARIABLE_NAME'
    );
  }

  // Check for valid identifier pattern
  const validPattern = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/;
  if (!validPattern.test(name)) {
    throw new ValidationError(
      `Invalid variable name: ${name}`,
      [
        'Variable names must start with a letter, underscore, or $',
        'Variable names can only contain letters, numbers, underscores, and $',
        'Examples: userName, user_name, $user, USER_NAME'
      ],
      'INVALID_VARIABLE_FORMAT'
    );
  }

  return true;
}

/**
 * Validate file name patterns
 */
export function validateFileName(fileName) {
  if (!fileName || typeof fileName !== 'string') {
    throw new ValidationError(
      'File name must be a non-empty string',
      ['Provide a valid file name'],
      'INVALID_FILE_NAME'
    );
  }

  // Check for invalid characters
  const invalidChars = /[<>:"/\\|?*]/;
  if (invalidChars.test(fileName)) {
    throw new ValidationError(
      `Invalid characters in file name: ${fileName}`,
      [
        'Remove invalid characters: < > : " / \\ | ? *',
        'Use only letters, numbers, dots, hyphens, and underscores',
        'Example: my-component.ts, UserProfile.jsx'
      ],
      'INVALID_FILE_CHARACTERS'
    );
  }

  return true;
}

/**
 * Validate template variable types
 */
export function validateVariableType(value, type, options = {}) {
  const { min, max, pattern, choices } = options;

  switch (type) {
    case 'string':
      if (typeof value !== 'string') {
        throw new ValidationError(
          `Expected string, got ${typeof value}`,
          ['Provide a string value'],
          'INVALID_TYPE'
        );
      }

      if (pattern) {
        const regex = new RegExp(pattern);
        if (!regex.test(value)) {
          throw new ValidationError(
            `String does not match required pattern: ${pattern}`,
            [
              `Current value: ${value}`,
              `Required pattern: ${pattern}`,
              'Adjust the value to match the pattern'
            ],
            'PATTERN_MISMATCH'
          );
        }
      }
      break;

    case 'number':
    case 'integer':
      const num = Number(value);
      if (isNaN(num)) {
        throw new ValidationError(
          `Expected ${type}, got non-numeric value`,
          ['Provide a numeric value', 'Examples: 42, 3.14, -10'],
          'INVALID_TYPE'
        );
      }

      if (type === 'integer' && !Number.isInteger(num)) {
        throw new ValidationError(
          'Expected integer, got decimal number',
          ['Provide a whole number without decimal places'],
          'INVALID_TYPE'
        );
      }

      if (min !== undefined && num < min) {
        throw new ValidationError(
          `Value ${num} is below minimum ${min}`,
          [`Use a value >= ${min}`],
          'VALUE_TOO_LOW'
        );
      }

      if (max !== undefined && num > max) {
        throw new ValidationError(
          `Value ${num} is above maximum ${max}`,
          [`Use a value <= ${max}`],
          'VALUE_TOO_HIGH'
        );
      }
      break;

    case 'boolean':
      if (typeof value !== 'boolean') {
        const stringValue = String(value).toLowerCase();
        const validValues = ['true', 'false', 'yes', 'no', 'y', 'n', '1', '0'];

        if (!validValues.includes(stringValue)) {
          throw new ValidationError(
            `Invalid boolean value: ${value}`,
            [
              'Use: true/false, yes/no, y/n, or 1/0',
              'Examples: true, yes, y, 1 for true values',
              'Examples: false, no, n, 0 for false values'
            ],
            'INVALID_BOOLEAN'
          );
        }
      }
      break;

    case 'choice':
      if (choices && !choices.includes(value)) {
        const suggestions = [
          `Available choices: ${choices.join(', ')}`,
          'Use one of the listed options'
        ];

        // Suggest similar choices
        const similar = choices.filter(choice =>
          choice.toLowerCase().includes(String(value).toLowerCase()) ||
          String(value).toLowerCase().includes(choice.toLowerCase())
        );

        if (similar.length > 0) {
          suggestions.push(`Did you mean: ${similar.join(', ')}?`);
        }

        throw new ValidationError(
          `Invalid choice: ${value}`,
          suggestions,
          'INVALID_CHOICE'
        );
      }
      break;

    default:
      // Custom validation can be added here
      break;
  }

  return true;
}

/**
 * Validate JSON data files
 */
export async function validateDataFile(filePath) {
  validateExists(filePath, 'file');
  await validatePermissions(filePath, 'read');

  try {
    const { readFile } = await import('fs/promises');
    const content = await readFile(filePath, 'utf8');

    let data;
    try {
      data = JSON.parse(content);
    } catch (parseError) {
      throw new ValidationError(
        `Invalid JSON in data file: ${filePath}`,
        [
          'Check JSON syntax for missing commas, quotes, or brackets',
          'Use a JSON validator to identify syntax errors',
          `Parse error: ${parseError.message}`
        ],
        'INVALID_JSON'
      );
    }

    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
      throw new ValidationError(
        'Data file must contain a JSON object, not an array or primitive',
        [
          'Ensure the file contains: { "key": "value", ... }',
          'Not: ["item1", "item2"] or "simple string"'
        ],
        'INVALID_DATA_STRUCTURE'
      );
    }

    return data;
  } catch (error) {
    if (error instanceof ValidationError) {
      throw error;
    }

    throw new ValidationError(
      `Cannot read data file: ${filePath}`,
      [
        'Check file permissions',
        'Ensure file exists and is readable',
        `System error: ${error.message}`
      ],
      'DATA_FILE_READ_ERROR'
    );
  }
}

/**
 * Validate generator exists and is properly configured
 */
export async function validateGenerator(generatorPath) {
  validateExists(generatorPath, 'directory');

  const manifestPath = join(generatorPath, 'generator.json');

  if (!existsSync(manifestPath)) {
    throw new ValidationError(
      `Generator manifest not found: ${manifestPath}`,
      [
        'Create a generator.json file in the generator directory',
        'Ensure the generator is properly configured',
        'Check the generator directory structure'
      ],
      'GENERATOR_MANIFEST_MISSING'
    );
  }

  try {
    const manifest = await validateDataFile(manifestPath);

    // Validate required manifest fields
    const requiredFields = ['name', 'description', 'templates'];
    const missingFields = requiredFields.filter(field => !manifest[field]);

    if (missingFields.length > 0) {
      throw new ValidationError(
        `Generator manifest missing required fields: ${missingFields.join(', ')}`,
        [
          'Add missing fields to generator.json',
          `Required: ${requiredFields.join(', ')}`,
          'Check generator documentation for proper structure'
        ],
        'INVALID_GENERATOR_MANIFEST'
      );
    }

    return manifest;
  } catch (error) {
    if (error instanceof ValidationError) {
      throw error;
    }

    throw new ValidationError(
      'Failed to validate generator manifest',
      [
        'Check generator.json syntax and structure',
        'Ensure required fields are present',
        `Error: ${error.message}`
      ],
      'GENERATOR_VALIDATION_ERROR'
    );
  }
}

/**
 * Validate command arguments and provide suggestions
 */
export function validateCommandArgs(args, command, availableCommands = []) {
  if (!command && availableCommands.length > 0) {
    throw new ValidationError(
      'No command specified',
      [
        `Available commands: ${availableCommands.join(', ')}`,
        'Example: kgen artifact generate --graph graph.ttl',
        'Use --help to see all options'
      ],
      'MISSING_COMMAND'
    );
  }

  if (command && !availableCommands.includes(command)) {
    const suggestions = ['Check available commands with --help'];

    // Find similar commands
    const similar = availableCommands.filter(cmd =>
      cmd.includes(command) || command.includes(cmd) ||
      levenshteinDistance(cmd, command) <= 2
    );

    if (similar.length > 0) {
      suggestions.unshift(`Did you mean: ${similar.join(', ')}?`);
    }

    throw new ValidationError(
      `Unknown command: ${command}`,
      suggestions,
      'UNKNOWN_COMMAND'
    );
  }

  return true;
}

/**
 * Simple Levenshtein distance for command suggestions
 */
function levenshteinDistance(str1, str2) {
  const matrix = [];

  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[str2.length][str1.length];
}

/**
 * Batch validation for multiple values
 */
export async function validateBatch(validations) {
  const errors = [];
  const results = [];

  for (const { validator, value, name } of validations) {
    try {
      const result = await validator(value);
      results.push({ name, result, success: true });
    } catch (error) {
      errors.push({ name, error });
      results.push({ name, error, success: false });
    }
  }

  if (errors.length > 0) {
    const errorMessages = errors.map(({ name, error }) => `${name}: ${error.message}`);
    const allSuggestions = errors.flatMap(({ error }) => error.suggestions || []);

    throw new ValidationError(
      `Multiple validation errors:\n${errorMessages.join('\n')}`,
      [...new Set(allSuggestions)], // Remove duplicates
      'BATCH_VALIDATION_ERROR'
    );
  }

  return results;
}