/**
 * Backpressure Manager - Native JavaScript Flow Control
 *
 * Manages system backpressure using pure JavaScript without RxJS:
 * - Memory-based backpressure detection
 * - Adaptive rate limiting and throttling
 * - Queue depth monitoring and management
 * - Circuit breaker patterns for system protection
 * - Resource monitoring and automatic adjustment
 *
 * Features:
 * - Native EventEmitter for flow control signals
 * - Configurable pressure thresholds
 * - Automatic system resource monitoring
 * - Graceful degradation under load
 * - Integration with Promise pools and cancellation
 */

import { EventEmitter } from 'events';

export class BackpressureManager extends EventEmitter {
  constructor(options = {}) {
    super();

    this.options = {
      // Memory pressure thresholds
      memoryWarningThreshold: options.memoryWarningThreshold || 0.7, // 70% memory usage
      memoryCriticalThreshold: options.memoryCriticalThreshold || 0.85, // 85% memory usage
      memoryCheckInterval: options.memoryCheckInterval || 1000, // 1 second

      // Queue depth thresholds
      queueWarningThreshold: options.queueWarningThreshold || 100,
      queueCriticalThreshold: options.queueCriticalThreshold || 500,
      maxQueueSize: options.maxQueueSize || 1000,

      // Rate limiting
      enableRateLimiting: options.enableRateLimiting !== false,
      baseRateLimit: options.baseRateLimit || 100, // operations per second
      minRateLimit: options.minRateLimit || 10,
      maxRateLimit: options.maxRateLimit || 1000,

      // Circuit breaker
      circuitBreakerThreshold: options.circuitBreakerThreshold || 0.5, // 50% failure rate
      circuitBreakerWindow: options.circuitBreakerWindow || 60000, // 1 minute
      circuitBreakerCooldown: options.circuitBreakerCooldown || 30000, // 30 seconds

      // Adaptive behavior
      adaptiveAdjustment: options.adaptiveAdjustment !== false,
      adjustmentFactor: options.adjustmentFactor || 0.1, // 10% adjustment
      recoveryFactor: options.recoveryFactor || 0.05, // 5% recovery

      ...options
    };

    // System state
    this.systemPressure = 'normal'; // normal, warning, critical
    this.circuitBreakerState = 'closed'; // closed, open, half-open
    this.currentRateLimit = this.options.baseRateLimit;

    // Monitoring state
    this.metrics = {
      // Pressure events
      memoryPressureEvents: 0,
      queuePressureEvents: 0,
      circuitBreakerTrips: 0,

      // Rate limiting
      rateLimitedOperations: 0,
      currentRate: 0,
      averageRate: 0,

      // System metrics
      memoryUsageHistory: [],
      queueDepthHistory: [],
      rateHistory: [],

      // Circuit breaker
      circuitBreakerHistory: [],
      failureRateHistory: [],

      // Timing
      lastPressureEvent: null,
      lastRateAdjustment: null,
      lastCircuitBreakerTrip: null
    };

    // Active monitoring
    this.monitors = {
      memoryMonitor: null,
      queueMonitor: null,
      rateMonitor: null
    };

    // Registered consumers and producers
    this.consumers = new Map(); // consumerId -> consumer info
    this.producers = new Map(); // producerId -> producer info
    this.queues = new Map(); // queueId -> queue info

    // Rate limiting state
    this.rateLimitBuckets = new Map(); // operationType -> token bucket
    this.lastRateUpdate = Date.now();

    this.isShuttingDown = false;

    // Start monitoring
    this.startMonitoring();
  }

  /**
   * Register a consumer that can receive backpressure signals
   *
   * @param {string} consumerId - Unique consumer identifier
   * @param {object} options - Consumer configuration
   */
  registerConsumer(consumerId, options = {}) {
    const {
      maxQueueDepth = this.options.queueWarningThreshold,
      rateLimitType = 'default',
      onBackpressure = null,
      onRelief = null,
      priority = 5 // 1-10 scale
    } = options;

    const consumer = {
      id: consumerId,
      maxQueueDepth,
      rateLimitType,
      priority,
      currentQueueDepth: 0,
      backpressureActive: false,
      onBackpressure,
      onRelief,
      registeredAt: Date.now(),
      lastBackpressureEvent: null,
      totalBackpressureTime: 0
    };

    this.consumers.set(consumerId, consumer);

    // Initialize rate limit bucket for this consumer type
    if (!this.rateLimitBuckets.has(rateLimitType)) {
      this.initializeRateLimitBucket(rateLimitType);
    }

    return {
      updateQueueDepth: (depth) => this.updateConsumerQueueDepth(consumerId, depth),
      checkRateLimit: (operationCount = 1) => this.checkRateLimit(rateLimitType, operationCount),
      isBackpressureActive: () => consumer.backpressureActive || this.systemPressure !== 'normal'
    };
  }

