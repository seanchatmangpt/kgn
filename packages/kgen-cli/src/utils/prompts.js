/**
 * Interactive Prompt System for KGEN CLI
 *
 * Provides interactive prompts with validation, autocomplete, and rich user experience
 * while maintaining deterministic output for autonomous agents.
 */

import { readFile } from 'fs/promises';
import { join } from 'path';
import { createInterface } from 'readline';
import { output } from './output.js';

/**
 * Check if terminal supports interactivity
 */
export function isInteractive() {
  return process.stdin.isTTY && process.stdout.isTTY && !process.env.CI;
}

/**
 * Create readline interface with rich features
 */
function createReadline() {
  return createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: true
  });
}

/**
 * Enhanced prompt with validation and error recovery
 */
export async function prompt(message, options = {}) {
  const {
    type = 'input',
    required = false,
    default: defaultValue,
    validate,
    choices,
    multiline = false,
    mask = false,
    pattern,
    min,
    max,
    helpText
  } = options;

  // Non-interactive mode - return default or error
  if (!isInteractive()) {
    if (defaultValue !== undefined) {
      return defaultValue;
    }
    if (required) {
      throw new Error(`Interactive prompt required for '${message}' but terminal is not interactive. Use command line arguments instead.`);
    }
    return null;
  }

  const rl = createReadline();

  try {
    let attempts = 0;
    const maxAttempts = 3;

    while (attempts < maxAttempts) {
      attempts++;

      // Format prompt message
      let promptMessage = message;
      if (type === 'boolean') {
        promptMessage += ' (y/n)';
      } else if (defaultValue !== undefined) {
        promptMessage += ` (${defaultValue})`;
      }
      if (required) {
        promptMessage += ' *';
      }
      promptMessage += ': ';

      // Show help text if available
      if (helpText && attempts === 1) {
        console.log(`💡 ${helpText}`);
      }

      // Handle choice prompts
      if (choices && type !== 'boolean') {
        console.log('Available options:');
        choices.forEach((choice, index) => {
          console.log(`  ${index + 1}. ${choice}`);
        });
        promptMessage = `Select option (1-${choices.length}): `;
      }

      const answer = await new Promise((resolve) => {
        rl.question(promptMessage, resolve);
      });

      // Handle empty input
      if (!answer.trim()) {
        if (defaultValue !== undefined) {
          rl.close();
          return defaultValue;
        }
        if (required) {
          console.log('❌ This value is required');
          continue;
        }
        rl.close();
        return null;
      }

      // Process answer based on type
      let processedAnswer;
      try {
        processedAnswer = processAnswer(answer, type, choices);
      } catch (error) {
        console.log(`❌ ${error.message}`);
        continue;
      }

      // Validate answer
      try {
        if (validate) {
          const validationResult = await validate(processedAnswer);
          if (validationResult !== true) {
            console.log(`❌ ${validationResult}`);
            continue;
          }
        }

        // Pattern validation
        if (pattern && typeof processedAnswer === 'string') {
          const regex = new RegExp(pattern);
          if (!regex.test(processedAnswer)) {
            console.log(`❌ Value must match pattern: ${pattern}`);
            continue;
          }
        }

        // Range validation for numbers
        if (typeof processedAnswer === 'number') {
          if (min !== undefined && processedAnswer < min) {
            console.log(`❌ Value must be at least ${min}`);
            continue;
          }
          if (max !== undefined && processedAnswer > max) {
            console.log(`❌ Value must be at most ${max}`);
            continue;
          }
        }

        rl.close();
        return processedAnswer;

      } catch (error) {
        console.log(`❌ Validation error: ${error.message}`);
        continue;
      }
    }

    rl.close();
    throw new Error(`Maximum attempts (${maxAttempts}) reached for prompt: ${message}`);

  } catch (error) {
    rl.close();
    throw error;
  }
}

/**
 * Process answer based on type
 */
function processAnswer(answer, type, choices) {
  const trimmed = answer.trim();

  switch (type) {
    case 'boolean':
      const lowerAnswer = trimmed.toLowerCase();
      if (['y', 'yes', '1', 'true'].includes(lowerAnswer)) {
        return true;
      }
      if (['n', 'no', '0', 'false'].includes(lowerAnswer)) {
        return false;
      }
      throw new Error('Please enter y/n, yes/no, 1/0, or true/false');

    case 'number':
      const num = parseFloat(trimmed);
      if (isNaN(num)) {
        throw new Error('Please enter a valid number');
      }
      return num;

    case 'integer':
      const int = parseInt(trimmed, 10);
      if (isNaN(int) || !Number.isInteger(int)) {
        throw new Error('Please enter a valid integer');
      }
      return int;

    case 'choice':
      if (choices) {
        // Handle numeric selection
        const numChoice = parseInt(trimmed, 10);
        if (!isNaN(numChoice) && numChoice >= 1 && numChoice <= choices.length) {
          return choices[numChoice - 1];
        }

        // Handle direct string match
        const directMatch = choices.find(choice => choice.toLowerCase() === trimmed.toLowerCase());
        if (directMatch) {
          return directMatch;
        }

        throw new Error(`Invalid choice. Please select from: ${choices.join(', ')}`);
      }
      return trimmed;

    default:
      return trimmed;
  }
}

