/**
 * High-Performance Content Retrieval System
 * 
 * Features:
 * - LRU cache for sub-millisecond access
 * - Predictive warming based on access patterns
 * - Access frequency tracking for optimization
 * - Batch prefetching for related content
 * - Performance monitoring and metrics
 */
export class Retrieval {
  constructor(options = {}) {
    this.options = {
      lruCacheSize: options.lruCacheSize || 1000,
      enablePredictiveWarm: options.enablePredictiveWarm !== false,
      warmupBatchSize: options.warmupBatchSize || 100,
      accessCountThreshold: options.accessCountThreshold || 3,
      warmupInterval: options.warmupInterval || 30000, // 30 seconds
      maxWarmupTime: options.maxWarmupTime || 5000, // 5 seconds
      enableAccessTracking: options.enableAccessTracking !== false,
      ...options
    }
    
    // LRU cache implementation using Map (maintains insertion order)
    this.lruCache = new Map()
    this.storage = null
    
    // Access pattern tracking for predictive warming
    this.accessPatterns = new Map()
    this.relatedContent = new Map() // Track content accessed together
    
    // Warmup state
    this.warmupTimer = null
    this.isWarming = false
    this.lastWarmup = 0
    
    // Performance metrics
    this.metrics = {
      hits: 0,
      misses: 0,
      lruHits: 0,
      storageHits: 0,
      warmupEvents: 0,
      warmupHits: 0,
      retrievalTimes: [],
      accessCounts: new Map(),
      startTime: Date.now()
    }
  }

  /**
   * Initialize retrieval system with storage backend
   */
  async init(storage) {
    this.storage = storage
    
    // Start predictive warming if enabled
    if (this.options.enablePredictiveWarm) {
      this.startPredictiveWarming()
    }
    
    // Perform initial cache warming
    await this.initialWarmup()
    
    return {
      status: 'initialized',
      lruCacheSize: this.options.lruCacheSize,
      predictiveWarming: this.options.enablePredictiveWarm
    }
  }

  /**
   * Retrieve content with LRU caching and access tracking
   */
  async get(keyOrHash) {
    const startTime = performance.now()
    let result = null
    let source = 'miss'
    
    // Step 1: Check LRU cache (fastest path)
    if (this.lruCache.has(keyOrHash)) {
      result = this.lruCache.get(keyOrHash)
      
      // Move to end (most recently used)
      this.lruCache.delete(keyOrHash)
      this.lruCache.set(keyOrHash, result)
      
      source = 'lru'
      this.metrics.lruHits++
      this.metrics.hits++
    }
    
    // Step 2: Try storage lookup if not in LRU cache
    if (!result) {
      // Check if keyOrHash is a key that maps to a hash
      let hash = keyOrHash
      if (this.storage.has(keyOrHash) && !keyOrHash.match(/^[a-f0-9]{64}$/)) {
        hash = this.storage.getHashByKey(keyOrHash)
      }
      
      if (hash) {
        result = await this.storage.retrieve(hash)
        if (result) {
          source = 'storage'
          this.metrics.storageHits++
          this.metrics.hits++
          
          // Add to LRU cache for future access
          this.addToLRUCache(keyOrHash, result)
        }
      }
    }
    
    const retrievalTime = performance.now() - startTime
    this.metrics.retrievalTimes.push(retrievalTime)
    
    // Limit metrics array size
    if (this.metrics.retrievalTimes.length > 1000) {
      this.metrics.retrievalTimes = this.metrics.retrievalTimes.slice(-500)
    }
    
    if (result) {
      // Track access patterns for predictive warming
      this.trackAccess(keyOrHash, result)
      
      return {
        ...result,
        fromMemory: source === 'lru',
        retrievalTime,
        source
      }
    }
    
    this.metrics.misses++
    return null
  }

  /**
   * Prime the cache with content
   */
  async prime(keyOrHash, entry) {
    this.addToLRUCache(keyOrHash, entry)
    return true
  }