  /**
   * Register a producer that should respond to backpressure
   *
   * @param {string} producerId - Unique producer identifier
   * @param {object} options - Producer configuration
   */
  registerProducer(producerId, options = {}) {
    const {
      maxOutputRate = this.options.baseRateLimit,
      canThrottle = true,
      onThrottle = null,
      onUnthrottle = null,
      priority = 5
    } = options;

    const producer = {
      id: producerId,
      maxOutputRate,
      currentOutputRate: maxOutputRate,
      canThrottle,
      priority,
      throttled: false,
      onThrottle,
      onUnthrottle,
      registeredAt: Date.now(),
      totalThrottleTime: 0,
      operationCount: 0,
      lastOperationTime: Date.now()
    };

    this.producers.set(producerId, producer);

    return {
      recordOperation: () => this.recordProducerOperation(producerId),
      shouldThrottle: () => this.shouldThrottleProducer(producerId),
      getCurrentRate: () => producer.currentOutputRate,
      isThrottled: () => producer.throttled
    };
  }

  /**
   * Register a queue for monitoring
   *
   * @param {string} queueId - Unique queue identifier
   * @param {object} options - Queue configuration
   */
  registerQueue(queueId, options = {}) {
    const {
      maxSize = this.options.maxQueueSize,
      warningThreshold = this.options.queueWarningThreshold,
      criticalThreshold = this.options.queueCriticalThreshold,
      onWarning = null,
      onCritical = null,
      onNormal = null
    } = options;

    const queue = {
      id: queueId,
      maxSize,
      warningThreshold,
      criticalThreshold,
      currentSize: 0,
      peakSize: 0,
      state: 'normal', // normal, warning, critical
      onWarning,
      onCritical,
      onNormal,
      registeredAt: Date.now(),
      sizeHistory: []
    };

    this.queues.set(queueId, queue);

    return {
      updateSize: (size) => this.updateQueueSize(queueId, size),
      getState: () => queue.state,
      canAcceptMore: () => this.canQueueAcceptMore(queueId)
    };
  }

  /**
   * Check if operation should be rate limited
   *
   * @param {string} operationType - Type of operation
   * @param {number} tokenCount - Number of tokens needed
   * @returns {boolean} True if rate limited
   */
  checkRateLimit(operationType, tokenCount = 1) {
    if (!this.options.enableRateLimiting) {
      return false;
    }

    const bucket = this.rateLimitBuckets.get(operationType);
    if (!bucket) {
      return false;
    }

    // Refill tokens based on time elapsed
    const now = Date.now();
    const timeDelta = (now - bucket.lastRefill) / 1000; // seconds
    const tokensToAdd = Math.floor(timeDelta * bucket.refillRate);

    if (tokensToAdd > 0) {
      bucket.tokens = Math.min(bucket.capacity, bucket.tokens + tokensToAdd);
      bucket.lastRefill = now;
    }

    // Check if enough tokens available
    if (bucket.tokens >= tokenCount) {
      bucket.tokens -= tokenCount;
      return false; // Not rate limited
    }

    // Rate limited
    this.metrics.rateLimitedOperations++;
    return true;
  }

  /**
   * Apply backpressure based on system state
   */
  applyBackpressure(severity = 'warning') {
    const previousPressure = this.systemPressure;
    this.systemPressure = severity;

    if (previousPressure !== severity) {
      this.metrics.lastPressureEvent = Date.now();

      if (severity === 'warning') {
        this.metrics.memoryPressureEvents++;
      } else if (severity === 'critical') {
        this.metrics.queuePressureEvents++;
      }

      // Notify consumers
      for (const consumer of this.consumers.values()) {
        if (consumer.onBackpressure && !consumer.backpressureActive) {
          consumer.backpressureActive = true;
          consumer.lastBackpressureEvent = Date.now();
          consumer.onBackpressure(severity);
        }
      }

      // Throttle producers
      this.throttleProducers(severity);

      // Adjust rate limits
      if (this.options.adaptiveAdjustment) {
        this.adjustRateLimits(severity);
      }

      // Emit backpressure event
      this.emit('backpressure', {
        severity,
        previousSeverity: previousPressure,
        timestamp: Date.now(),
        systemMetrics: this.getSystemMetrics()
      });
    }
  }

