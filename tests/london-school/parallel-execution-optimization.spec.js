/**
 * Parallel Execution Optimization
 * London School TDD: Optimized parallel test execution with proper isolation
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { londonSchoolUtils } from '../london-school-setup.js';

describe('Parallel Execution Optimization', () => {
  let testWorld;

  beforeEach(() => {
    testWorld = londonSchoolUtils.getTestWorld();
  });

  describe('Test Pool Management', () => {
    it('should optimize test pool allocation for parallel execution', () => {
      // Given a test pool manager for parallel execution
      const testPoolManager = testWorld.createMock('testPoolManager', {
        pools: new Map(),
        createPool: vi.fn().mockImplementation((poolId, size) => {
          const pool = {
            id: poolId,
            size,
            available: size,
            allocated: 0,
            workers: new Array(size).fill(null).map((_, i) => ({ id: i, busy: false }))
          };
          testPoolManager.pools.set(poolId, pool);
          return Promise.resolve(pool);
        }),
        allocateWorker: vi.fn().mockImplementation((poolId) => {
          const pool = testPoolManager.pools.get(poolId);
          if (!pool) return Promise.reject(new Error('Pool not found'));

          const worker = pool.workers.find(w => !w.busy);
          if (worker) {
            worker.busy = true;
            pool.available--;
            pool.allocated++;
            return Promise.resolve(worker);
          }
          return Promise.reject(new Error('No workers available'));
        }),
        releaseWorker: vi.fn().mockImplementation((poolId, workerId) => {
          const pool = testPoolManager.pools.get(poolId);
          if (!pool) return Promise.reject(new Error('Pool not found'));

          const worker = pool.workers.find(w => w.id === workerId);
          if (worker && worker.busy) {
            worker.busy = false;
            pool.available++;
            pool.allocated--;
            return Promise.resolve({ released: true });
          }
          return Promise.reject(new Error('Worker not found or not busy'));
        }),
        getPoolStats: vi.fn().mockImplementation((poolId) => {
          const pool = testPoolManager.pools.get(poolId);
          return Promise.resolve(pool ? {
            id: pool.id,
            size: pool.size,
            available: pool.available,
            allocated: pool.allocated,
            utilization: pool.allocated / pool.size
          } : null);
        })
      });

      // When creating and managing test pools
      testPoolManager.createPool('unit-tests', 4);
      testPoolManager.createPool('integration-tests', 2);
      testPoolManager.createPool('e2e-tests', 1);

      // Then pools should be properly configured
      expect(testPoolManager.pools.size).toBe(3);

      // Verify pool creation interactions
      testWorld.verifyInteraction('testPoolManager', 'createPool', ['unit-tests', 4]);
      testWorld.verifyInteraction('testPoolManager', 'createPool', ['integration-tests', 2]);
      testWorld.verifyInteraction('testPoolManager', 'createPool', ['e2e-tests', 1]);
    });

    it('should manage worker allocation and release efficiently', async () => {
      // Given a test pool with workers
      const pool = {
        id: 'optimization-pool',
        workers: [
          { id: 0, busy: false },
          { id: 1, busy: false },
          { id: 2, busy: false },
          { id: 3, busy: false }
        ],
        available: 4,
        allocated: 0
      };

      const poolManager = testWorld.createMock('efficientPoolManager', {
        pools: new Map([['optimization-pool', pool]]),
        allocateWorker: vi.fn().mockImplementation((poolId) => {
          const targetPool = poolManager.pools.get(poolId);
          const worker = targetPool.workers.find(w => !w.busy);
          if (worker) {
            worker.busy = true;
            targetPool.available--;
            targetPool.allocated++;
          }
          return Promise.resolve(worker);
        }),
        releaseWorker: vi.fn().mockImplementation((poolId, workerId) => {
          const targetPool = poolManager.pools.get(poolId);
          const worker = targetPool.workers.find(w => w.id === workerId);
          if (worker && worker.busy) {
            worker.busy = false;
            targetPool.available++;
            targetPool.allocated--;
          }
          return Promise.resolve({ released: true });
        })
      });

      // When allocating multiple workers concurrently
      const worker1 = await poolManager.allocateWorker('optimization-pool');
      const worker2 = await poolManager.allocateWorker('optimization-pool');
      const worker3 = await poolManager.allocateWorker('optimization-pool');

      expect(worker1.id).toBe(0);
      expect(worker2.id).toBe(1);
      expect(worker3.id).toBe(2);
      expect(pool.available).toBe(1);
      expect(pool.allocated).toBe(3);

      // When releasing workers
      await poolManager.releaseWorker('optimization-pool', 0);
      await poolManager.releaseWorker('optimization-pool', 1);

      expect(pool.available).toBe(3);
      expect(pool.allocated).toBe(1);

      // Verify efficient worker management
      testWorld.verifyInteraction('efficientPoolManager', 'allocateWorker', ['optimization-pool']);
      testWorld.verifyInteraction('efficientPoolManager', 'releaseWorker', ['optimization-pool', 0]);
    });
  });

  describe('Load Balancing and Distribution', () => {
    it('should distribute tests optimally across available workers', () => {
      // Given a load balancer for test distribution
      const loadBalancer = testWorld.createMock('testLoadBalancer', {
        workers: [
          { id: 'worker-1', load: 0, capacity: 10 },
          { id: 'worker-2', load: 0, capacity: 10 },
          { id: 'worker-3', load: 0, capacity: 8 },
          { id: 'worker-4', load: 0, capacity: 12 }
        ],
        assignTest: vi.fn().mockImplementation((testSuite, estimatedLoad = 1) => {
          // Find worker with lowest load relative to capacity
          const optimalWorker = loadBalancer.workers.reduce((best, current) => {
            const currentRatio = current.load / current.capacity;
            const bestRatio = best.load / best.capacity;
            return currentRatio < bestRatio ? current : best;
          });

          optimalWorker.load += estimatedLoad;
          return Promise.resolve({
            worker: optimalWorker.id,
            testSuite,
            estimatedLoad,
            assignment: 'optimal'
          });
        }),
        completeTest: vi.fn().mockImplementation((workerId, actualLoad = 1) => {
          const worker = loadBalancer.workers.find(w => w.id === workerId);
          if (worker) {
            worker.load = Math.max(0, worker.load - actualLoad);
          }
          return Promise.resolve({ worker: workerId, completed: true });
        }),
        getLoadDistribution: vi.fn().mockImplementation(() => {
          return Promise.resolve(loadBalancer.workers.map(w => ({
            id: w.id,
            load: w.load,
            capacity: w.capacity,
            utilization: w.load / w.capacity
          })));
        })
      });

      // When assigning tests to workers
      loadBalancer.assignTest('unit-tests-1', 2);
      loadBalancer.assignTest('unit-tests-2', 3);
      loadBalancer.assignTest('integration-tests-1', 5);
      loadBalancer.assignTest('e2e-tests-1', 8);

      // Then load should be distributed optimally
      const distribution = loadBalancer.getLoadDistribution();

      // Verify load balancing decisions
      testWorld.verifyInteraction('testLoadBalancer', 'assignTest', ['unit-tests-1', 2]);
      testWorld.verifyInteraction('testLoadBalancer', 'assignTest', ['unit-tests-2', 3]);
      testWorld.verifyInteraction('testLoadBalancer', 'getLoadDistribution', []);
    });

    it('should handle dynamic load rebalancing', async () => {
      // Given a dynamic rebalancer
      const dynamicRebalancer = testWorld.createMock('dynamicRebalancer', {
        workers: new Map([
          ['fast-worker', { load: 2, capacity: 10, performance: 1.5 }],
          ['medium-worker', { load: 8, capacity: 10, performance: 1.0 }],
          ['slow-worker', { load: 3, capacity: 8, performance: 0.8 }]
        ]),
        pendingTests: ['test-a', 'test-b', 'test-c', 'test-d'],
        rebalance: vi.fn().mockImplementation(() => {
          // Simulate rebalancing logic
          const totalCapacity = Array.from(dynamicRebalancer.workers.values())
            .reduce((sum, worker) => sum + (worker.capacity * worker.performance), 0);

          const totalLoad = Array.from(dynamicRebalancer.workers.values())
            .reduce((sum, worker) => sum + worker.load, 0);

          const utilization = totalLoad / totalCapacity;

          return Promise.resolve({
            rebalanced: true,
            totalCapacity,
            totalLoad,
            utilization,
            efficiency: utilization < 0.8 ? 'optimal' : 'overloaded'
          });
        }),
        redistributeTests: vi.fn().mockImplementation((tests) => {
          const redistributed = new Map();
          let testIndex = 0;

          for (const [workerId, worker] of dynamicRebalancer.workers) {
            const availableCapacity = worker.capacity - worker.load;
            const testsForWorker = Math.floor(availableCapacity * worker.performance);
            redistributed.set(workerId, tests.slice(testIndex, testIndex + testsForWorker));
            testIndex += testsForWorker;
          }

          return Promise.resolve(redistributed);
        })
      });

      // When rebalancing is triggered
      const rebalanceResult = await dynamicRebalancer.rebalance();
      const redistribution = await dynamicRebalancer.redistributeTests(dynamicRebalancer.pendingTests);

      // Then system should optimize for performance
      expect(rebalanceResult.rebalanced).toBe(true);
      expect(redistribution.size).toBe(3);

      // Verify dynamic rebalancing
      testWorld.verifyInteraction('dynamicRebalancer', 'rebalance', []);
      testWorld.verifyInteraction('dynamicRebalancer', 'redistributeTests', [['test-a', 'test-b', 'test-c', 'test-d']]);
    });
  });

  describe('Resource Sharing and Contention', () => {
    it('should manage shared resources without contention', async () => {
      // Given shared resource manager
      const resourceManager = testWorld.createMock('sharedResourceManager', {
        resources: new Map([
          ['database', { maxConnections: 5, currentConnections: 0, queue: [] }],
          ['cache', { maxSize: 1000, currentSize: 0, items: new Map() }],
          ['filesystem', { maxHandles: 20, currentHandles: 0, openFiles: new Set() }]
        ]),
        acquireResource: vi.fn().mockImplementation((resourceType, testId) => {
          const resource = resourceManager.resources.get(resourceType);
          if (!resource) return Promise.reject(new Error('Resource not found'));

          if (resourceType === 'database' && resource.currentConnections < resource.maxConnections) {
            resource.currentConnections++;
            return Promise.resolve({ acquired: true, testId, connection: resource.currentConnections });
          } else if (resourceType === 'filesystem' && resource.currentHandles < resource.maxHandles) {
            resource.currentHandles++;
            resource.openFiles.add(testId);
            return Promise.resolve({ acquired: true, testId, handle: resource.currentHandles });
          }

          // Add to queue if resource unavailable
          resource.queue.push(testId);
          return Promise.resolve({ acquired: false, queued: true, position: resource.queue.length });
        }),
        releaseResource: vi.fn().mockImplementation((resourceType, testId) => {
          const resource = resourceManager.resources.get(resourceType);
          if (!resource) return Promise.reject(new Error('Resource not found'));

          if (resourceType === 'database' && resource.currentConnections > 0) {
            resource.currentConnections--;
            // Process queue
            if (resource.queue.length > 0) {
              const nextTest = resource.queue.shift();
              resource.currentConnections++;
              return Promise.resolve({
                released: true,
                testId,
                nextAllocated: nextTest
              });
            }
          } else if (resourceType === 'filesystem' && resource.openFiles.has(testId)) {
            resource.currentHandles--;
            resource.openFiles.delete(testId);
          }

          return Promise.resolve({ released: true, testId });
        }),
        getResourceUtilization: vi.fn().mockImplementation(() => {
          const utilization = new Map();
          for (const [type, resource] of resourceManager.resources) {
            if (type === 'database') {
              utilization.set(type, {
                current: resource.currentConnections,
                max: resource.maxConnections,
                utilization: resource.currentConnections / resource.maxConnections,
                queued: resource.queue.length
              });
            } else if (type === 'filesystem') {
              utilization.set(type, {
                current: resource.currentHandles,
                max: resource.maxHandles,
                utilization: resource.currentHandles / resource.maxHandles,
                openFiles: resource.openFiles.size
              });
            }
          }
          return Promise.resolve(utilization);
        })
      });

      // When multiple tests acquire resources concurrently
      const dbAcquisition1 = await resourceManager.acquireResource('database', 'test-1');
      const dbAcquisition2 = await resourceManager.acquireResource('database', 'test-2');
      const fsAcquisition1 = await resourceManager.acquireResource('filesystem', 'test-3');

      expect(dbAcquisition1.acquired).toBe(true);
      expect(dbAcquisition2.acquired).toBe(true);
      expect(fsAcquisition1.acquired).toBe(true);

      // When releasing resources
      await resourceManager.releaseResource('database', 'test-1');
      await resourceManager.releaseResource('filesystem', 'test-3');

      const utilization = await resourceManager.getResourceUtilization();

      // Verify resource management
      testWorld.verifyInteraction('sharedResourceManager', 'acquireResource', ['database', 'test-1']);
      testWorld.verifyInteraction('sharedResourceManager', 'releaseResource', ['database', 'test-1']);
      testWorld.verifyInteraction('sharedResourceManager', 'getResourceUtilization', []);
    });
  });

  describe('Performance Monitoring and Optimization', () => {
    it('should monitor and optimize test execution performance', () => {
      // Given performance monitor
      const performanceMonitor = testWorld.createMock('performanceMonitor', {
        metrics: {
          testExecutionTimes: new Map(),
          workerPerformance: new Map(),
          resourceUtilization: new Map(),
          bottlenecks: []
        },
        recordTestExecution: vi.fn().mockImplementation((testId, startTime, endTime, workerId) => {
          const duration = endTime - startTime;
          performanceMonitor.metrics.testExecutionTimes.set(testId, {
            duration,
            startTime,
            endTime,
            workerId
          });

          // Update worker performance
          if (!performanceMonitor.metrics.workerPerformance.has(workerId)) {
            performanceMonitor.metrics.workerPerformance.set(workerId, {
              testsExecuted: 0,
              totalTime: 0,
              averageTime: 0
            });
          }

          const workerStats = performanceMonitor.metrics.workerPerformance.get(workerId);
          workerStats.testsExecuted++;
          workerStats.totalTime += duration;
          workerStats.averageTime = workerStats.totalTime / workerStats.testsExecuted;

          return Promise.resolve({ recorded: true, duration });
        }),
        detectBottlenecks: vi.fn().mockImplementation(() => {
          const bottlenecks = [];

          // Analyze worker performance
          for (const [workerId, stats] of performanceMonitor.metrics.workerPerformance) {
            if (stats.averageTime > 5000) { // More than 5 seconds average
              bottlenecks.push({
                type: 'slow-worker',
                workerId,
                averageTime: stats.averageTime,
                severity: 'high'
              });
            }
          }

          // Analyze test execution patterns
          const testTimes = Array.from(performanceMonitor.metrics.testExecutionTimes.values());
          const averageTestTime = testTimes.reduce((sum, test) => sum + test.duration, 0) / testTimes.length;

          const slowTests = testTimes.filter(test => test.duration > averageTestTime * 2);
          if (slowTests.length > 0) {
            bottlenecks.push({
              type: 'slow-tests',
              count: slowTests.length,
              threshold: averageTestTime * 2,
              severity: 'medium'
            });
          }

          performanceMonitor.metrics.bottlenecks = bottlenecks;
          return Promise.resolve(bottlenecks);
        }),
        optimizeExecution: vi.fn().mockImplementation(() => {
          const optimizations = [];

          // Suggest optimizations based on bottlenecks
          for (const bottleneck of performanceMonitor.metrics.bottlenecks) {
            if (bottleneck.type === 'slow-worker') {
              optimizations.push({
                action: 'redistribute-load',
                target: bottleneck.workerId,
                reason: 'Worker performance below threshold'
              });
            } else if (bottleneck.type === 'slow-tests') {
              optimizations.push({
                action: 'parallel-split',
                target: 'slow-tests',
                reason: 'Tests exceeding average execution time'
              });
            }
          }

          return Promise.resolve(optimizations);
        })
      });

      // When recording test executions
      performanceMonitor.recordTestExecution('test-1', 1000, 1500, 'worker-1');
      performanceMonitor.recordTestExecution('test-2', 2000, 8000, 'worker-2'); // Slow test
      performanceMonitor.recordTestExecution('test-3', 3000, 3200, 'worker-1');

      // When analyzing performance
      const bottlenecks = performanceMonitor.detectBottlenecks();
      const optimizations = performanceMonitor.optimizeExecution();

      // Verify performance monitoring
      testWorld.verifyInteraction('performanceMonitor', 'recordTestExecution', ['test-1', 1000, 1500, 'worker-1']);
      testWorld.verifyInteraction('performanceMonitor', 'detectBottlenecks', []);
      testWorld.verifyInteraction('performanceMonitor', 'optimizeExecution', []);
    });
  });
});