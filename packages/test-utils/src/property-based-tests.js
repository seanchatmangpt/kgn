/**
 * Property-Based Testing for KGEN Normalizers
 *
 * This module provides property-based testing utilities for KGEN's core normalizers:
 * - RDF triple normalization
 * - JSON-LD canonicalization
 * - Turtle serialization consistency
 * - Template variable normalization
 * - URI/IRI normalization
 *
 * Property-based testing generates random inputs to verify invariant properties
 * that should hold regardless of input values.
 */

import { vi } from 'vitest';
import { randomBytes } from 'crypto';
import { performance } from 'perf_hooks';

/**
 * Random Data Generators for Property Testing
 */
export class PropertyGenerators {
  constructor(options = {}) {
    this.seed = options.seed || Date.now();
    this.maxStringLength = options.maxStringLength || 100;
    this.maxArrayLength = options.maxArrayLength || 20;
    this.maxObjectDepth = options.maxObjectDepth || 5;
    this.rng = this.seedRandom(this.seed);
  }

  /**
   * Seeded random number generator for reproducible tests
   */
  seedRandom(seed) {
    let state = seed;
    return () => {
      state = (state * 9301 + 49297) % 233280;
      return state / 233280;
    };
  }

  /**
   * Generate random string
   */
  string(minLength = 1, maxLength = null) {
    maxLength = maxLength || this.maxStringLength;
    const length = Math.floor(this.rng() * (maxLength - minLength + 1)) + minLength;
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(this.rng() * chars.length));
    }
    return result;
  }

  /**
   * Generate random integer
   */
  integer(min = 0, max = 1000) {
    return Math.floor(this.rng() * (max - min + 1)) + min;
  }

  /**
   * Generate random boolean
   */
  boolean() {
    return this.rng() < 0.5;
  }

  /**
   * Generate random array
   */
  array(generator, minLength = 0, maxLength = null) {
    maxLength = maxLength || this.maxArrayLength;
    const length = Math.floor(this.rng() * (maxLength - minLength + 1)) + minLength;
    const result = [];
    for (let i = 0; i < length; i++) {
      result.push(generator());
    }
    return result;
  }

  /**
   * Generate random object
   */
  object(keyGen = () => this.string(1, 20), valueGen = () => this.string(), depth = 0) {
    if (depth >= this.maxObjectDepth) {
      return this.string();
    }

    const keys = this.array(() => keyGen(), 1, 10);
    const result = {};
    keys.forEach(key => {
      if (this.rng() < 0.3 && depth < this.maxObjectDepth - 1) {
        result[key] = this.object(keyGen, valueGen, depth + 1);
      } else {
        result[key] = valueGen();
      }
    });
    return result;
  }

  /**
   * Generate random URI
   */
  uri() {
    const schemes = ['http', 'https', 'urn', 'mailto', 'file'];
    const scheme = schemes[Math.floor(this.rng() * schemes.length)];

    if (scheme === 'urn') {
      return `urn:${this.string(3, 10)}:${this.string(5, 20)}`;
    }
    if (scheme === 'mailto') {
      return `mailto:${this.string(3, 10)}@${this.string(3, 15)}.com`;
    }

    const host = `${this.string(3, 15)}.${this.boolean() ? 'com' : 'org'}`;
    const path = this.array(() => this.string(1, 10), 0, 3).join('/');
    return `${scheme}://${host}/${path}`;
  }

  /**
   * Generate random RDF triple
   */
  rdfTriple() {
    const subjectType = this.rng() < 0.8 ? 'uri' : 'blank';
    const subject = subjectType === 'uri' ? this.uri() : `_:${this.string(3, 10)}`;

    return {
      subject,
      predicate: this.uri(),
      object: this.rng() < 0.6 ? this.uri() : this.rdfLiteral()
    };
  }

  /**
   * Generate random RDF literal
   */
  rdfLiteral() {
    const value = this.string(1, 50);
    const hasLang = this.rng() < 0.3;
    const hasType = this.rng() < 0.4 && !hasLang;

    let result = `"${value}"`;
    if (hasLang) {
      result += `@${this.string(2, 5).toLowerCase()}`;
    } else if (hasType) {
      result += `^^<${this.uri()}>`;
    }

    return result;
  }

  /**
   * Generate random JSON-LD document
   */
  jsonLD() {
    const context = {};
    const contextKeys = this.array(() => this.string(3, 10), 1, 5);
    contextKeys.forEach(key => {
      context[key] = this.uri();
    });

    return {
      '@context': context,
      '@id': this.uri(),
      '@type': this.uri(),
      ...this.object(() => this.string(3, 15), () => {
        if (this.rng() < 0.3) {
          return { '@id': this.uri() };
        }
        return this.string();
      })
    };
  }

  /**
   * Generate random template data
   */
  templateData() {
    return {
      title: this.string(5, 30),
      description: this.string(20, 100),
      items: this.array(() => ({
        name: this.string(3, 20),
        value: this.rng() < 0.5 ? this.string() : this.integer(1, 1000),
        active: this.boolean()
      }), 1, 10),
      metadata: this.object(
        () => this.string(3, 15),
        () => this.rng() < 0.5 ? this.string() : this.integer()
      )
    };
  }

  /**
   * Generate one of several types randomly
   */
  oneOf(...generators) {
    const generator = generators[Math.floor(this.rng() * generators.length)];
    return generator();
  }

  /**
   * Generate maybe value (null or generated value)
   */
  maybe(generator, nullProbability = 0.1) {
    return this.rng() < nullProbability ? null : generator();
  }
}