  /**
   * Release backpressure when system recovers
   */
  releaseBackpressure() {
    if (this.systemPressure === 'normal') {
      return; // Already normal
    }

    const previousPressure = this.systemPressure;
    this.systemPressure = 'normal';

    // Notify consumers
    for (const consumer of this.consumers.values()) {
      if (consumer.onRelief && consumer.backpressureActive) {
        consumer.backpressureActive = false;
        const backpressureDuration = Date.now() - (consumer.lastBackpressureEvent || 0);
        consumer.totalBackpressureTime += backpressureDuration;
        consumer.onRelief(previousPressure, backpressureDuration);
      }
    }

    // Unthrottle producers
    this.unthrottleProducers();

    // Gradually restore rate limits
    if (this.options.adaptiveAdjustment) {
      this.recoverRateLimits();
    }

    // Emit relief event
    this.emit('relief', {
      previousSeverity: previousPressure,
      timestamp: Date.now(),
      systemMetrics: this.getSystemMetrics()
    });
  }

  /**
   * Update consumer queue depth and trigger backpressure if needed
   */
  updateConsumerQueueDepth(consumerId, depth) {
    const consumer = this.consumers.get(consumerId);
    if (!consumer) {
      return;
    }

    consumer.currentQueueDepth = depth;

    // Check individual consumer backpressure
    if (depth >= consumer.maxQueueDepth && !consumer.backpressureActive) {
      if (consumer.onBackpressure) {
        consumer.backpressureActive = true;
        consumer.lastBackpressureEvent = Date.now();
        consumer.onBackpressure('queue_full');
      }
    } else if (depth < consumer.maxQueueDepth * 0.8 && consumer.backpressureActive) {
      if (consumer.onRelief) {
        consumer.backpressureActive = false;
        const backpressureDuration = Date.now() - (consumer.lastBackpressureEvent || 0);
        consumer.totalBackpressureTime += backpressureDuration;
        consumer.onRelief('queue_normal', backpressureDuration);
      }
    }
  }

  /**
   * Update queue size and check thresholds
   */
  updateQueueSize(queueId, size) {
    const queue = this.queues.get(queueId);
    if (!queue) {
      return;
    }

    queue.currentSize = size;
    queue.peakSize = Math.max(queue.peakSize, size);

    // Add to history
    queue.sizeHistory.push({
      timestamp: Date.now(),
      size
    });

    // Trim history
    if (queue.sizeHistory.length > 100) {
      queue.sizeHistory = queue.sizeHistory.slice(-50);
    }

    // Check thresholds
    let newState = 'normal';
    if (size >= queue.criticalThreshold) {
      newState = 'critical';
    } else if (size >= queue.warningThreshold) {
      newState = 'warning';
    }

    // State change handling
    if (newState !== queue.state) {
      const previousState = queue.state;
      queue.state = newState;

      switch (newState) {
        case 'warning':
          if (queue.onWarning) queue.onWarning(size, previousState);
          break;
        case 'critical':
          if (queue.onCritical) queue.onCritical(size, previousState);
          this.applyBackpressure('critical');
          break;
        case 'normal':
          if (queue.onNormal) queue.onNormal(size, previousState);
          if (this.shouldReleaseBackpressure()) {
            this.releaseBackpressure();
          }
          break;
      }
    }
  }

  /**
   * Check if queue can accept more items
   */
  canQueueAcceptMore(queueId) {
    const queue = this.queues.get(queueId);
    if (!queue) {
      return true; // Unknown queue, assume OK
    }

    return queue.currentSize < queue.maxSize;
  }

  /**
   * Record producer operation for rate calculation
   */
  recordProducerOperation(producerId) {
    const producer = this.producers.get(producerId);
    if (!producer) {
      return;
    }

    const now = Date.now();
    producer.operationCount++;
    producer.lastOperationTime = now;

    // Calculate current rate
    const timeDelta = (now - producer.registeredAt) / 1000; // seconds
    producer.currentOutputRate = producer.operationCount / timeDelta;
  }