  /**
   * Check if content exists in cache or storage
   */
  async has(keyOrHash) {
    // Check LRU cache first
    if (this.lruCache.has(keyOrHash)) {
      return true
    }
    
    // Check storage
    return this.storage ? this.storage.has(keyOrHash) : false
  }

  /**
   * Remove content from cache
   */
  async remove(keyOrHash) {
    let removed = false
    
    // Remove from LRU cache
    if (this.lruCache.has(keyOrHash)) {
      this.lruCache.delete(keyOrHash)
      removed = true
    }
    
    // Remove from access patterns
    if (this.accessPatterns.has(keyOrHash)) {
      this.accessPatterns.delete(keyOrHash)
      removed = true
    }
    
    // Clean up related content tracking
    this.cleanupRelatedContent(keyOrHash)
    
    return removed
  }

  /**
   * Clear all cached content
   */
  async clear() {
    this.lruCache.clear()
    this.accessPatterns.clear()
    this.relatedContent.clear()
    this.resetMetrics()
  }

  /**
   * Sync cache with storage after GC or changes
   */
  async syncWithStorage() {
    if (!this.storage) return
    
    const toRemove = []
    
    // Check each cached item still exists in storage
    for (const [keyOrHash, entry] of this.lruCache.entries()) {
      if (!(await this.storage.has(keyOrHash))) {
        toRemove.push(keyOrHash)
      }
    }
    
    // Remove stale entries
    for (const keyOrHash of toRemove) {
      await this.remove(keyOrHash)
    }
    
    return { removed: toRemove.length }
  }

  /**
   * Get retrieval performance statistics
   */
  async getStats() {
    const uptime = Date.now() - this.metrics.startTime
    const totalRequests = this.metrics.hits + this.metrics.misses
    
    let avgRetrievalTime = 0
    if (this.metrics.retrievalTimes.length > 0) {
      avgRetrievalTime = this.metrics.retrievalTimes.reduce((sum, time) => sum + time, 0) / 
                        this.metrics.retrievalTimes.length
    }
    
    const hitRate = totalRequests > 0 ? (this.metrics.hits / totalRequests) * 100 : 0
    const lruHitRate = totalRequests > 0 ? (this.metrics.lruHits / totalRequests) * 100 : 0
    
    return {
      // Cache statistics
      lruCacheSize: this.lruCache.size,
      maxLruCacheSize: this.options.lruCacheSize,
      lruUtilization: (this.lruCache.size / this.options.lruCacheSize) * 100,
      
      // Performance metrics
      hitRate: Number(hitRate.toFixed(2)),
      lruHitRate: Number(lruHitRate.toFixed(2)),
      averageRetrievalTime: Number(avgRetrievalTime.toFixed(3)),
      
      // Access metrics
      totalRequests,
      hits: this.metrics.hits,
      misses: this.metrics.misses,
      lruHits: this.metrics.lruHits,
      storageHits: this.metrics.storageHits,
      
      // Warming metrics
      warmupEvents: this.metrics.warmupEvents,
      warmupHits: this.metrics.warmupHits,
      accessPatternsTracked: this.accessPatterns.size,
      
      // Timing
      uptime
    }
  }

  /**
   * Get average retrieval time
   */
  async getAverageRetrievalTime() {
    if (this.metrics.retrievalTimes.length === 0) return 0
    
    return this.metrics.retrievalTimes.reduce((sum, time) => sum + time, 0) / 
           this.metrics.retrievalTimes.length
  }

  /**
   * Get hot keys (frequently accessed)
   */
  getHotKeys(limit = 10) {
    const sorted = Array.from(this.accessPatterns.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, limit)
    
    return sorted.map(([key, pattern]) => ({
      key: key.substring(0, 16) + '...',
      accessCount: pattern.count,
      lastAccess: pattern.lastAccess,
      avgInterval: pattern.avgInterval
    }))
  }

  // Private methods