/**
 * Property-Based Test Runner
 */
export class PropertyTestRunner {
  constructor(options = {}) {
    this.iterations = options.iterations || 100;
    this.seed = options.seed || Date.now();
    this.shrinkIterations = options.shrinkIterations || 20;
    this.timeout = options.timeout || 1000; // ms per property
    this.stats = {
      propertiesRun: 0,
      totalIterations: 0,
      failures: 0,
      shrinkingAttempts: 0
    };
  }

  /**
   * Test a property with generated inputs
   */
  async testProperty(propertyName, generator, propertyFunction, options = {}) {
    const startTime = performance.now();
    const iterations = options.iterations || this.iterations;
    const seed = options.seed || this.seed;

    this.stats.propertiesRun++;
    this.stats.totalIterations += iterations;

    const generators = new PropertyGenerators({ seed });
    const failures = [];

    for (let i = 0; i < iterations; i++) {
      try {
        const input = generator(generators);
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Property test timeout')), this.timeout)
        );

        const testPromise = Promise.resolve(propertyFunction(input));
        await Promise.race([testPromise, timeoutPromise]);

      } catch (error) {
        failures.push({
          iteration: i,
          input,
          error: error.message,
          seed: seed + i
        });
        this.stats.failures++;

        // Try to shrink the failing case
        if (options.shrink !== false) {
          const shrunk = await this.shrinkFailure(generator, propertyFunction, input, error);
          if (shrunk) {
            failures[failures.length - 1].shrunk = shrunk;
          }
        }
      }
    }

    const executionTime = performance.now() - startTime;

    if (failures.length > 0) {
      const error = new Error(`Property "${propertyName}" failed ${failures.length}/${iterations} times`);
      error.failures = failures;
      error.executionTime = executionTime;
      throw error;
    }

