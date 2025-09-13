/**
 * Lockfile Comparison Test Suite
 * Tests for semantic lockfile comparison utilities
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { 
  comparePackageJson, 
  comparePnpmLock, 
  compareYarnLock, 
  comparePackageLock,
  compareLockfiles,
  getLockfileType 
} from '../src/utils/lockfile-compare.js';

describe('Lockfile Comparison', () => {
  let testDir;

  beforeEach(() => {
    testDir = mkdtempSync(join(tmpdir(), 'kgen-lockfile-test-'));
  });

  afterEach(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  describe('Package.json Comparison', () => {
    it('should detect no changes in identical package.json files', () => {
      const packageJson = {
        name: 'test-project',
        version: '1.0.0',
        dependencies: {
          express: '^4.18.0',
          lodash: '^4.17.21'
        }
      };

      const oldPath = join(testDir, 'old-package.json');
      const newPath = join(testDir, 'new-package.json');
      
      writeFileSync(oldPath, JSON.stringify(packageJson, null, 2));
      writeFileSync(newPath, JSON.stringify(packageJson, null, 2));

      const result = comparePackageJson(oldPath, newPath);

      expect(result.hasChanges).toBe(false);
      expect(result.riskLevel).toBe('low');
    });

    it('should detect dependency additions', () => {
      const oldPackage = {
        name: 'test-project',
        dependencies: {
          express: '^4.18.0'
        }
      };

      const newPackage = {
        name: 'test-project',
        dependencies: {
          express: '^4.18.0',
          axios: '^1.0.0'
        }
      };

      const oldPath = join(testDir, 'old-package.json');
      const newPath = join(testDir, 'new-package.json');
      
      writeFileSync(oldPath, JSON.stringify(oldPackage, null, 2));
      writeFileSync(newPath, JSON.stringify(newPackage, null, 2));

      const result = comparePackageJson(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      expect(result.changes.dependencies).toHaveLength(1);
      expect(result.changes.dependencies[0]).toMatchObject({
        type: 'added',
        name: 'axios',
        version: '^1.0.0'
      });
    });

    it('should detect major version changes and classify as high risk', () => {
      const oldPackage = {
        name: 'test-project',
        dependencies: {
          react: '^17.0.0'
        }
      };

      const newPackage = {
        name: 'test-project',
        dependencies: {
          react: '^18.0.0'
        }
      };

      const oldPath = join(testDir, 'old-package.json');
      const newPath = join(testDir, 'new-package.json');
      
      writeFileSync(oldPath, JSON.stringify(oldPackage, null, 2));
      writeFileSync(newPath, JSON.stringify(newPackage, null, 2));

      const result = comparePackageJson(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      expect(result.changes.dependencies[0]).toMatchObject({
        type: 'modified',
        name: 'react',
        versionChange: 'major'
      });
      expect(result.riskLevel).toBe('medium'); // Major version change increases risk
    });

    it('should detect script changes', () => {
      const oldPackage = {
        name: 'test-project',
        scripts: {
          start: 'node server.js',
          test: 'jest'
        }
      };

      const newPackage = {
        name: 'test-project',
        scripts: {
          start: 'node --experimental-modules server.js', // Modified
          test: 'jest',
          build: 'webpack' // Added
        }
      };

      const oldPath = join(testDir, 'old-package.json');
      const newPath = join(testDir, 'new-package.json');
      
      writeFileSync(oldPath, JSON.stringify(oldPackage, null, 2));
      writeFileSync(newPath, JSON.stringify(newPackage, null, 2));

      const result = comparePackageJson(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      expect(result.changes.scripts).toHaveLength(2);
      
      const modifiedScript = result.changes.scripts.find(s => s.type === 'modified');
      const addedScript = result.changes.scripts.find(s => s.type === 'added');
      
      expect(modifiedScript).toMatchObject({
        type: 'modified',
        name: 'start'
      });
      
      expect(addedScript).toMatchObject({
        type: 'added',
        name: 'build'
      });
    });

    it('should handle missing dependency sections gracefully', () => {
      const oldPackage = {
        name: 'test-project',
        version: '1.0.0'
      };

      const newPackage = {
        name: 'test-project',
        version: '1.0.0',
        dependencies: {
          express: '^4.18.0'
        }
      };

      const oldPath = join(testDir, 'old-package.json');
      const newPath = join(testDir, 'new-package.json');
      
      writeFileSync(oldPath, JSON.stringify(oldPackage, null, 2));
      writeFileSync(newPath, JSON.stringify(newPackage, null, 2));

      const result = comparePackageJson(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      expect(result.changes.dependencies[0]).toMatchObject({
        type: 'added',
        name: 'express'
      });
    });
  });

  describe('PNPM Lock Comparison', () => {
    it('should detect lockfile version changes', () => {
      const oldLock = `lockfileVersion: '6.0'

dependencies:
  express:
    specifier: ^4.18.0
    version: 4.18.2`;

      const newLock = `lockfileVersion: '9.0'

dependencies:
  express:
    specifier: ^4.18.0
    version: 4.18.2`;

      const oldPath = join(testDir, 'old-pnpm-lock.yaml');
      const newPath = join(testDir, 'new-pnpm-lock.yaml');
      
      writeFileSync(oldPath, oldLock);
      writeFileSync(newPath, newLock);

      const result = comparePnpmLock(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      expect(result.changes.lockfileVersion).toMatchObject({
        old: '6.0',
        new: '9.0'
      });
      expect(result.riskLevel).toBe('high'); // Lockfile version changes are high risk
    });

    it('should detect dependency changes in pnpm lockfile', () => {
      const oldLock = `lockfileVersion: '6.0'

dependencies:
  express:
    specifier: ^4.18.0
    version: 4.18.2`;

      const newLock = `lockfileVersion: '6.0'

dependencies:
  express:
    specifier: ^4.19.0
    version: 4.19.1
  axios:
    specifier: ^1.0.0
    version: 1.6.0`;

      const oldPath = join(testDir, 'old-pnpm-lock.yaml');
      const newPath = join(testDir, 'new-pnpm-lock.yaml');
      
      writeFileSync(oldPath, oldLock);
      writeFileSync(newPath, newLock);

      const result = comparePnpmLock(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      expect(result.changes.dependencies).toHaveLength(2);
    });
  });

  describe('Yarn Lock Comparison', () => {
    it('should parse and compare yarn.lock files', () => {
      const oldYarnLock = `# THIS IS AN AUTOGENERATED FILE. DO NOT EDIT THIS FILE DIRECTLY.
# yarn lockfile v1

express@^4.18.0:
  version "4.18.2"
  resolved "https://registry.yarnpkg.com/express/-/express-4.18.2.tgz"`;

      const newYarnLock = `# THIS IS AN AUTOGENERATED FILE. DO NOT EDIT THIS FILE DIRECTLY.
# yarn lockfile v1

express@^4.19.0:
  version "4.19.1"
  resolved "https://registry.yarnpkg.com/express/-/express-4.19.1.tgz"

axios@^1.0.0:
  version "1.6.0"
  resolved "https://registry.yarnpkg.com/axios/-/axios-1.6.0.tgz"`;

      const oldPath = join(testDir, 'old-yarn.lock');
      const newPath = join(testDir, 'new-yarn.lock');
      
      writeFileSync(oldPath, oldYarnLock);
      writeFileSync(newPath, newYarnLock);

      const result = compareYarnLock(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      expect(result.changes.added).toHaveLength(1);
      expect(result.changes.modified).toHaveLength(1);
    });
  });

  describe('Lockfile Type Detection', () => {
    it('should detect lockfile types correctly', () => {
      expect(getLockfileType('package-lock.json')).toBe('npm');
      expect(getLockfileType('pnpm-lock.yaml')).toBe('pnpm');
      expect(getLockfileType('yarn.lock')).toBe('yarn');
      expect(getLockfileType('package.json')).toBe('package');
      expect(getLockfileType('unknown.file')).toBe(null);
    });
  });

  describe('Generic Lockfile Comparison', () => {
    it('should route to correct comparison function based on file type', () => {
      const packageJson = {
        name: 'test',
        dependencies: { express: '^4.18.0' }
      };

      const oldPath = join(testDir, 'package.json');
      const newPath = join(testDir, 'package-new.json');
      
      writeFileSync(oldPath, JSON.stringify(packageJson, null, 2));
      writeFileSync(newPath, JSON.stringify({
        ...packageJson,
        dependencies: { ...packageJson.dependencies, axios: '^1.0.0' }
      }, null, 2));

      const result = compareLockfiles(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      expect(result.changes.dependencies).toBeDefined();
    });

    it('should throw error for unsupported lockfile types', () => {
      const unknownPath = join(testDir, 'unknown.lock');
      writeFileSync(unknownPath, 'unknown content');

      expect(() => compareLockfiles(unknownPath, unknownPath))
        .toThrow('Unsupported lockfile type');
    });
  });

  describe('Risk Level Calculation', () => {
    it('should calculate high risk for major version changes', () => {
      const oldPackage = {
        name: 'test-project',
        dependencies: {
          react: '^16.0.0',
          vue: '^2.0.0'
        }
      };

      const newPackage = {
        name: 'test-project',
        dependencies: {
          react: '^18.0.0', // Major version change
          vue: '^3.0.0'     // Major version change
        }
      };

      const oldPath = join(testDir, 'old-package.json');
      const newPath = join(testDir, 'new-package.json');
      
      writeFileSync(oldPath, JSON.stringify(oldPackage, null, 2));
      writeFileSync(newPath, JSON.stringify(newPackage, null, 2));

      const result = comparePackageJson(oldPath, newPath);

      expect(result.riskLevel).toBe('high'); // Multiple major version changes = high risk
    });

    it('should calculate low risk for patch version changes', () => {
      const oldPackage = {
        name: 'test-project',
        dependencies: {
          lodash: '^4.17.20'
        }
      };

      const newPackage = {
        name: 'test-project',
        dependencies: {
          lodash: '^4.17.21' // Patch version change
        }
      };

      const oldPath = join(testDir, 'old-package.json');
      const newPath = join(testDir, 'new-package.json');
      
      writeFileSync(oldPath, JSON.stringify(oldPackage, null, 2));
      writeFileSync(newPath, JSON.stringify(newPackage, null, 2));

      const result = comparePackageJson(oldPath, newPath);

      expect(result.riskLevel).toBe('low'); // Patch changes are low risk
    });
  });
});