  /**
   * Check if producer should be throttled
   */
  shouldThrottleProducer(producerId) {
    const producer = this.producers.get(producerId);
    if (!producer || !producer.canThrottle) {
      return false;
    }

    // System-level throttling
    if (this.systemPressure !== 'normal') {
      return true;
    }

    // Individual rate-based throttling
    return producer.currentOutputRate > producer.maxOutputRate;
  }

  /**
   * Throttle all producers based on backpressure severity
   */
  throttleProducers(severity) {
    let throttleFactor = 1.0;

    switch (severity) {
      case 'warning':
        throttleFactor = 0.7; // Reduce to 70%
        break;
      case 'critical':
        throttleFactor = 0.3; // Reduce to 30%
        break;
    }

    for (const producer of this.producers.values()) {
      if (producer.canThrottle && !producer.throttled) {
        producer.throttled = true;
        producer.currentOutputRate = producer.maxOutputRate * throttleFactor;

        if (producer.onThrottle) {
          producer.onThrottle(severity, throttleFactor);
        }
      }
    }
  }

  /**
   * Unthrottle producers when backpressure is released
   */
  unthrottleProducers() {
    for (const producer of this.producers.values()) {
      if (producer.throttled) {
        producer.throttled = false;
        producer.currentOutputRate = producer.maxOutputRate;

        if (producer.onUnthrottle) {
          producer.onUnthrottle();
        }
      }
    }
  }

  /**
   * Initialize rate limit token bucket
   */
  initializeRateLimitBucket(operationType) {
    const bucket = {
      capacity: this.currentRateLimit,
      tokens: this.currentRateLimit,
      refillRate: this.currentRateLimit / 60, // tokens per second (rate per minute)
      lastRefill: Date.now()
    };

    this.rateLimitBuckets.set(operationType, bucket);
  }

  /**
   * Adjust rate limits based on system pressure
   */
  adjustRateLimits(severity) {
    let adjustmentFactor = 1.0;

    switch (severity) {
      case 'warning':
        adjustmentFactor = 1.0 - this.options.adjustmentFactor; // Reduce by 10%
        break;
      case 'critical':
        adjustmentFactor = 1.0 - (this.options.adjustmentFactor * 2); // Reduce by 20%
        break;
    }

    this.currentRateLimit = Math.max(
      this.options.minRateLimit,
      Math.floor(this.currentRateLimit * adjustmentFactor)
    );

    // Update all buckets
    for (const bucket of this.rateLimitBuckets.values()) {
      bucket.capacity = this.currentRateLimit;
      bucket.refillRate = this.currentRateLimit / 60;
    }

    this.metrics.lastRateAdjustment = Date.now();
  }

  /**
   * Gradually recover rate limits
   */
  recoverRateLimits() {
    const recoveryAmount = Math.floor(this.currentRateLimit * this.options.recoveryFactor);

    this.currentRateLimit = Math.min(
      this.options.maxRateLimit,
      this.currentRateLimit + recoveryAmount
    );

    // Update all buckets
    for (const bucket of this.rateLimitBuckets.values()) {
      bucket.capacity = this.currentRateLimit;
      bucket.refillRate = this.currentRateLimit / 60;
    }
  }

  /**
   * Check if backpressure should be released
   */
  shouldReleaseBackpressure() {
    // Check system memory pressure
    const memoryUsage = this.getMemoryUsage();
    if (memoryUsage >= this.options.memoryWarningThreshold) {
      return false;
    }

    // Check queue states
    for (const queue of this.queues.values()) {
      if (queue.state !== 'normal') {
        return false;
      }
    }

    // Check consumer states
    for (const consumer of this.consumers.values()) {
      if (consumer.backpressureActive) {
        return false;
      }
    }

    return true;
  }

  /**
   * Start system monitoring
   */
  startMonitoring() {
    // Memory monitoring
    this.monitors.memoryMonitor = setInterval(() => {
      if (!this.isShuttingDown) {
        this.checkMemoryPressure();
      }
    }, this.options.memoryCheckInterval);

    // Rate monitoring
    this.monitors.rateMonitor = setInterval(() => {
      if (!this.isShuttingDown) {
        this.updateRateMetrics();
      }
    }, 5000); // Every 5 seconds
  }