    return {
      success: true,
      iterations,
      executionTime,
      property: propertyName
    };
  }

  /**
   * Attempt to shrink a failing test case to minimal failing input
   */
  async shrinkFailure(generator, propertyFunction, originalInput, originalError) {
    this.stats.shrinkingAttempts++;

    let currentInput = originalInput;
    let shrinkAttempts = 0;
    const maxShrinkAttempts = this.shrinkIterations;

    while (shrinkAttempts < maxShrinkAttempts) {
      const shrunkInput = this.shrinkInput(currentInput);

      if (this.inputsEqual(shrunkInput, currentInput)) {
        break; // Can't shrink further
      }

      try {
        await Promise.resolve(propertyFunction(shrunkInput));
        break; // Shrunk input passes, so current input is minimal
      } catch (error) {
        currentInput = shrunkInput; // Continue shrinking
        shrinkAttempts++;
      }
    }

    return this.inputsEqual(currentInput, originalInput) ? null : currentInput;
  }

  /**
   * Shrink input to smaller equivalent
   */
  shrinkInput(input) {
    if (typeof input === 'string') {
      return input.length > 1 ? input.slice(0, Math.floor(input.length / 2)) : '';
    }

    if (typeof input === 'number') {
      return Math.floor(input / 2);
    }

    if (Array.isArray(input)) {
      if (input.length > 1) {
        return input.slice(0, Math.floor(input.length / 2));
      }
      return [];
    }

    if (input && typeof input === 'object') {
      const keys = Object.keys(input);
      if (keys.length > 1) {
        const newObj = {};
        keys.slice(0, Math.floor(keys.length / 2)).forEach(key => {
          newObj[key] = input[key];
        });
        return newObj;
      }
      return {};
    }

    return input;
  }

  /**
   * Check if two inputs are equivalent
   */
  inputsEqual(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }

  /**
   * Get test statistics
   */
  getStats() {
    return { ...this.stats };
  }

  /**
   * Reset statistics
   */
  resetStats() {
    this.stats = {
      propertiesRun: 0,
      totalIterations: 0,
      failures: 0,
      shrinkingAttempts: 0
    };
  }
}

/**
 * KGEN-Specific Property Tests
 */
export class KGENPropertyTests {
  constructor(normalizers, options = {}) {
    this.normalizers = normalizers;
    this.runner = new PropertyTestRunner(options);
  }

  /**
   * Test RDF triple normalization idempotency
   */
  async testRDFNormalizationIdempotency() {
    return this.runner.testProperty(
      'RDF normalization idempotency',
      (gen) => gen.rdfTriple(),
      async (triple) => {
        const normalized1 = await this.normalizers.rdf.normalize(triple);
        const normalized2 = await this.normalizers.rdf.normalize(normalized1);

        if (JSON.stringify(normalized1) !== JSON.stringify(normalized2)) {
          throw new Error('RDF normalization is not idempotent');
        }
      }
    );
  }

  /**
   * Test JSON-LD canonicalization consistency
   */
  async testJSONLDCanonicalization() {
    return this.runner.testProperty(
      'JSON-LD canonicalization consistency',
      (gen) => gen.jsonLD(),
      async (jsonLD) => {
        const canonical1 = await this.normalizers.jsonLD.canonicalize(jsonLD);
        const canonical2 = await this.normalizers.jsonLD.canonicalize(canonical1);

        if (JSON.stringify(canonical1) !== JSON.stringify(canonical2)) {
          throw new Error('JSON-LD canonicalization is inconsistent');
        }
      }
    );
  }

  /**
   * Test Turtle serialization determinism
   */
  async testTurtleSerializationDeterminism() {
    return this.runner.testProperty(
      'Turtle serialization determinism',
      (gen) => gen.array(() => gen.rdfTriple(), 1, 20),
      async (triples) => {
        const serialized1 = await this.normalizers.turtle.serialize(triples);
        const serialized2 = await this.normalizers.turtle.serialize(triples);

        if (serialized1 !== serialized2) {
          throw new Error('Turtle serialization is not deterministic');
        }

        // Test that re-parsing produces equivalent triples
        const parsed = await this.normalizers.turtle.parse(serialized1);
        if (parsed.length !== triples.length) {
          throw new Error('Turtle round-trip parsing failed');
        }
      }
    );
  }

  /**
   * Test URI normalization consistency
   */
  async testURINormalization() {
    return this.runner.testProperty(
      'URI normalization consistency',
      (gen) => gen.uri(),
      async (uri) => {
        const normalized1 = await this.normalizers.uri.normalize(uri);
        const normalized2 = await this.normalizers.uri.normalize(normalized1);

        if (normalized1 !== normalized2) {
          throw new Error('URI normalization is not consistent');
        }

        // Normalized URIs should be valid
        if (!this.isValidURI(normalized1)) {
          throw new Error('Normalized URI is invalid');
        }
      }
    );
  }

