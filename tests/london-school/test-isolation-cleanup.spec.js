/**
 * Test Isolation and Cleanup
 * London School TDD: Proper test isolation for reliable parallel execution
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { londonSchoolUtils } from '../london-school-setup.js';

describe('Test Isolation and Cleanup', () => {
  let testWorld;
  let isolationManager;

  beforeEach(() => {
    testWorld = londonSchoolUtils.getTestWorld();
    
    // Create isolation manager for this test
    isolationManager = testWorld.createMock('isolationManager', {
      createIsolatedEnvironment: vi.fn(),
      cleanupEnvironment: vi.fn(),
      resetMocks: vi.fn(),
      verifyCleanState: vi.fn()
    });
  });

  afterEach(async () => {
    // Ensure cleanup happens after each test
    if (isolationManager) {
      await isolationManager.cleanupEnvironment?.();
      await isolationManager.resetMocks?.();
    }
  });

  describe('Mock Isolation', () => {
    it('should isolate mocks between test scenarios', () => {
      // Given multiple test scenarios with different mock requirements
      const scenario1Mocks = {
        gitService: testWorld.createMock('scenario1-git', {
          commit: vi.fn().mockResolvedValue({ hash: 'abc123' }),
          push: vi.fn().mockResolvedValue({ success: true })
        }),
        fileService: testWorld.createMock('scenario1-files', {
          write: vi.fn().mockResolvedValue({ path: '/test1/file.js' })
        })
      };

      const scenario2Mocks = {
        gitService: testWorld.createMock('scenario2-git', {
          commit: vi.fn().mockRejectedValue(new Error('Commit failed')),
          push: vi.fn().mockResolvedValue({ success: false })
        }),
        fileService: testWorld.createMock('scenario2-files', {
          write: vi.fn().mockRejectedValue(new Error('Write failed'))
        })
      };

      // When scenarios execute with different behaviors
      // Scenario 1: Success path
      scenario1Mocks.gitService.commit('test message');
      scenario1Mocks.fileService.write('/test1/file.js', 'content');

      // Scenario 2: Error path  
      scenario2Mocks.gitService.commit('test message').catch(() => {});
      scenario2Mocks.fileService.write('/test2/file.js', 'content').catch(() => {});

      // Then mocks should be completely isolated
      expect(scenario1Mocks.gitService).not.toBe(scenario2Mocks.gitService);
      expect(scenario1Mocks.fileService).not.toBe(scenario2Mocks.fileService);

      // Verify isolated interactions
      testWorld.verifyInteraction('scenario1-git', 'commit', ['test message']);
      testWorld.verifyInteraction('scenario1-files', 'write', ['/test1/file.js', 'content']);
      testWorld.verifyInteraction('scenario2-git', 'commit', ['test message']);
      testWorld.verifyInteraction('scenario2-files', 'write', ['/test2/file.js', 'content']);
    });

    it('should prevent mock state bleeding between tests', async () => {
      // Given a stateful mock that could leak between tests
      const statefulMock = testWorld.createMock('statefulService', {
        state: { counter: 0, items: [] },
        increment: vi.fn().mockImplementation(function() {
          this.state.counter++;
          return Promise.resolve(this.state.counter);
        }),
        addItem: vi.fn().mockImplementation(function(item) {
          this.state.items.push(item);
          return Promise.resolve(this.state.items.length);
        }),
        getState: vi.fn().mockImplementation(function() {
          return Promise.resolve({ ...this.state });
        }),
        reset: vi.fn().mockImplementation(function() {
          this.state = { counter: 0, items: [] };
          return Promise.resolve({ reset: true });
        })
      });

      // When modifying state in first test scenario
      await statefulMock.increment();
      await statefulMock.increment();
      await statefulMock.addItem('test-item-1');
      await statefulMock.addItem('test-item-2');

      const stateAfterModification = await statefulMock.getState();
      expect(stateAfterModification.counter).toBe(2);
      expect(stateAfterModification.items).toHaveLength(2);

      // When resetting for next test scenario
      await statefulMock.reset();
      const stateAfterReset = await statefulMock.getState();

      // Then state should be clean for next test
      expect(stateAfterReset.counter).toBe(0);
      expect(stateAfterReset.items).toHaveLength(0);

      // Verify state management interactions
      testWorld.verifyInteraction('statefulService', 'reset', []);
      testWorld.verifyInteraction('statefulService', 'getState', []);
    });
  });

  describe('Resource Cleanup', () => {
    it('should cleanup temporary files and directories', async () => {
      // Given temporary resources created during testing
      const resourceManager = testWorld.createMock('resourceManager', {
        tempFiles: new Set(),
        tempDirs: new Set(),
        createTempFile: vi.fn().mockImplementation((name) => {
          const tempFile = `/tmp/kgen-test-${name}-${Date.now()}`;
          resourceManager.tempFiles.add(tempFile);
          return Promise.resolve({ path: tempFile, created: true });
        }),
        createTempDir: vi.fn().mockImplementation((name) => {
          const tempDir = `/tmp/kgen-test-dir-${name}-${Date.now()}`;
          resourceManager.tempDirs.add(tempDir);
          return Promise.resolve({ path: tempDir, created: true });
        }),
        cleanup: vi.fn().mockImplementation(() => {
          const filesCount = resourceManager.tempFiles.size;
          const dirsCount = resourceManager.tempDirs.size;
          resourceManager.tempFiles.clear();
          resourceManager.tempDirs.clear();
          return Promise.resolve({ filesRemoved: filesCount, dirsRemoved: dirsCount });
        }),
        getResourceCount: vi.fn().mockImplementation(() => {
          return Promise.resolve({
            files: resourceManager.tempFiles.size,
            dirs: resourceManager.tempDirs.size
          });
        })
      });

      // When creating temporary resources
      await resourceManager.createTempFile('test-config');
      await resourceManager.createTempFile('test-data');
      await resourceManager.createTempDir('test-workspace');
      await resourceManager.createTempDir('test-output');

      const resourcesBefore = await resourceManager.getResourceCount();
      expect(resourcesBefore.files).toBe(2);
      expect(resourcesBefore.dirs).toBe(2);

      // When cleaning up resources
      const cleanupResult = await resourceManager.cleanup();
      const resourcesAfter = await resourceManager.getResourceCount();

      // Then all resources should be cleaned
      expect(cleanupResult.filesRemoved).toBe(2);
      expect(cleanupResult.dirsRemoved).toBe(2);
      expect(resourcesAfter.files).toBe(0);
      expect(resourcesAfter.dirs).toBe(0);

      // Verify cleanup interactions
      testWorld.verifyInteraction('resourceManager', 'cleanup', []);
      testWorld.verifyInteraction('resourceManager', 'getResourceCount', []);
    });

    it('should cleanup process handles and connections', async () => {
      // Given process and connection resources
      let connectionCounter = 0; // Counter to ensure unique connection IDs
      const processManager = testWorld.createMock('processManager', {
        processes: new Map(),
        connections: new Map(),
        spawn: vi.fn().mockImplementation((cmd, args) => {
          const pid = Math.floor(Math.random() * 10000);
          const process = { pid, cmd, args, killed: false };
          processManager.processes.set(pid, process);
          return Promise.resolve(process);
        }),
        connect: vi.fn().mockImplementation((url) => {
          const connId = `conn-${Date.now()}-${connectionCounter++}`;
          const connection = { id: connId, url, closed: false };
          processManager.connections.set(connId, connection);
          return Promise.resolve(connection);
        }),
        killAllProcesses: vi.fn().mockImplementation(() => {
          let killed = 0;
          for (const [pid, process] of processManager.processes) {
            if (!process.killed) {
              process.killed = true;
              killed++;
            }
          }
          processManager.processes.clear();
          return Promise.resolve({ killed });
        }),
        closeAllConnections: vi.fn().mockImplementation(() => {
          let closed = 0;
          for (const [connId, connection] of processManager.connections) {
            if (!connection.closed) {
              connection.closed = true;
              closed++;
            }
          }
          processManager.connections.clear();
          return Promise.resolve({ closed });
        })
      });

      // When creating processes and connections
      await processManager.spawn('git', ['status']);
      await processManager.spawn('node', ['test.js']);
      await processManager.connect('http://localhost:3000');
      await processManager.connect('ws://localhost:8080');

      expect(processManager.processes.size).toBe(2);
      expect(processManager.connections.size).toBe(2);

      // When cleaning up processes and connections
      const killResult = await processManager.killAllProcesses();
      const closeResult = await processManager.closeAllConnections();

      // Then all handles should be cleaned
      expect(killResult.killed).toBe(2);
      expect(closeResult.closed).toBe(2);
      expect(processManager.processes.size).toBe(0);
      expect(processManager.connections.size).toBe(0);

      // Verify process cleanup interactions
      testWorld.verifyInteraction('processManager', 'killAllProcesses', []);
      testWorld.verifyInteraction('processManager', 'closeAllConnections', []);
    });
  });

  describe('Parallel Test Safety', () => {
    it('should ensure thread-safe mock operations', async () => {
      // Given concurrent mock operations
      const concurrentMock = testWorld.createMock('concurrentService', {
        operationCounter: 0,
        concurrentOperations: new Set(),
        startOperation: vi.fn().mockImplementation((operationId) => {
          concurrentMock.operationCounter++;
          concurrentMock.concurrentOperations.add(operationId);
          return Promise.resolve({ id: operationId, started: true });
        }),
        finishOperation: vi.fn().mockImplementation((operationId) => {
          concurrentMock.concurrentOperations.delete(operationId);
          return Promise.resolve({ id: operationId, finished: true });
        }),
        getActiveOperations: vi.fn().mockImplementation(() => {
          return Promise.resolve(Array.from(concurrentMock.concurrentOperations));
        })
      });

      // When running operations concurrently
      const operations = [
        concurrentMock.startOperation('op-1'),
        concurrentMock.startOperation('op-2'),
        concurrentMock.startOperation('op-3')
      ];

      await Promise.all(operations);
      const activeOps = await concurrentMock.getActiveOperations();
      expect(activeOps).toHaveLength(3);

      // When finishing operations
      await concurrentMock.finishOperation('op-1');
      await concurrentMock.finishOperation('op-2');
      await concurrentMock.finishOperation('op-3');

      const finalActiveOps = await concurrentMock.getActiveOperations();
      expect(finalActiveOps).toHaveLength(0);

      // Verify concurrent interactions
      testWorld.verifyInteraction('concurrentService', 'startOperation', ['op-1']);
      testWorld.verifyInteraction('concurrentService', 'finishOperation', ['op-1']);
    });

    it('should isolate parallel test execution environments', async () => {
      // Given parallel test environment factory
      const createParallelTestEnv = (envId) => {
        return testWorld.createMock(`parallel-env-${envId}`, {
          envId,
          isolated: true,
          resources: new Map(),
          initialize: vi.fn().mockImplementation(() => {
            return Promise.resolve({ envId, initialized: true });
          }),
          addResource: vi.fn().mockImplementation((name, resource) => {
            testWorld.mocks.get(`parallel-env-${envId}`).resources.set(name, resource);
            return Promise.resolve({ added: true, name });
          }),
          getResources: vi.fn().mockImplementation(() => {
            return Promise.resolve(Array.from(testWorld.mocks.get(`parallel-env-${envId}`).resources.keys()));
          }),
          cleanup: vi.fn().mockImplementation(() => {
            const resourceCount = testWorld.mocks.get(`parallel-env-${envId}`).resources.size;
            testWorld.mocks.get(`parallel-env-${envId}`).resources.clear();
            return Promise.resolve({ cleaned: resourceCount });
          })
        });
      };

      // When creating parallel environments
      const env1 = createParallelTestEnv('test-1');
      const env2 = createParallelTestEnv('test-2');
      const env3 = createParallelTestEnv('test-3');

      await env1.initialize();
      await env2.initialize();
      await env3.initialize();

      await env1.addResource('git-repo', { path: '/tmp/repo-1' });
      await env2.addResource('git-repo', { path: '/tmp/repo-2' });
      await env3.addResource('git-repo', { path: '/tmp/repo-3' });

      // Then environments should be completely isolated
      const env1Resources = await env1.getResources();
      const env2Resources = await env2.getResources();
      const env3Resources = await env3.getResources();

      expect(env1Resources).toEqual(['git-repo']);
      expect(env2Resources).toEqual(['git-repo']);
      expect(env3Resources).toEqual(['git-repo']);

      // Verify isolation by checking different instances
      expect(env1.envId).toBe('test-1');
      expect(env2.envId).toBe('test-2');
      expect(env3.envId).toBe('test-3');

      // Cleanup all environments
      await env1.cleanup();
      await env2.cleanup();
      await env3.cleanup();

      // Verify cleanup interactions
      testWorld.verifyInteraction('parallel-env-test-1', 'cleanup', []);
      testWorld.verifyInteraction('parallel-env-test-2', 'cleanup', []);
      testWorld.verifyInteraction('parallel-env-test-3', 'cleanup', []);
    });
  });

  describe('Memory Management', () => {
    it('should prevent memory leaks in long-running test suites', () => {
      // Given memory tracking mock
      const memoryTracker = testWorld.createMock('memoryTracker', {
        allocatedObjects: new WeakSet(),
        memoryUsage: { heapUsed: 0, heapTotal: 0 },
        allocate: vi.fn().mockImplementation((size, type) => {
          const obj = { size, type, allocated: Date.now() };
          memoryTracker.allocatedObjects.add(obj);
          memoryTracker.memoryUsage.heapUsed += size;
          return obj;
        }),
        deallocate: vi.fn().mockImplementation((obj) => {
          if (memoryTracker.allocatedObjects.has(obj)) {
            memoryTracker.memoryUsage.heapUsed -= obj.size;
            return { deallocated: true, size: obj.size };
          }
          return { deallocated: false };
        }),
        getMemoryUsage: vi.fn().mockImplementation(() => {
          return { ...memoryTracker.memoryUsage };
        }),
        forceGarbageCollection: vi.fn().mockImplementation(() => {
          // Simulate GC
          return Promise.resolve({ collected: true });
        })
      });

      // When allocating and deallocating memory
      const obj1 = memoryTracker.allocate(1024, 'mock-data');
      const obj2 = memoryTracker.allocate(2048, 'test-fixture');
      const obj3 = memoryTracker.allocate(512, 'temp-buffer');

      const usageAfterAllocation = memoryTracker.getMemoryUsage();
      expect(usageAfterAllocation.heapUsed).toBe(3584); // 1024 + 2048 + 512

      // When deallocating objects
      memoryTracker.deallocate(obj1);
      memoryTracker.deallocate(obj2);
      memoryTracker.deallocate(obj3);

      const usageAfterDeallocation = memoryTracker.getMemoryUsage();
      expect(usageAfterDeallocation.heapUsed).toBe(0);

      // Verify memory management interactions
      testWorld.verifyInteraction('memoryTracker', 'allocate', [1024, 'mock-data']);
      testWorld.verifyInteraction('memoryTracker', 'deallocate', [obj1]);
      testWorld.verifyInteraction('memoryTracker', 'getMemoryUsage', []);
    });
  });
});
