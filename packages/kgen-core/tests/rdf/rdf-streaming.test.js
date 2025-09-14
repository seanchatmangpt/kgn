/**
 * RDF Streaming Engine Tests
 *
 * Validates memory-efficient streaming RDF processing,
 * compiled filters, and deterministic behavior.
 */

import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { Readable, Writable } from 'stream';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

import { RDFStreamProcessor, StreamingRDFQuery } from '../../src/rdf/optimized-rdf-stream.js';

describe('RDF Streaming Engine', () => {
  let tempDir;
  let processor;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(join(tmpdir(), 'rdf-stream-test-'));
    processor = new RDFStreamProcessor({
      chunkSize: 100,
      maxMemoryUsage: 50 * 1024 * 1024, // 50MB for testing
      deterministicMode: true
    });
  });

  afterEach(async () => {
    await processor.stop();
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  describe('Stream Processing', () => {
    test('should process RDF triples in chunks', async () => {
      const testTriples = `
<http://example.org/person1> <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> <http://example.org/Person> .
<http://example.org/person1> <http://example.org/name> "John Doe" .
<http://example.org/person1> <http://example.org/age> "30"^^<http://www.w3.org/2001/XMLSchema#integer> .
<http://example.org/person2> <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> <http://example.org/Person> .
<http://example.org/person2> <http://example.org/name> "Jane Smith" .
      `.trim();

      const inputStream = Readable.from([testTriples]);
      const outputChunks = [];
      const outputStream = new Writable({
        write(chunk, encoding, callback) {
          outputChunks.push(chunk.toString());
          callback();
        }
      });

      const stats = await processor.processStream(inputStream, [], outputStream);

      expect(stats.processedTriples).toBe(5);
      expect(stats.processedChunks).toBeGreaterThan(0);
      expect(outputChunks.length).toBeGreaterThan(0);
    });

    test('should handle empty streams gracefully', async () => {
      const inputStream = Readable.from(['']);
      const outputStream = new Writable({
        write(chunk, encoding, callback) {
          callback();
        }
      });

      const stats = await processor.processStream(inputStream, [], outputStream);

      expect(stats.processedTriples).toBe(0);
      expect(stats.filteredTriples).toBe(0);
    });

    test('should maintain deterministic order', async () => {
      const testTriples = `
<http://example.org/c> <http://example.org/prop> "C" .
<http://example.org/a> <http://example.org/prop> "A" .
<http://example.org/b> <http://example.org/prop> "B" .
      `.trim();

      const inputStream = Readable.from([testTriples]);
      const outputChunks = [];
      const outputStream = new Writable({
        write(chunk, encoding, callback) {
          outputChunks.push(chunk.toString());
          callback();
        }
      });

      await processor.processStream(inputStream, [], outputStream);

      const output = outputChunks.join('');
      const lines = output.split('\n').filter(line => line.trim() && !line.startsWith('#'));

      // Should be sorted by subject URI
      expect(lines[0]).toContain('<http://example.org/a>');
      expect(lines[1]).toContain('<http://example.org/b>');
      expect(lines[2]).toContain('<http://example.org/c>');
    });
  });

  describe('Compiled Filters', () => {
    test('should compile simple predicate filters', async () => {
      const filters = [
        {
          predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type',
          description: 'Find type statements'
        }
      ];

      const compiledFilters = await processor.compileFilters(filters);

      expect(compiledFilters).toHaveLength(1);
      expect(compiledFilters[0].compiled).toBeDefined();
      expect(compiledFilters[0].type).toBe('simple');
    });

    test('should compile SPARQL patterns to native functions', async () => {
      const filters = [
        {
          sparql: '?s rdf:type ?type',
          description: 'Type pattern'
        }
      ];

      const compiledFilters = await processor.compileFilters(filters);

      expect(compiledFilters).toHaveLength(1);
      expect(compiledFilters[0].compiled).toBeDefined();
      expect(compiledFilters[0].type).toBe('compiled');

      // Test the compiled function
      const mockTriple = {
        predicate: { value: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type' }
      };

      expect(compiledFilters[0].compiled(mockTriple)).toBe(true);
    });

    test('should filter triples effectively', async () => {
      const testTriples = `
<http://example.org/person1> <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> <http://example.org/Person> .
<http://example.org/person1> <http://example.org/name> "John Doe" .
<http://example.org/person1> <http://example.org/age> "30"^^<http://www.w3.org/2001/XMLSchema#integer> .
<http://example.org/document1> <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> <http://example.org/Document> .
      `.trim();

      const filters = [
        {
          predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type'
        }
      ];

      const inputStream = Readable.from([testTriples]);
      const outputStream = new Writable({
        write(chunk, encoding, callback) {
          callback();
        }
      });

      const stats = await processor.processStream(inputStream, filters, outputStream);

      expect(stats.processedTriples).toBe(2); // Only type statements
      expect(stats.filteredTriples).toBe(2); // Name and age filtered out
    });
  });

  describe('Memory Management', () => {
    test('should track memory usage', async () => {
      const testTriples = Array.from({ length: 1000 }, (_, i) =>
        `<http://example.org/item${i}> <http://example.org/value> "Value ${i}" .`
      ).join('\n');

      const inputStream = Readable.from([testTriples]);
      const outputStream = new Writable({
        write(chunk, encoding, callback) {
          callback();
        }
      });

      let memoryUpdates = 0;
      processor.on('memoryUpdate', () => {
        memoryUpdates++;
      });

      const stats = await processor.processStream(inputStream, [], outputStream);

      expect(stats.memoryPeakUsage).toBeGreaterThan(0);
      expect(memoryUpdates).toBeGreaterThan(0);
    });

    test('should handle backpressure', async () => {
      const processor = new RDFStreamProcessor({
        chunkSize: 10,
        backpressureThreshold: 50
      });

      const testTriples = Array.from({ length: 100 }, (_, i) =>
        `<http://example.org/item${i}> <http://example.org/value> "Value ${i}" .`
      ).join('\n');

      const inputStream = Readable.from([testTriples]);
      const outputStream = new Writable({
        write(chunk, encoding, callback) {
          callback();
        }
      });

      let backpressureEvents = 0;
      processor.on('backpressure', () => {
        backpressureEvents++;
      });

      await processor.processStream(inputStream, [], outputStream);

      expect(backpressureEvents).toBeGreaterThan(0);
    });
  });

  describe('Deterministic Processing', () => {
    test('should produce identical output across runs', async () => {
      const testTriples = `
<http://example.org/z> <http://example.org/prop> "Z" .
<http://example.org/a> <http://example.org/prop> "A" .
<http://example.org/m> <http://example.org/prop> "M" .
      `.trim();

      const results = [];

      for (let run = 0; run < 3; run++) {
        const processor = new RDFStreamProcessor({ deterministicMode: true });
        const inputStream = Readable.from([testTriples]);
        const outputChunks = [];
        const outputStream = new Writable({
          write(chunk, encoding, callback) {
            outputChunks.push(chunk.toString());
            callback();
          }
        });

        await processor.processStream(inputStream, [], outputStream);
        results.push(outputChunks.join(''));
      }

      // All runs should produce identical output
      expect(results[0]).toBe(results[1]);
      expect(results[1]).toBe(results[2]);
    });

    test('should use deterministic timestamps in deterministic mode', async () => {
      const processor = new RDFStreamProcessor({
        deterministicMode: true,
        chunkSize: 1
      });

      const testTriples = '<http://example.org/a> <http://example.org/prop> "A" .';
      const inputStream = Readable.from([testTriples]);
      const outputChunks = [];
      const outputStream = new Writable({
        write(chunk, encoding, callback) {
          outputChunks.push(chunk.toString());
          callback();
        }
      });

      await processor.processStream(inputStream, [], outputStream);

      const output = outputChunks.join('');

      // Should contain deterministic timestamp
      expect(output).toContain('2024-01-01T00:00:00.000Z');
    });
  });

  describe('Error Handling', () => {
    test('should handle malformed RDF gracefully', async () => {
      const malformedRDF = 'This is not valid RDF';

      const inputStream = Readable.from([malformedRDF]);
      const outputStream = new Writable({
        write(chunk, encoding, callback) {
          callback();
        }
      });

      await expect(
        processor.processStream(inputStream, [], outputStream)
      ).rejects.toThrow();
    });

    test('should emit error events for processing failures', async () => {
      const processor = new RDFStreamProcessor();

      let errorEmitted = false;
      processor.on('error', () => {
        errorEmitted = true;
      });

      const inputStream = Readable.from(['invalid RDF']);
      const outputStream = new Writable({
        write(chunk, encoding, callback) {
          callback();
        }
      });

      try {
        await processor.processStream(inputStream, [], outputStream);
      } catch (error) {
        expect(errorEmitted).toBe(true);
      }
    });
  });
});

describe('Streaming RDF Query', () => {
  let query;
  let tempDir;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(join(tmpdir(), 'rdf-query-test-'));
    query = new StreamingRDFQuery({
      resultLimit: 100,
      deterministicMode: true
    });
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  test('should execute simple pattern queries', async () => {
    const testTriples = `
<http://example.org/person1> <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> <http://example.org/Person> .
<http://example.org/person1> <http://example.org/name> "John Doe" .
<http://example.org/person2> <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> <http://example.org/Person> .
    `.trim();

    const inputStream = Readable.from([testTriples]);

    const pattern = {
      subject: '?s',
      predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type',
      object: '?o'
    };

    const results = await query.query(inputStream, pattern);

    expect(results).toHaveLength(2);
    expect(results.every(r => r.predicate.value === 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type')).toBe(true);
  });

  test('should respect result limits for memory efficiency', async () => {
    const query = new StreamingRDFQuery({ resultLimit: 2 });

    const testTriples = Array.from({ length: 10 }, (_, i) =>
      `<http://example.org/item${i}> <http://example.org/type> <http://example.org/Item> .`
    ).join('\n');

    const inputStream = Readable.from([testTriples]);

    const pattern = {
      subject: '?s',
      predicate: 'http://example.org/type',
      object: '?o'
    };

    const results = await query.query(inputStream, pattern);

    expect(results).toHaveLength(2); // Limited to 2 results
  });

  test('should convert patterns to filters correctly', () => {
    const pattern = {
      subject: 'http://example.org/specific',
      predicate: '?p',
      object: '?o'
    };

    const filters = query.patternToFilters(pattern);

    expect(filters).toHaveLength(1);
    expect(filters[0].subject).toBe('http://example.org/specific');
  });
});

describe('Performance Tests', () => {
  test('should handle large datasets efficiently', async () => {
    const processor = new RDFStreamProcessor({
      chunkSize: 1000,
      maxMemoryUsage: 100 * 1024 * 1024, // 100MB
      enableCompiledFilters: true
    });

    // Generate large dataset
    const largeTriples = Array.from({ length: 10000 }, (_, i) =>
      `<http://example.org/item${i}> <http://example.org/value> "Value ${i}" .`
    ).join('\n');

    const inputStream = Readable.from([largeTriples]);
    const outputStream = new Writable({
      write(chunk, encoding, callback) {
        callback();
      }
    });

    const startTime = Date.now();
    const stats = await processor.processStream(inputStream, [], outputStream);
    const processingTime = Date.now() - startTime;

    expect(stats.processedTriples).toBe(10000);
    expect(processingTime).toBeLessThan(10000); // Should complete within 10 seconds
    expect(stats.memoryPeakUsage).toBeLessThan(100 * 1024 * 1024); // Stay within limit
  }, 15000); // 15 second timeout

  test('should demonstrate filter compilation performance benefit', async () => {
    const testTriples = Array.from({ length: 5000 }, (_, i) =>
      `<http://example.org/item${i}> <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> <http://example.org/Item> .`
    ).join('\n');

    const filters = [
      {
        predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type'
      }
    ];

    // Test with compiled filters
    const compiledProcessor = new RDFStreamProcessor({
      enableCompiledFilters: true,
      chunkSize: 1000
    });

    const inputStream1 = Readable.from([testTriples]);
    const outputStream1 = new Writable({
      write(chunk, encoding, callback) {
        callback();
      }
    });

    const startTime1 = Date.now();
    await compiledProcessor.processStream(inputStream1, filters, outputStream1);
    const compiledTime = Date.now() - startTime1;

    // Test without compiled filters (runtime evaluation)
    const runtimeProcessor = new RDFStreamProcessor({
      enableCompiledFilters: false,
      chunkSize: 1000
    });

    const inputStream2 = Readable.from([testTriples]);
    const outputStream2 = new Writable({
      write(chunk, encoding, callback) {
        callback();
      }
    });

    const startTime2 = Date.now();
    await runtimeProcessor.processStream(inputStream2, filters, outputStream2);
    const runtimeTime = Date.now() - startTime2;

    // Compiled filters should be faster (or at least not significantly slower)
    expect(compiledTime).toBeLessThanOrEqual(runtimeTime * 1.2); // 20% tolerance
  }, 20000); // 20 second timeout
});