  /**
   * Test template variable normalization
   */
  async testTemplateVariableNormalization() {
    return this.runner.testProperty(
      'Template variable normalization',
      (gen) => gen.templateData(),
      async (templateData) => {
        const normalized = await this.normalizers.template.normalizeVariables(templateData);

        // All values should be strings or primitives
        this.assertValidTemplateData(normalized);

        // Normalization should be idempotent
        const normalized2 = await this.normalizers.template.normalizeVariables(normalized);
        if (JSON.stringify(normalized) !== JSON.stringify(normalized2)) {
          throw new Error('Template normalization is not idempotent');
        }
      }
    );
  }

  /**
   * Test semantic preservation during normalization
   */
  async testSemanticPreservation() {
    return this.runner.testProperty(
      'Semantic preservation during normalization',
      (gen) => gen.jsonLD(),
      async (jsonLD) => {
        const original = await this.normalizers.semantic.extractTriples(jsonLD);
        const normalized = await this.normalizers.jsonLD.canonicalize(jsonLD);
        const fromNormalized = await this.normalizers.semantic.extractTriples(normalized);

        // Should have same number of triples
        if (original.length !== fromNormalized.length) {
          throw new Error('Normalization changed semantic content');
        }

        // Should have equivalent semantic content
        const originalSet = new Set(original.map(t => this.tripleToString(t)));
        const normalizedSet = new Set(fromNormalized.map(t => this.tripleToString(t)));

        if (originalSet.size !== normalizedSet.size) {
          throw new Error('Normalization lost semantic information');
        }
      }
    );
  }

  /**
   * Run all KGEN property tests
   */
  async runAllTests() {
    const tests = [
      () => this.testRDFNormalizationIdempotency(),
      () => this.testJSONLDCanonicalization(),
      () => this.testTurtleSerializationDeterminism(),
      () => this.testURINormalization(),
      () => this.testTemplateVariableNormalization(),
      () => this.testSemanticPreservation()
    ];

    const results = [];
    let totalTime = 0;

    for (const test of tests) {
      try {
        const result = await test();
        results.push(result);
        totalTime += result.executionTime;
      } catch (error) {
        results.push({
          success: false,
          error: error.message,
          failures: error.failures,
          executionTime: error.executionTime || 0
        });
        totalTime += error.executionTime || 0;
      }
    }

    return {
      results,
      summary: {
        total: tests.length,
        passed: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
        totalTime,
        stats: this.runner.getStats()
      }
    };
  }

  // Helper methods
  isValidURI(uri) {
    try {
      new URL(uri);
      return true;
    } catch {
      return /^urn:|^mailto:/.test(uri);
    }
  }

  assertValidTemplateData(data) {
    const assertValue = (value, path = '') => {
      if (value === null || value === undefined) return;

      const type = typeof value;
      if (['string', 'number', 'boolean'].includes(type)) return;

      if (Array.isArray(value)) {
        value.forEach((item, index) => assertValue(item, `${path}[${index}]`));
        return;
      }

      if (type === 'object') {
        Object.entries(value).forEach(([key, val]) => {
          assertValue(val, path ? `${path}.${key}` : key);
        });
        return;
      }

      throw new Error(`Invalid template data type at ${path}: ${type}`);
    };

    assertValue(data);
  }

  tripleToString(triple) {
    return `${triple.subject} ${triple.predicate} ${triple.object}`;
  }
}

/**
 * Create property test suite for KGEN normalizers
 */
export function createPropertyTestSuite(normalizers, options = {}) {
  return new KGENPropertyTests(normalizers, options);
}

/**
 * Quick property test for single function
 */
export async function quickPropertyTest(name, generator, testFunction, iterations = 50) {
  const runner = new PropertyTestRunner({ iterations });
  return runner.testProperty(name, generator, testFunction);
}

export default {
  PropertyGenerators,
  PropertyTestRunner,
  KGENPropertyTests,
  createPropertyTestSuite,
  quickPropertyTest
};