/**
 * Test Fixtures for KGEN
 *
 * Provides standardized test data, sample files, and fixture utilities
 * for consistent testing across the KGEN test suite.
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readFile, writeFile, mkdir } from 'fs/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export * from "./knowledge-graphs.js";
export * from "./templates.js";
export * from "./configs.js";
export * from "./artifacts.js";
export * from "./shacl-rules.js";

/**
 * Load fixture from file
 */
export async function loadFixture(fixtureName) {
  const fixturePath = join(__dirname, `${fixtureName}.fixture`);
  return await readFile(fixturePath, "utf-8");
}

/**
 * Load JSON fixture
 */
export async function loadJsonFixture(fixtureName) {
  const content = await loadFixture(fixtureName);
  return JSON.parse(content);
}

/**
 * Save fixture to file (for test data generation)
 */
export async function saveFixture(fixtureName, content) {
  const fixturePath = join(__dirname, `${fixtureName}.fixture`);
  await mkdir(dirname(fixturePath), { recursive: true });
  await writeFile(fixturePath, content, "utf-8");
}

/**
 * Generate fixture variations
 */
export function generateFixtureVariations(baseFixture, variations) {
  return variations.map((variation) => ({
    ...baseFixture,
    ...variation,
  }));
}