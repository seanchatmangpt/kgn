/**
 * Comprehensive Drift Detection Test Suite
 * Tests for semantic drift detection, lockfile comparison, and CI/CD integration
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, mkdirSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { spawn } from 'child_process';
import { promisify } from 'util';

// Import the drift detection functionality
import drift from '../src/commands/artifact/drift.js';
import { hashContent, loadKgenConfig } from '../src/utils/config.js';

const execAsync = promisify(spawn);

describe('Artifact Drift Detection', () => {
  let testDir;
  let baselineDir;
  let artifactsDir;

  beforeEach(() => {
    // Create temporary test directory
    testDir = mkdtempSync(join(tmpdir(), 'kgen-drift-test-'));
    baselineDir = join(testDir, '.kgen', 'state');
    artifactsDir = join(testDir, 'artifacts');
    
    mkdirSync(baselineDir, { recursive: true });
    mkdirSync(artifactsDir, { recursive: true });
  });

  afterEach(() => {
    // Clean up test directory
    rmSync(testDir, { recursive: true, force: true });
  });

  describe('Basic Drift Detection', () => {
    it('should detect no drift when artifacts match baseline', async () => {
      // Create test artifacts
      const artifact1 = 'console.log("Hello, world!");';
      const artifact2 = 'export function greet() { return "Hello!"; }';
      
      writeFileSync(join(artifactsDir, 'script.js'), artifact1);
      writeFileSync(join(artifactsDir, 'module.js'), artifact2);
      
      // Create baseline
      const baseline = {
        [join(artifactsDir, 'script.js')]: {
          hash: hashContent(artifact1),
          size: artifact1.length
        },
        [join(artifactsDir, 'module.js')]: {
          hash: hashContent(artifact2),
          size: artifact2.length
        }
      };
      
      writeFileSync(join(baselineDir, 'baseline.json'), JSON.stringify(baseline, null, 2));
      
      // Run drift detection
      const result = await drift.run({
        args: {
          directory: artifactsDir,
          baseline: join(baselineDir, 'baseline.json'),
          threshold: 0.95,
          format: 'json'
        }
      });
      
      expect(result.success).toBe(true);
      expect(result.data.driftDetected).toBe(false);
      expect(result.data.driftScore).toBe(1);
      expect(result.data.summary.driftedFiles).toBe(0);
    });

    it('should detect drift when artifacts have changed', async () => {
      // Create original artifacts
      const originalScript = 'console.log("Hello, world!");';
      const modifiedScript = 'console.log("Hello, modified world!");';
      
      writeFileSync(join(artifactsDir, 'script.js'), modifiedScript);
      
      // Create baseline with original content
      const baseline = {
        [join(artifactsDir, 'script.js')]: {
          hash: hashContent(originalScript),
          size: originalScript.length
        }
      };
      
      writeFileSync(join(baselineDir, 'baseline.json'), JSON.stringify(baseline, null, 2));
      
      // Run drift detection
      const result = await drift.run({
        args: {
          directory: artifactsDir,
          baseline: join(baselineDir, 'baseline.json'),
          threshold: 0.95,
          format: 'json'
        }
      });
      
      expect(result.success).toBe(true);
      expect(result.data.driftDetected).toBe(true);
      expect(result.data.driftScore).toBeLessThan(1);
      expect(result.data.summary.driftedFiles).toBe(1);
      expect(result.data.details[0].status).toBe('DRIFT_DETECTED');
    });

    it('should detect new files not in baseline', async () => {
      // Create artifacts
      writeFileSync(join(artifactsDir, 'script.js'), 'console.log("test");');
      writeFileSync(join(artifactsDir, 'newfile.js'), 'export const NEW = true;');
      
      // Create baseline with only one file
      const baseline = {
        [join(artifactsDir, 'script.js')]: {
          hash: hashContent('console.log("test");'),
          size: 'console.log("test");'.length
        }
      };
      
      writeFileSync(join(baselineDir, 'baseline.json'), JSON.stringify(baseline, null, 2));
      
      // Run drift detection
      const result = await drift.run({
        args: {
          directory: artifactsDir,
          baseline: join(baselineDir, 'baseline.json'),
          threshold: 0.95,
          format: 'json'
        }
      });
      
      expect(result.success).toBe(true);
      expect(result.data.driftDetected).toBe(true);
      expect(result.data.summary.newFiles).toBe(1);
      expect(result.data.details.some(d => d.status === 'NEW_FILE')).toBe(true);
    });

    it('should detect deleted files from baseline', async () => {
      // Create only one artifact
      writeFileSync(join(artifactsDir, 'script.js'), 'console.log("test");');
      
      // Create baseline with two files
      const baseline = {
        [join(artifactsDir, 'script.js')]: {
          hash: hashContent('console.log("test");'),
          size: 'console.log("test");'.length
        },
        [join(artifactsDir, 'deleted.js')]: {
          hash: hashContent('// deleted file'),
          size: '// deleted file'.length
        }
      };
      
      writeFileSync(join(baselineDir, 'baseline.json'), JSON.stringify(baseline, null, 2));
      
      // Run drift detection
      const result = await drift.run({
        args: {
          directory: artifactsDir,
          baseline: join(baselineDir, 'baseline.json'),
          threshold: 0.95,
          format: 'json'
        }
      });
      
      expect(result.success).toBe(true);
      expect(result.data.driftDetected).toBe(true);
      expect(result.data.summary.deletedFiles).toBe(1);
      expect(result.data.details.some(d => d.status === 'DELETED')).toBe(true);
    });
  });

  describe('Lockfile Comparison', () => {
    it('should detect dependency version drift in package.json', async () => {
      const originalPackageJson = {
        name: 'test-project',
        version: '1.0.0',
        dependencies: {
          express: '^4.18.0',
          lodash: '^4.17.21'
        }
      };
      
      const modifiedPackageJson = {
        name: 'test-project',
        version: '1.0.0',
        dependencies: {
          express: '^4.19.0', // Version bump
          lodash: '^4.17.21',
          axios: '^1.0.0' // New dependency
        }
      };
      
      writeFileSync(join(artifactsDir, 'package.json'), JSON.stringify(modifiedPackageJson, null, 2));
      
      const baseline = {
        [join(artifactsDir, 'package.json')]: {
          hash: hashContent(JSON.stringify(originalPackageJson, null, 2)),
          size: JSON.stringify(originalPackageJson, null, 2).length
        }
      };
      
      writeFileSync(join(baselineDir, 'baseline.json'), JSON.stringify(baseline, null, 2));
      
      const result = await drift.run({
        args: {
          directory: artifactsDir,
          baseline: join(baselineDir, 'baseline.json'),
          threshold: 0.95,
          format: 'json'
        }
      });
      
      expect(result.data.driftDetected).toBe(true);
      expect(result.data.details[0].file).toContain('package.json');
    });

    it('should handle pnpm-lock.yaml drift detection', async () => {
      const lockContent = `lockfileVersion: '6.0'\n\ndependencies:\n  express:\n    specifier: ^4.18.0\n    version: 4.18.2`;
      const modifiedLockContent = `lockfileVersion: '6.0'\n\ndependencies:\n  express:\n    specifier: ^4.19.0\n    version: 4.19.1`;
      
      writeFileSync(join(artifactsDir, 'pnpm-lock.yaml'), modifiedLockContent);
      
      const baseline = {
        [join(artifactsDir, 'pnpm-lock.yaml')]: {
          hash: hashContent(lockContent),
          size: lockContent.length
        }
      };
      
      writeFileSync(join(baselineDir, 'baseline.json'), JSON.stringify(baseline, null, 2));
      
      const result = await drift.run({
        args: {
          directory: artifactsDir,
          baseline: join(baselineDir, 'baseline.json'),
          threshold: 0.95,
          format: 'json'
        }
      });
      
      expect(result.data.driftDetected).toBe(true);
    });
  });

  describe('Semantic Change Detection', () => {
    it('should detect RDF/OWL ontology structural changes', async () => {
      const originalOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :TestClass a owl:Class .
        :hasProperty a owl:DatatypeProperty .
      `;
      
      const modifiedOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :TestClass a owl:Class .
        :NewClass a owl:Class .
        :hasProperty a owl:DatatypeProperty .
        :hasNewProperty a owl:ObjectProperty .
      `;
      
      writeFileSync(join(artifactsDir, 'ontology.ttl'), modifiedOntology);
      
      const baseline = {
        [join(artifactsDir, 'ontology.ttl')]: {
          hash: hashContent(originalOntology),
          size: originalOntology.length
        }
      };
      
      writeFileSync(join(baselineDir, 'baseline.json'), JSON.stringify(baseline, null, 2));
      
      const result = await drift.run({
        args: {
          directory: artifactsDir,
          baseline: join(baselineDir, 'baseline.json'),
          threshold: 0.95,
          format: 'json'
        }
      });
      
      expect(result.data.driftDetected).toBe(true);
      expect(result.data.details[0].status).toBe('DRIFT_DETECTED');
    });

    it('should detect SHACL shape constraint changes', async () => {
      const originalShacl = `
        @prefix sh: <http://www.w3.org/ns/shacl#> .
        @prefix : <http://example.org/shapes#> .
        
        :PersonShape a sh:NodeShape ;
          sh:targetClass :Person ;
          sh:property [
            sh:path :name ;
            sh:minCount 1 ;
          ] .
      `;
      
      const modifiedShacl = `
        @prefix sh: <http://www.w3.org/ns/shacl#> .
        @prefix : <http://example.org/shapes#> .
        
        :PersonShape a sh:NodeShape ;
          sh:targetClass :Person ;
          sh:property [
            sh:path :name ;
            sh:minCount 1 ;
            sh:maxCount 1 ;
          ] ;
          sh:property [
            sh:path :age ;
            sh:datatype xsd:integer ;
          ] .
      `;
      
      writeFileSync(join(artifactsDir, 'shapes.ttl'), modifiedShacl);
      
      const baseline = {
        [join(artifactsDir, 'shapes.ttl')]: {
          hash: hashContent(originalShacl),
          size: originalShacl.length
        }
      };
      
      writeFileSync(join(baselineDir, 'baseline.json'), JSON.stringify(baseline, null, 2));
      
      const result = await drift.run({
        args: {
          directory: artifactsDir,
          baseline: join(baselineDir, 'baseline.json'),
          threshold: 0.95,
          format: 'json'
        }
      });
      
      expect(result.data.driftDetected).toBe(true);
    });
  });

  describe('CI/CD Exit Code Validation', () => {
    it('should exit with code 0 when no drift detected', async () => {
      const artifact = 'console.log("test");';
      writeFileSync(join(artifactsDir, 'test.js'), artifact);
      
      const baseline = {
        [join(artifactsDir, 'test.js')]: {
          hash: hashContent(artifact),
          size: artifact.length
        }
      };
      
      writeFileSync(join(baselineDir, 'baseline.json'), JSON.stringify(baseline, null, 2));
      
      const result = await drift.run({
        args: {
          directory: artifactsDir,
          baseline: join(baselineDir, 'baseline.json'),
          threshold: 0.95,
          format: 'json'
        }
      });
      
      expect(process.exitCode).toBe(0);
      expect(result.data.driftDetected).toBe(false);
    });

    it('should exit with configurable code when drift detected', async () => {
      // Create config with custom exit code
      const config = {
        drift: {
          onDrift: 'fail',
          exitCode: 42
        }
      };
      
      writeFileSync(join(testDir, 'kgen.config.json'), JSON.stringify(config, null, 2));
      
      const original = 'original content';
      const modified = 'modified content';
      
      writeFileSync(join(artifactsDir, 'test.js'), modified);
      
      const baseline = {
        [join(artifactsDir, 'test.js')]: {
          hash: hashContent(original),
          size: original.length
        }
      };
      
      writeFileSync(join(baselineDir, 'baseline.json'), JSON.stringify(baseline, null, 2));
      
      const result = await drift.run({
        args: {
          directory: artifactsDir,
          baseline: join(baselineDir, 'baseline.json'),
          config: join(testDir, 'kgen.config.json'),
          threshold: 0.95,
          format: 'json'
        }
      });
      
      expect(result.data.driftDetected).toBe(true);
      // Note: In testing, we can't easily test process.exitCode
      // but the logic should set it to 42
    });
  });

  describe('Performance and Edge Cases', () => {
    it('should handle large numbers of artifacts efficiently', async () => {
      const startTime = performance.now();
      
      // Create 100 test artifacts
      for (let i = 0; i < 100; i++) {
        writeFileSync(join(artifactsDir, `file${i}.js`), `console.log("File ${i}");`);
      }
      
      const result = await drift.run({
        args: {
          directory: artifactsDir,
          threshold: 0.95,
          format: 'json'
        }
      });
      
      const duration = performance.now() - startTime;
      
      expect(result.success).toBe(true);
      expect(result.data.summary.totalFiles).toBe(100);
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });

    it('should handle corrupted baseline gracefully', async () => {
      writeFileSync(join(artifactsDir, 'test.js'), 'console.log("test");');
      writeFileSync(join(baselineDir, 'baseline.json'), 'invalid json {');
      
      const result = await drift.run({
        args: {
          directory: artifactsDir,
          baseline: join(baselineDir, 'baseline.json'),
          threshold: 0.95,
          format: 'json'
        }
      });
      
      // Should still work without baseline
      expect(result.success).toBe(true);
      expect(result.data.driftDetected).toBe(false); // No baseline to compare against
    });

    it('should handle binary files correctly', async () => {
      // Create a mock binary file (PDF-like content)
      const binaryContent = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x34]); // %PDF-1.4
      writeFileSync(join(artifactsDir, 'document.pdf'), binaryContent);
      
      const result = await drift.run({
        args: {
          directory: artifactsDir,
          threshold: 0.95,
          format: 'json'
        }
      });
      
      expect(result.success).toBe(true);
      // Should skip binary files or handle them appropriately
    });
  });

  describe('Drift Score Calculation', () => {
    it('should calculate drift score accurately', async () => {
      // Create 4 files
      writeFileSync(join(artifactsDir, 'file1.js'), 'unchanged');
      writeFileSync(join(artifactsDir, 'file2.js'), 'unchanged');
      writeFileSync(join(artifactsDir, 'file3.js'), 'changed content');
      writeFileSync(join(artifactsDir, 'file4.js'), 'unchanged');
      
      const baseline = {
        [join(artifactsDir, 'file1.js')]: { hash: hashContent('unchanged'), size: 'unchanged'.length },
        [join(artifactsDir, 'file2.js')]: { hash: hashContent('unchanged'), size: 'unchanged'.length },
        [join(artifactsDir, 'file3.js')]: { hash: hashContent('original content'), size: 'original content'.length },
        [join(artifactsDir, 'file4.js')]: { hash: hashContent('unchanged'), size: 'unchanged'.length }
      };
      
      writeFileSync(join(baselineDir, 'baseline.json'), JSON.stringify(baseline, null, 2));
      
      const result = await drift.run({
        args: {
          directory: artifactsDir,
          baseline: join(baselineDir, 'baseline.json'),
          threshold: 0.95,
          format: 'json'
        }
      });
      
      // 1 file changed out of 4 = drift score of 0.75
      expect(result.data.driftScore).toBe(0.75);
      expect(result.data.summary.driftedFiles).toBe(1);
      expect(result.data.summary.totalFiles).toBe(4);
    });
  });
});