/**
 * Multi-step form with conditional logic
 */
export async function form(fields, options = {}) {
  const { conditionalFields = {} } = options;
  const results = {};

  if (!isInteractive()) {
    throw new Error('Interactive forms require a terminal. Use command line arguments instead.');
  }

  console.log('📝 Interactive form - Press Ctrl+C to cancel\n');

  for (const field of fields) {
    const { name, ...fieldOptions } = field;

    // Check conditional logic
    if (conditionalFields[name]) {
      const condition = conditionalFields[name];
      const shouldShow = condition(results);
      if (!shouldShow) {
        continue;
      }
    }

    try {
      const value = await prompt(`${field.label || name}`, fieldOptions);
      if (value !== null) {
        results[name] = value;
      }
    } catch (error) {
      if (error.message.includes('cancelled')) {
        console.log('\n❌ Form cancelled by user');
        process.exit(130);
      }
      throw error;
    }
  }

  return results;
}

/**
 * Confirmation prompt with detailed information
 */
export async function confirm(message, details = {}) {
  if (!isInteractive()) {
    return true; // Default to yes in non-interactive mode
  }

  console.log(`\n${message}\n`);

  // Show details if provided
  if (details.files) {
    console.log('📁 Files to be created/modified:');
    details.files.forEach(file => {
      console.log(`   ${file.path} ${file.action ? `(${file.action})` : ''}`);
    });
    console.log();
  }

  if (details.warnings && details.warnings.length > 0) {
    console.log('⚠️  Warnings:');
    details.warnings.forEach(warning => {
      console.log(`   ${warning}`);
    });
    console.log();
  }

  return await prompt('Continue?', {
    type: 'boolean',
    default: details.default !== undefined ? details.default : true
  });
}

/**
 * Auto-complete suggestions for common values
 */
export class AutoComplete {
  constructor() {
    this.history = new Map();
    this.loadHistory();
  }

  async loadHistory() {
    try {
      const historyFile = join(process.cwd(), '.kgen', 'cli-history.json');
      const data = await readFile(historyFile, 'utf8');
      const parsed = JSON.parse(data);

      for (const [key, values] of Object.entries(parsed)) {
        this.history.set(key, new Set(values));
      }
    } catch (error) {
      // History file doesn't exist yet, that's fine
    }
  }

  addToHistory(key, value) {
    if (!this.history.has(key)) {
      this.history.set(key, new Set());
    }
    this.history.get(key).add(value);
  }

  getSuggestions(key, partial = '') {
    if (!this.history.has(key)) {
      return [];
    }

    const values = Array.from(this.history.get(key));
    if (!partial) {
      return values.slice(0, 5); // Return recent 5
    }

    return values
      .filter(value => value.toLowerCase().includes(partial.toLowerCase()))
      .slice(0, 5);
  }

  async saveHistory() {
    try {
      const historyFile = join(process.cwd(), '.kgen', 'cli-history.json');
      const data = {};

      for (const [key, valueSet] of this.history.entries()) {
        data[key] = Array.from(valueSet).slice(-10); // Keep last 10
      }

      await writeFile(historyFile, JSON.stringify(data, null, 2));
    } catch (error) {
      // Ignore save errors
    }
  }
}

// Global autocomplete instance
export const autoComplete = new AutoComplete();

/**
 * Progress indicator for long operations
 */
export class ProgressIndicator {
  constructor(message, total = 0) {
    this.message = message;
    this.total = total;
    this.current = 0;
    this.startTime = Date.now();

    if (isInteractive()) {
      this.interval = setInterval(() => {
        this.render();
      }, 100);
    }
  }

  render() {
    if (!isInteractive()) return;

    const elapsed = Date.now() - this.startTime;
    const spinner = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'][Math.floor(elapsed / 100) % 10];

    let line = `${spinner} ${this.message}`;

    if (this.total > 0) {
      const percent = Math.floor((this.current / this.total) * 100);
      const bar = '█'.repeat(Math.floor(percent / 5)) + '░'.repeat(20 - Math.floor(percent / 5));
      line += ` [${bar}] ${percent}%`;
    }

    process.stdout.write(`\r${line}`);
  }

  update(current, message) {
    this.current = current;
    if (message) {
      this.message = message;
    }
  }

  complete(message) {
    if (this.interval) {
      clearInterval(this.interval);
    }

    if (isInteractive()) {
      process.stdout.write(`\r✅ ${message || this.message} \n`);
    } else {
      console.log(`✅ ${message || this.message}`);
    }
  }

  error(message) {
    if (this.interval) {
      clearInterval(this.interval);
    }

    if (isInteractive()) {
      process.stdout.write(`\r❌ ${message} \n`);
    } else {
      console.error(`❌ ${message}`);
    }
  }
}