  /**
   * Check memory pressure
   */
  checkMemoryPressure() {
    const memoryUsage = this.getMemoryUsage();

    // Add to history
    this.metrics.memoryUsageHistory.push({
      timestamp: Date.now(),
      usage: memoryUsage
    });

    // Trim history
    if (this.metrics.memoryUsageHistory.length > 100) {
      this.metrics.memoryUsageHistory = this.metrics.memoryUsageHistory.slice(-50);
    }

    // Check thresholds
    if (memoryUsage >= this.options.memoryCriticalThreshold) {
      this.applyBackpressure('critical');
    } else if (memoryUsage >= this.options.memoryWarningThreshold) {
      this.applyBackpressure('warning');
    } else if (this.systemPressure !== 'normal' && this.shouldReleaseBackpressure()) {
      this.releaseBackpressure();
    }
  }

  /**
   * Get current memory usage as percentage
   */
  getMemoryUsage() {
    const memInfo = process.memoryUsage();
    const totalMemory = memInfo.heapTotal + memInfo.external;
    const usedMemory = memInfo.heapUsed;

    return usedMemory / totalMemory;
  }

  /**
   * Update rate metrics
   */
  updateRateMetrics() {
    const now = Date.now();
    const timeDelta = (now - this.lastRateUpdate) / 1000; // seconds

    // Calculate system-wide rate
    let totalOperations = 0;
    for (const producer of this.producers.values()) {
      totalOperations += producer.operationCount;
    }

    this.metrics.currentRate = totalOperations / timeDelta;

    // Update average rate
    const rateHistoryLength = this.metrics.rateHistory.length;
    if (rateHistoryLength > 0) {
      const totalRate = this.metrics.rateHistory.reduce((sum, entry) => sum + entry.rate, 0);
      this.metrics.averageRate = (totalRate + this.metrics.currentRate) / (rateHistoryLength + 1);
    } else {
      this.metrics.averageRate = this.metrics.currentRate;
    }

    // Add to history
    this.metrics.rateHistory.push({
      timestamp: now,
      rate: this.metrics.currentRate
    });

    // Trim history
    if (this.metrics.rateHistory.length > 100) {
      this.metrics.rateHistory = this.metrics.rateHistory.slice(-50);
    }

    this.lastRateUpdate = now;
  }

  /**
   * Get current system metrics
   */
  getSystemMetrics() {
    const memoryUsage = this.getMemoryUsage();

    return {
      systemPressure: this.systemPressure,
      memoryUsage,
      currentRateLimit: this.currentRateLimit,
      currentRate: this.metrics.currentRate,
      activeConsumers: this.consumers.size,
      activeProducers: this.producers.size,
      activeQueues: this.queues.size,
      circuitBreakerState: this.circuitBreakerState
    };
  }

  /**
   * Get comprehensive metrics
   */
  getMetrics() {
    return {
      system: this.getSystemMetrics(),

      pressure: {
        memoryPressureEvents: this.metrics.memoryPressureEvents,
        queuePressureEvents: this.metrics.queuePressureEvents,
        lastPressureEvent: this.metrics.lastPressureEvent
      },

      rateLimit: {
        rateLimitedOperations: this.metrics.rateLimitedOperations,
        currentRateLimit: this.currentRateLimit,
        baseRateLimit: this.options.baseRateLimit,
        lastRateAdjustment: this.metrics.lastRateAdjustment
      },

      consumers: Array.from(this.consumers.values()).map(c => ({
        id: c.id,
        queueDepth: c.currentQueueDepth,
        backpressureActive: c.backpressureActive,
        totalBackpressureTime: c.totalBackpressureTime
      })),

      producers: Array.from(this.producers.values()).map(p => ({
        id: p.id,
        currentRate: p.currentOutputRate,
        throttled: p.throttled,
        operationCount: p.operationCount
      })),

      queues: Array.from(this.queues.values()).map(q => ({
        id: q.id,
        currentSize: q.currentSize,
        peakSize: q.peakSize,
        state: q.state
      }))
    };
  }

  /**
   * Shutdown the backpressure manager
   */
  async shutdown() {
    if (this.isShuttingDown) {
      return;
    }

    this.isShuttingDown = true;

    // Stop all monitors
    Object.values(this.monitors).forEach(monitor => {
      if (monitor) {
        clearInterval(monitor);
      }
    });

    // Release all backpressure
    if (this.systemPressure !== 'normal') {
      this.releaseBackpressure();
    }

    // Clear all registrations
    this.consumers.clear();
    this.producers.clear();
    this.queues.clear();
    this.rateLimitBuckets.clear();

    console.log('BackpressureManager shutdown completed');
  }
}

export default BackpressureManager;