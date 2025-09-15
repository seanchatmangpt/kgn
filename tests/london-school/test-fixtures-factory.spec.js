/**
 * Test Fixtures Factory
 * London School TDD: Reliable test fixtures for deterministic execution
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { londonSchoolUtils } from '../london-school-setup.js';
import { resolve } from 'path';
import { tmpdir } from 'os';

describe('Test Fixtures Factory', () => {
  let testWorld;

  beforeEach(() => {
    testWorld = londonSchoolUtils.getTestWorld();
  });

  describe('File System Fixtures', () => {
    it('should create reliable file system fixtures', () => {
      // Given a file system fixtures factory
      const createFileSystemFixture = (name) => {
        const fixture = {
          name,
          tempDir: resolve(tmpdir(), `kgen-test-${name}-${Date.now()}`),
          files: new Map(),
          directories: new Set()
        };

        const fileSystemMock = testWorld.createMock(`fs-${name}`, {
          writeFile: vi.fn().mockImplementation((path, content) => {
            fixture.files.set(path, content);
            return Promise.resolve({ success: true, path });
          }),
          readFile: vi.fn().mockImplementation((path) => {
            const content = fixture.files.get(path);
            if (content === undefined) {
              return Promise.reject(new Error(`File not found: ${path}`));
            }
            return Promise.resolve(content);
          }),
          ensureDir: vi.fn().mockImplementation((dir) => {
            fixture.directories.add(dir);
            return Promise.resolve({ success: true, dir });
          }),
          exists: vi.fn().mockImplementation((path) => {
            return Promise.resolve(fixture.files.has(path) || fixture.directories.has(path));
          }),
          getFixtureState: vi.fn().mockImplementation(() => ({
            files: Array.from(fixture.files.keys()),
            directories: Array.from(fixture.directories),
            tempDir: fixture.tempDir
          }))
        });

        return { fixture, mock: fileSystemMock };
      };

      // When creating file system fixtures
      const { fixture: fixture1, mock: fs1 } = createFileSystemFixture('test1');
      const { fixture: fixture2, mock: fs2 } = createFileSystemFixture('test2');

      // Then fixtures should be isolated and manageable
      expect(fixture1.name).toBe('test1');
      expect(fixture2.name).toBe('test2');
      expect(fixture1.tempDir).not.toBe(fixture2.tempDir);
      expect(fs1.writeFile).toBeDefined();
      expect(fs2.writeFile).toBeDefined();
    });

    it('should manage file content deterministically', async () => {
      // Given a file system fixture
      const { fixture, mock: fsMock } = {
        fixture: {
          files: new Map(),
          directories: new Set()
        },
        mock: testWorld.createMock('deterministicFS', {
          writeFile: vi.fn().mockImplementation((path, content) => {
            fixture.files.set(path, content);
            return Promise.resolve({ path, size: content.length });
          }),
          readFile: vi.fn().mockImplementation((path) => {
            return Promise.resolve(fixture.files.get(path) || '');
          }),
          listFiles: vi.fn().mockImplementation(() => {
            return Promise.resolve(Array.from(fixture.files.keys()));
          })
        })
      };

      // When managing file content
      await fsMock.writeFile('/test/config.js', 'export default { test: true };');
      await fsMock.writeFile('/test/data.json', '{"version": "1.0.0"}');
      const configContent = await fsMock.readFile('/test/config.js');
      const files = await fsMock.listFiles();

      // Then content should be managed deterministically
      expect(configContent).toBe('export default { test: true };');
      expect(files).toEqual(['/test/config.js', '/test/data.json']);

      // Verify file operations
      testWorld.verifyInteraction('deterministicFS', 'writeFile', ['/test/config.js', 'export default { test: true };']);
      testWorld.verifyInteraction('deterministicFS', 'readFile', ['/test/config.js']);
      testWorld.verifyInteraction('deterministicFS', 'listFiles', []);
    });
  });

  describe('Project Structure Fixtures', () => {
    it('should create KGEN project structure fixtures', () => {
      // Given a KGEN project structure factory
      const createKgenProjectFixture = (projectName) => {
        const projectStructure = {
          name: projectName,
          root: `/tmp/kgen-${projectName}`,
          packages: {
            'kgen-cli': {
              src: ['cli.js', 'commands/generate.js'],
              tests: ['cli.test.js', 'commands/generate.test.js']
            },
            'kgen-core': {
              src: ['index.js', 'engine/core.js', 'rdf/parser.js'],
              tests: ['engine.test.js', 'rdf.test.js']
            },
            'kgen-templates': {
              src: ['filters.js', 'globals.js'],
              tests: ['filters.test.js']
            }
          },
          config: ['package.json', 'vitest.config.js', 'pnpm-workspace.yaml'],
          docs: ['README.md', 'API.md'],
          examples: ['basic-usage.js', 'advanced-workflow.js']
        };

        const projectMock = testWorld.createMock(`project-${projectName}`, {
          getStructure: vi.fn().mockReturnValue(projectStructure),
          createPackage: vi.fn().mockImplementation((packageName) => {
            if (!projectStructure.packages[packageName]) {
              projectStructure.packages[packageName] = { src: [], tests: [] };
            }
            return Promise.resolve({ name: packageName, created: true });
          }),
          addFile: vi.fn().mockImplementation((packageName, type, fileName) => {
            if (projectStructure.packages[packageName]) {
              projectStructure.packages[packageName][type].push(fileName);
            }
            return Promise.resolve({ added: true, file: fileName });
          }),
          getPackageFiles: vi.fn().mockImplementation((packageName) => {
            return Promise.resolve(projectStructure.packages[packageName] || { src: [], tests: [] });
          })
        });

        return { structure: projectStructure, mock: projectMock };
      };

      // When creating project fixtures
      const { structure, mock: projectMock } = createKgenProjectFixture('test-project');

      // Then project structure should be well-defined
      expect(structure.name).toBe('test-project');
      expect(structure.packages['kgen-cli']).toBeDefined();
      expect(structure.packages['kgen-core']).toBeDefined();
      expect(structure.packages['kgen-templates']).toBeDefined();
      expect(projectMock.getStructure).toBeDefined();
      expect(projectMock.createPackage).toBeDefined();
    });

    it('should manage package dependencies in fixtures', async () => {
      // Given a package dependency fixture
      const dependencyStructure = {
        packages: {
          'kgen-core': { dependencies: ['n3', 'nunjucks'], devDependencies: ['vitest'] },
          'kgen-cli': { dependencies: ['@kgen/core'], devDependencies: ['vitest'] },
          'kgen-templates': { dependencies: ['@kgen/core'], devDependencies: ['vitest'] }
        }
      };

      const dependencyMock = testWorld.createMock('packageDependencies', {
        getDependencies: vi.fn().mockImplementation((packageName) => {
          return Promise.resolve(dependencyStructure.packages[packageName] || {});
        }),
        addDependency: vi.fn().mockImplementation((packageName, depName, version = 'latest') => {
          if (!dependencyStructure.packages[packageName]) {
            dependencyStructure.packages[packageName] = { dependencies: [], devDependencies: [] };
          }
          dependencyStructure.packages[packageName].dependencies.push(`${depName}@${version}`);
          return Promise.resolve({ added: true, dependency: `${depName}@${version}` });
        }),
        resolveDependencies: vi.fn().mockImplementation((packageName) => {
          const deps = dependencyStructure.packages[packageName];
          return Promise.resolve({ resolved: true, dependencies: deps });
        })
      });

      // When managing dependencies
      const coreDeps = await dependencyMock.getDependencies('kgen-core');
      await dependencyMock.addDependency('kgen-core', 'lodash', '^4.17.21');
      const resolved = await dependencyMock.resolveDependencies('kgen-core');

      // Then dependencies should be managed correctly
      expect(coreDeps.dependencies).toContain('n3');
      expect(coreDeps.dependencies).toContain('nunjucks');
      expect(resolved.resolved).toBe(true);

      // Verify dependency interactions
      testWorld.verifyInteraction('packageDependencies', 'getDependencies', ['kgen-core']);
      testWorld.verifyInteraction('packageDependencies', 'addDependency', ['kgen-core', 'lodash', '^4.17.21']);
      testWorld.verifyInteraction('packageDependencies', 'resolveDependencies', ['kgen-core']);
    });
  });

  describe('Test Data Fixtures', () => {
    it('should provide deterministic test data', () => {
      // Given test data factories
      const createTestDataFixture = (dataType) => {
        const dataFactories = {
          rdfGraph: () => ({
            '@prefix': 'ex: <http://example.org/> .',
            triples: [
              { subject: 'ex:Project', predicate: 'ex:hasName', object: '"Test Project"' },
              { subject: 'ex:Project', predicate: 'ex:hasVersion', object: '"1.0.0"' }
            ],
            serialize: () => 'ex:Project ex:hasName "Test Project" .'
          }),
          templateData: () => ({
            entities: [
              { name: 'User', properties: ['id', 'name', 'email'] },
              { name: 'Project', properties: ['id', 'name', 'description'] }
            ],
            metadata: {
              generator: 'kgen',
              version: '1.0.0',
              timestamp: '2024-01-01T00:00:00Z'
            }
          }),
          configData: () => ({
            templates: {
              directory: '_templates',
              extensions: ['.njk', '.hbs']
            },
            output: {
              directory: 'generated',
              clean: true
            },
            rules: {
              enabled: true,
              strict: false
            }
          })
        };

        return dataFactories[dataType] ? dataFactories[dataType]() : {};
      };

      const testDataMock = testWorld.createMock('testData', {
        generate: vi.fn().mockImplementation(createTestDataFixture),
        getRdfGraph: vi.fn().mockImplementation(() => createTestDataFixture('rdfGraph')),
        getTemplateData: vi.fn().mockImplementation(() => createTestDataFixture('templateData')),
        getConfigData: vi.fn().mockImplementation(() => createTestDataFixture('configData'))
      });

      // When generating test data
      const rdfData = testDataMock.getRdfGraph();
      const templateData = testDataMock.getTemplateData();
      const configData = testDataMock.getConfigData();

      // Then data should be deterministic and well-structured
      expect(rdfData.triples).toHaveLength(2);
      expect(templateData.entities).toHaveLength(2);
      expect(configData.templates.directory).toBe('_templates');

      // Verify data generation interactions
      testWorld.verifyInteraction('testData', 'getRdfGraph', []);
      testWorld.verifyInteraction('testData', 'getTemplateData', []);
      testWorld.verifyInteraction('testData', 'getConfigData', []);
    });
  });

  describe('Parallel Test Isolation', () => {
    it('should provide isolated fixtures for parallel execution', () => {
      // Given isolated fixture factory
      const createIsolatedFixture = (testId, fixtureType) => {
        const isolation = {
          testId,
          namespace: `test-${testId}`,
          tempDir: `/tmp/isolated-${testId}`,
          mocks: new Map(),
          state: new Map()
        };

        const isolatedMock = testWorld.createMock(`isolated-${testId}`, {
          getNamespace: vi.fn().mockReturnValue(isolation.namespace),
          getTempDir: vi.fn().mockReturnValue(isolation.tempDir),
          setState: vi.fn().mockImplementation((key, value) => {
            isolation.state.set(key, value);
            return Promise.resolve({ key, value });
          }),
          getState: vi.fn().mockImplementation((key) => {
            return Promise.resolve(isolation.state.get(key));
          }),
          cleanup: vi.fn().mockImplementation(() => {
            isolation.state.clear();
            return Promise.resolve({ cleaned: true });
          })
        });

        return { isolation, mock: isolatedMock };
      };

      // When creating isolated fixtures for parallel tests
      const fixture1 = createIsolatedFixture('parallel-1', 'git');
      const fixture2 = createIsolatedFixture('parallel-2', 'fs');
      const fixture3 = createIsolatedFixture('parallel-3', 'template');

      // Then each fixture should be completely isolated
      expect(fixture1.isolation.namespace).toBe('test-parallel-1');
      expect(fixture2.isolation.namespace).toBe('test-parallel-2');
      expect(fixture3.isolation.namespace).toBe('test-parallel-3');
      
      expect(fixture1.isolation.tempDir).not.toBe(fixture2.isolation.tempDir);
      expect(fixture2.isolation.tempDir).not.toBe(fixture3.isolation.tempDir);
      
      expect(fixture1.mock.getNamespace()).toBe('test-parallel-1');
      expect(fixture2.mock.getNamespace()).toBe('test-parallel-2');
      expect(fixture3.mock.getNamespace()).toBe('test-parallel-3');
    });
  });
});