  /**
   * Add entry to LRU cache with eviction
   */
  addToLRUCache(key, entry) {
    // Remove if already exists (will re-add at end)
    if (this.lruCache.has(key)) {
      this.lruCache.delete(key)
    }
    
    // Evict least recently used if at capacity
    while (this.lruCache.size >= this.options.lruCacheSize) {
      const oldestKey = this.lruCache.keys().next().value
      this.lruCache.delete(oldestKey)
    }
    
    // Add to end (most recently used)
    this.lruCache.set(key, entry)
  }

  /**
   * Track access patterns for predictive warming
   */
  trackAccess(keyOrHash, entry) {
    if (!this.options.enableAccessTracking) return
    
    const now = Date.now()
    
    if (!this.accessPatterns.has(keyOrHash)) {
      this.accessPatterns.set(keyOrHash, {
        count: 0,
        firstAccess: now,
        lastAccess: now,
        intervals: [],
        avgInterval: 0,
        relatedKeys: new Set()
      })
    }
    
    const pattern = this.accessPatterns.get(keyOrHash)
    
    // Update access count and timing
    if (pattern.lastAccess > 0) {
      const interval = now - pattern.lastAccess
      pattern.intervals.push(interval)
      
      // Keep only recent intervals for average calculation
      if (pattern.intervals.length > 10) {
        pattern.intervals = pattern.intervals.slice(-10)
      }
      
      pattern.avgInterval = pattern.intervals.reduce((sum, interval) => sum + interval, 0) / 
                           pattern.intervals.length
    }
    
    pattern.count++
    pattern.lastAccess = now
    
    // Track related content accessed around the same time
    this.trackRelatedContent(keyOrHash, now)
  }

  /**
   * Track content accessed together for batch prefetching
   */
  trackRelatedContent(keyOrHash, timestamp) {
    const timeWindow = 5000 // 5 seconds
    
    // Find recently accessed content
    for (const [otherKey, otherPattern] of this.accessPatterns.entries()) {
      if (otherKey !== keyOrHash && 
          Math.abs(otherPattern.lastAccess - timestamp) <= timeWindow) {
        
        // Mark as related
        this.accessPatterns.get(keyOrHash).relatedKeys.add(otherKey)
        otherPattern.relatedKeys.add(keyOrHash)
      }
    }
  }

  /**
   * Clean up related content tracking when key is removed
   */
  cleanupRelatedContent(keyOrHash) {
    for (const [, pattern] of this.accessPatterns.entries()) {
      pattern.relatedKeys.delete(keyOrHash)
    }
  }

  /**
   * Perform initial cache warming with recently accessed content
   */
  async initialWarmup() {
    if (!this.storage || !this.options.enablePredictiveWarm) return
    
    try {
      // Get recently accessed entries from storage
      const entries = await this.storage.list({ 
        limit: this.options.warmupBatchSize,
        sortBy: 'accessedAt',
        order: 'desc'
      })
      
      let warmed = 0
      for (const entry of entries) {
        if (this.lruCache.size >= this.options.lruCacheSize) break
        
        try {
          const fullEntry = await this.storage.retrieve(entry.hash)
          if (fullEntry) {
            this.addToLRUCache(entry.key || entry.hash, fullEntry)
            warmed++
          }
        } catch (error) {
          console.debug(`Initial warmup failed for ${entry.key}:`, error.message)
        }
      }
      
      if (warmed > 0) {
        this.metrics.warmupEvents++
        console.debug(`Initial warmup: cached ${warmed} entries`)
      }
    } catch (error) {
      console.debug('Initial warmup failed:', error.message)
    }
  }

  /**
   * Start predictive warming based on access patterns
   */
  startPredictiveWarming() {
    this.warmupTimer = setInterval(async () => {
      if (!this.isWarming && Date.now() - this.lastWarmup > this.options.warmupInterval) {
        await this.performPredictiveWarmup()
      }
    }, this.options.warmupInterval)
  }

