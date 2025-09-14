/**
 * Test Fixtures for KGEN
 *
 * Provides standardized test data, sample files, and fixture utilities
 * for consistent testing across the KGEN test suite.
 */

export * from "./knowledge-graphs.js";
export * from "./templates.js";
export * from "./configs.js";
export * from "./artifacts.js";
export * from "./shacl-rules.js";

/**
 * Load fixture from file
 */
export async function loadFixture(fixtureName) {
  const fs = await import("fs/promises");
  const path = await import("path");

  const fixturePath = path.join(__dirname, `${fixtureName}.fixture`);
  return await fs.readFile(fixturePath, "utf-8");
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
  const fs = await import("fs/promises");
  const path = await import("path");

  const fixturePath = path.join(__dirname, `${fixtureName}.fixture`);
  await fs.mkdir(path.dirname(fixturePath), { recursive: true });
  await fs.writeFile(fixturePath, content, "utf-8");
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


