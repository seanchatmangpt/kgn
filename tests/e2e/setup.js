/**
 * E2E Test Setup
 *
 * Global setup for end-to-end tests
 */

import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Set deterministic environment
process.env.DETERMINISTIC = 'true';
process.env.TZ = 'UTC';
process.env.LC_ALL = 'C.UTF-8';
process.env.NODE_ENV = 'test';

// Create temp directory for tests
const tempBase = path.join(__dirname, '../../.tmp/e2e');

async function globalSetup() {
  console.log('Setting up E2E test environment...');

  // Create temp directory
  await fs.mkdir(tempBase, { recursive: true });

  // Create mock environment if Ollama not available
  try {
    const response = await fetch('http://localhost:11434/api/tags');
    if (!response.ok) throw new Error('Ollama not responding');
  } catch (e) {
    console.log('Ollama not available, using mock LLM');
    process.env.USE_MOCK_LLM = 'true';
  }

  console.log('E2E test environment ready');
}

async function globalTeardown() {
  console.log('Cleaning up E2E test environment...');

  // Clean temp files older than 1 hour
  try {
    const files = await fs.readdir(tempBase);
    const now = Date.now();

    for (const file of files) {
      const filePath = path.join(tempBase, file);
      const stats = await fs.stat(filePath);
      const age = now - stats.mtimeMs;

      if (age > 3600000) { // 1 hour
        await fs.rm(filePath, { recursive: true, force: true });
      }
    }
  } catch (e) {
    // Ignore cleanup errors
  }

  console.log('E2E test cleanup complete');
}

// Run setup
globalSetup().catch(console.error);

// Register teardown
if (typeof process !== 'undefined') {
  process.on('exit', () => {
    globalTeardown().catch(console.error);
  });
}

export { globalSetup, globalTeardown };