  /**
   * Perform predictive cache warming
   */
  async performPredictiveWarmup() {
    if (this.isWarming || !this.storage) return
    
    this.isWarming = true
    this.lastWarmup = Date.now()
    const warmupStart = performance.now()
    
    try {
      const candidates = this.identifyWarmupCandidates()
      let warmed = 0
      let warmupHits = 0
      
      for (const candidate of candidates) {
        // Stop if warmup is taking too long
        if (performance.now() - warmupStart > this.options.maxWarmupTime) {
          break
        }
        
        // Skip if already cached
        if (this.lruCache.has(candidate.key)) {
          continue
        }
        
        // Skip if cache is full
        if (this.lruCache.size >= this.options.lruCacheSize) {
          break
        }
        
        try {
          const hash = this.storage.getHashByKey(candidate.key) || candidate.key
          const entry = await this.storage.retrieve(hash)
          
          if (entry) {
            this.addToLRUCache(candidate.key, entry)
            warmed++
            
            // Track if this content is accessed soon after warming
            setTimeout(() => {
              if (this.lruCache.has(candidate.key)) {
                warmupHits++
                this.metrics.warmupHits++
              }
            }, 60000) // Check after 1 minute
          }
        } catch (error) {
          console.debug(`Predictive warmup failed for ${candidate.key}:`, error.message)
        }
      }
      
      if (warmed > 0) {
        this.metrics.warmupEvents++
        console.debug(`Predictive warmup: cached ${warmed} entries based on access patterns`)
      }
      
    } catch (error) {
      console.debug('Predictive warmup failed:', error.message)
    } finally {
      this.isWarming = false
    }
  }

  /**
   * Identify candidates for predictive warming
   */
  identifyWarmupCandidates() {
    const now = Date.now()
    const candidates = []
    
    for (const [key, pattern] of this.accessPatterns.entries()) {
      // Skip if already cached
      if (this.lruCache.has(key)) continue
      
      // Calculate warming score based on:
      // - Access frequency
      // - Recency of last access
      // - Predictable access interval
      const frequency = pattern.count
      const recency = now - pattern.lastAccess
      const predictability = pattern.avgInterval > 0 ? 
        Math.abs((now - pattern.lastAccess) - pattern.avgInterval) / pattern.avgInterval : 1
      
      // Higher score = better candidate
      let score = 0
      
      // Frequency score (more accesses = higher score)
      score += Math.log(frequency + 1) * 10
      
      // Recency score (more recent = higher score, but not too recent)
      if (recency > 30000 && recency < 300000) { // 30sec - 5min
        score += (300000 - recency) / 300000 * 20
      }
      
      // Predictability score (predictable access patterns = higher score)
      if (pattern.avgInterval > 0 && predictability < 0.5) {
        score += (0.5 - predictability) * 30
      }
      
      // Related content bonus
      score += pattern.relatedKeys.size * 5
      
      if (score > 10) { // Minimum threshold
        candidates.push({
          key,
          score,
          frequency,
          recency,
          predictability,
          relatedCount: pattern.relatedKeys.size
        })
      }
    }
    
    // Sort by score (highest first)
    candidates.sort((a, b) => b.score - a.score)
    
    return candidates.slice(0, this.options.warmupBatchSize)
  }

  /**
   * Stop predictive warming
   */
  stopPredictiveWarming() {
    if (this.warmupTimer) {
      clearInterval(this.warmupTimer)
      this.warmupTimer = null
    }
  }

  /**
   * Reset performance metrics
   */
  resetMetrics() {
    this.metrics = {
      hits: 0,
      misses: 0,
      lruHits: 0,
      storageHits: 0,
      warmupEvents: 0,
      warmupHits: 0,
      retrievalTimes: [],
      accessCounts: new Map(),
      startTime: Date.now()
    }
  }

  /**
   * Shutdown retrieval system cleanly
   */
  async shutdown() {
    this.stopPredictiveWarming()
    await this.clear()
  }
}

export default Retrieval