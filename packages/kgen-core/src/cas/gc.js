/**
 * Advanced Garbage Collector for Content-Addressed Storage
 * 
 * Features multiple collection strategies:
 * - LRU (Least Recently Used)
 * - Age-based expiration
 * - Size-based pressure relief
 * - Hybrid optimization
 * - Predictive cleanup based on access patterns
 */

export const GCStrategy = {
  AUTO: 'auto',
  LRU: 'lru',
  FIFO: 'fifo',
  SIZE: 'size',
  AGE: 'age',
  HYBRID: 'hybrid',
  AGGRESSIVE: 'aggressive',
  PREDICTIVE: 'predictive'
}

export const CollectionPriority = {
  CRITICAL: 1,
  HIGH: 2,
  MEDIUM: 3,
  LOW: 4,
  PRESERVE: 5
}

export class GarbageCollector {
  constructor(options = {}) {
    this.options = {
      // Collection thresholds
      maxSize: options.maxSize || '5GB',
      maxAge: options.maxAge || '90d',
      maxEntries: options.maxEntries || 10000,
      
      // Collection triggers
      sizePressureThreshold: options.sizePressureThreshold || 0.85, // 85%
      agePressureThreshold: options.agePressureThreshold || 0.90, // 90%
      entryPressureThreshold: options.entryPressureThreshold || 0.80, // 80%
      
      // Collection targets
      sizeReductionTarget: options.sizeReductionTarget || 0.25, // Remove 25%
      entryReductionTarget: options.entryReductionTarget || 0.30, // Remove 30%
      
      // Timing
      collectInterval: options.collectInterval || 300000, // 5 minutes
      maxCollectionTime: options.maxCollectionTime || 30000, // 30 seconds
      
      // Strategy preferences
      defaultStrategy: options.defaultStrategy || GCStrategy.AUTO,
      aggressiveThreshold: options.aggressiveThreshold || 0.95, // 95% full
      
      // Content type priorities
      contentTypePriorities: {
        'template': CollectionPriority.PRESERVE,
        'json': CollectionPriority.MEDIUM,
        'text': CollectionPriority.HIGH,
        'binary': CollectionPriority.LOW,
        'object': CollectionPriority.MEDIUM,
        'array': CollectionPriority.HIGH,
        ...options.contentTypePriorities
      },
      
      ...options
    }
    
    this.storage = null
    this.collectTimer = null
    this.isCollecting = false
    
    // Collection history and statistics
    this.collectionHistory = []
    this.stats = {
      totalCollections: 0,
      totalItemsCollected: 0,
      totalBytesFreed: 0,
      averageCollectionTime: 0,
      lastCollection: null,
      strategyUsage: new Map(),
      startTime: Date.now()
    }
  }

  /**
   * Initialize garbage collector with storage backend
   */
  async init(storage) {
    this.storage = storage
    
    // Start automatic collection if enabled
    if (this.options.autoCollect !== false) {
      this.startAutoCollection()
    }
    
    return {
      status: 'initialized',
      autoCollect: this.options.autoCollect !== false,
      defaultStrategy: this.options.defaultStrategy
    }
  }

  /**
   * Main garbage collection method
   */
  async collect(strategy = null) {
    if (this.isCollecting) {
      throw new Error('Collection already in progress')
    }
    
    if (!this.storage) {
      throw new Error('Storage not initialized')
    }
    
    this.isCollecting = true
    const startTime = performance.now()
    
    try {
      // Determine collection strategy
      const selectedStrategy = strategy || await this.selectOptimalStrategy()
      
      // Analyze current storage state
      const storageState = await this.analyzeStorageState()
      
      // Execute collection based on strategy
      const result = await this.executeStrategy(selectedStrategy, storageState)
      
      const duration = performance.now() - startTime
      
      // Update statistics
      this.updateCollectionStats(selectedStrategy, result, duration)
      
      // Record collection history
      const historyEntry = {
        timestamp: Date.now(),
        strategy: selectedStrategy,
        duration,
        beforeState: storageState,
        afterState: await this.analyzeStorageState(),
        result
      }
      
      this.collectionHistory.push(historyEntry)
      this.trimCollectionHistory()
      
      return {
        strategy: selectedStrategy,
        duration,
        collected: result.itemsCollected,
        bytesFreed: result.bytesFreed,
        beforeSize: storageState.totalSize,
        afterSize: historyEntry.afterState.totalSize,
        efficiency: result.itemsCollected / (result.candidatesEvaluated || result.itemsCollected || 1)
      }
      
    } finally {
      this.isCollecting = false
    }
  }

  /**
   * Analyze storage state for collection decisions
   */
  async analyzeStorageState() {
    const stats = await this.storage.getStats()
    const entries = await this.storage.getAllEntries()
    
    const maxSizeBytes = this.parseSize(this.options.maxSize)
    const maxAgeMs = this.parseAge(this.options.maxAge)
    const now = Date.now()
    
    // Calculate pressure metrics
    const sizePressure = stats.totalSize / maxSizeBytes
    const entryPressure = stats.totalEntries / this.options.maxEntries
    
    // Analyze content age distribution
    const ageDistribution = {
      expired: 0,
      old: 0,
      recent: 0,
      new: 0
    }
    
    // Analyze access patterns
    const accessDistribution = {
      neverAccessed: 0,
      rarelyAccessed: 0, // 1-2 times
      occasionallyAccessed: 0, // 3-10 times
      frequentlyAccessed: 0 // >10 times
    }
    
    let totalAccessCount = 0
    
    for (const entry of entries) {
      const age = now - (entry.metadata?.createdAt || 0)
      const accessCount = entry.metadata?.accessCount || 0
      const lastAccessed = now - (entry.metadata?.accessedAt || entry.metadata?.createdAt || 0)
      
      totalAccessCount += accessCount
      
      // Age categorization
      if (age > maxAgeMs) {
        ageDistribution.expired++
      } else if (age > maxAgeMs * 0.7) {
        ageDistribution.old++
      } else if (age > maxAgeMs * 0.3) {
        ageDistribution.recent++
      } else {
        ageDistribution.new++
      }
      
      // Access categorization
      if (accessCount === 0) {
        accessDistribution.neverAccessed++
      } else if (accessCount <= 2) {
        accessDistribution.rarelyAccessed++
      } else if (accessCount <= 10) {
        accessDistribution.occasionallyAccessed++
      } else {
        accessDistribution.frequentlyAccessed++
      }
    }
    
    const avgAccessCount = entries.length > 0 ? totalAccessCount / entries.length : 0
    
    return {
      ...stats,
      sizePressure,
      entryPressure,
      ageDistribution,
      accessDistribution,
      avgAccessCount,
      recommendedStrategy: this.recommendStrategy(sizePressure, entryPressure, ageDistribution, accessDistribution)
    }
  }

  /**
   * Select optimal collection strategy based on storage state
   */
  async selectOptimalStrategy() {
    if (this.options.defaultStrategy !== GCStrategy.AUTO) {
      return this.options.defaultStrategy
    }
    
    const state = await this.analyzeStorageState()
    
    // Critical pressure - use aggressive strategy
    if (state.sizePressure > this.options.aggressiveThreshold || 
        state.entryPressure > this.options.aggressiveThreshold) {
      return GCStrategy.AGGRESSIVE
    }
    
    // High pressure - use recommended strategy
    if (state.sizePressure > this.options.sizePressureThreshold ||
        state.entryPressure > this.options.entryPressureThreshold) {
      return state.recommendedStrategy
    }
    
    // Moderate pressure - use predictive strategy
    if (state.ageDistribution.expired > 0) {
      return GCStrategy.AGE
    }
    
    // Low pressure - use gentle LRU
    return GCStrategy.LRU
  }

  /**
   * Recommend strategy based on storage analysis
   */
  recommendStrategy(sizePressure, entryPressure, ageDistribution, accessDistribution) {
    // If many expired entries, prioritize age-based cleanup
    if (ageDistribution.expired > ageDistribution.recent + ageDistribution.new) {
      return GCStrategy.AGE
    }
    
    // If many never-accessed entries, use access-based cleanup
    if (accessDistribution.neverAccessed > accessDistribution.occasionallyAccessed + accessDistribution.frequentlyAccessed) {
      return GCStrategy.PREDICTIVE
    }
    
    // If size pressure is higher than entry pressure, use size-based
    if (sizePressure > entryPressure + 0.1) {
      return GCStrategy.SIZE
    }
    
    // If entry pressure is higher, use LRU
    if (entryPressure > sizePressure + 0.1) {
      return GCStrategy.LRU
    }
    
    // Balanced pressure - use hybrid
    return GCStrategy.HYBRID
  }

  /**
   * Execute collection strategy
   */
  async executeStrategy(strategy, storageState) {
    const entries = await this.storage.getAllEntries()
    
    switch (strategy) {
      case GCStrategy.LRU:
        return await this.executeLRUCollection(entries, storageState)
        
      case GCStrategy.FIFO:
        return await this.executeFIFOCollection(entries, storageState)
        
      case GCStrategy.SIZE:
        return await this.executeSizeBasedCollection(entries, storageState)
        
      case GCStrategy.AGE:
        return await this.executeAgeBasedCollection(entries, storageState)
        
      case GCStrategy.HYBRID:
        return await this.executeHybridCollection(entries, storageState)
        
      case GCStrategy.AGGRESSIVE:
        return await this.executeAggressiveCollection(entries, storageState)
        
      case GCStrategy.PREDICTIVE:
        return await this.executePredictiveCollection(entries, storageState)
        
      default:
        throw new Error(`Unknown collection strategy: ${strategy}`)
    }
  }

  /**
   * Execute LRU (Least Recently Used) collection
   */
  async executeLRUCollection(entries, storageState) {
    const targetReduction = this.options.entryReductionTarget
    const targetCount = Math.floor(entries.length * targetReduction)
    
    // Sort by last accessed time (oldest first)
    const candidates = entries
      .filter(entry => this.shouldConsiderForCollection(entry))
      .sort((a, b) => {
        const aAccessed = a.metadata?.accessedAt || a.metadata?.createdAt || 0
        const bAccessed = b.metadata?.accessedAt || b.metadata?.createdAt || 0
        return aAccessed - bAccessed
      })
      .slice(0, targetCount)
    
    return await this.collectEntries(candidates, 'LRU')
  }

  /**
   * Execute FIFO (First In, First Out) collection
   */
  async executeFIFOCollection(entries, storageState) {
    const targetReduction = this.options.entryReductionTarget
    const targetCount = Math.floor(entries.length * targetReduction)
    
    // Sort by creation time (oldest first)
    const candidates = entries
      .filter(entry => this.shouldConsiderForCollection(entry))
      .sort((a, b) => {
        const aCreated = a.metadata?.createdAt || 0
        const bCreated = b.metadata?.createdAt || 0
        return aCreated - bCreated
      })
      .slice(0, targetCount)
    
    return await this.collectEntries(candidates, 'FIFO')
  }

  /**
   * Execute size-based collection (largest files first)
   */
  async executeSizeBasedCollection(entries, storageState) {
    const targetSizeReduction = storageState.totalSize * this.options.sizeReductionTarget
    
    // Sort by size (largest first)
    const candidates = entries
      .filter(entry => this.shouldConsiderForCollection(entry))
      .sort((a, b) => (b.metadata?.size || 0) - (a.metadata?.size || 0))
    
    // Select entries until target size reduction is met
    const selected = []
    let sizeFreed = 0
    
    for (const entry of candidates) {
      selected.push(entry)
      sizeFreed += entry.metadata?.size || 0
      
      if (sizeFreed >= targetSizeReduction) break
    }
    
    return await this.collectEntries(selected, 'SIZE')
  }

  /**
   * Execute age-based collection (expired entries first)
   */
  async executeAgeBasedCollection(entries, storageState) {
    const maxAgeMs = this.parseAge(this.options.maxAge)
    const now = Date.now()
    
    const candidates = entries.filter(entry => {
      const age = now - (entry.metadata?.createdAt || 0)
      return age > maxAgeMs || this.isExpired(entry, now)
    })
    
    return await this.collectEntries(candidates, 'AGE')
  }

  /**
   * Execute hybrid collection (balanced approach)
   */
  async executeHybridCollection(entries, storageState) {
    const now = Date.now()
    const maxAgeMs = this.parseAge(this.options.maxAge)
    
    // Calculate hybrid scores for each entry
    const scoredEntries = entries
      .filter(entry => this.shouldConsiderForCollection(entry))
      .map(entry => {
        const age = now - (entry.metadata?.createdAt || 0)
        const lastAccessed = now - (entry.metadata?.accessedAt || entry.metadata?.createdAt || 0)
        const size = entry.metadata?.size || 0
        const accessCount = entry.metadata?.accessCount || 0
        
        // Higher score = higher priority for collection
        let score = 0
        
        // Age factor (older = higher score)
        score += (age / maxAgeMs) * 40
        
        // Access recency factor (less recently accessed = higher score)
        score += (lastAccessed / maxAgeMs) * 30
        
        // Size factor (larger files get slight preference for removal)
        score += Math.log(size + 1) * 0.01
        
        // Access frequency factor (less accessed = higher score)
        score += Math.max(0, 20 - accessCount * 2)
        
        // Content type priority
        const contentType = entry.metadata?.contentType || 'unknown'
        const priority = this.options.contentTypePriorities[contentType] || CollectionPriority.MEDIUM
        score += priority * 5
        
        return { ...entry, hybridScore: score }
      })
      .sort((a, b) => b.hybridScore - a.hybridScore)
    
    const targetCount = Math.floor(entries.length * this.options.entryReductionTarget)
    const candidates = scoredEntries.slice(0, targetCount)
    
    return await this.collectEntries(candidates, 'HYBRID')
  }

  /**
   * Execute aggressive collection (remove many entries quickly)
   */
  async executeAggressiveCollection(entries, storageState) {
    const aggressiveTarget = 0.5 // Remove 50%
    const targetCount = Math.floor(entries.length * aggressiveTarget)
    
    // Use hybrid scoring but with more aggressive thresholds
    const candidates = entries
      .filter(entry => {
        const accessCount = entry.metadata?.accessCount || 0
        const contentType = entry.metadata?.contentType || 'unknown'
        const priority = this.options.contentTypePriorities[contentType] || CollectionPriority.MEDIUM
        
        // Preserve only high-value content in aggressive mode
        return priority !== CollectionPriority.PRESERVE && accessCount < 10
      })
      .sort((a, b) => {
        const aAccessed = a.metadata?.accessedAt || a.metadata?.createdAt || 0
        const bAccessed = b.metadata?.accessedAt || b.metadata?.createdAt || 0
        return aAccessed - bAccessed
      })
      .slice(0, targetCount)
    
    return await this.collectEntries(candidates, 'AGGRESSIVE')
  }

  /**
   * Execute predictive collection based on access patterns
   */
  async executePredictiveCollection(entries, storageState) {
    const now = Date.now()
    const thirtyDaysAgo = now - (30 * 24 * 60 * 60 * 1000)
    
    // Identify entries that are unlikely to be accessed again
    const candidates = entries.filter(entry => {
      const lastAccessed = entry.metadata?.accessedAt || entry.metadata?.createdAt || 0
      const accessCount = entry.metadata?.accessCount || 0
      const age = now - (entry.metadata?.createdAt || 0)
      
      // Never accessed and older than 1 week
      if (accessCount === 0 && age > 7 * 24 * 60 * 60 * 1000) {
        return true
      }
      
      // Accessed only once and not accessed in last 30 days
      if (accessCount === 1 && lastAccessed < thirtyDaysAgo) {
        return true
      }
      
      // Very old entries with low access count
      if (age > 60 * 24 * 60 * 60 * 1000 && accessCount < 3) { // 60 days
        return true
      }
      
      return false
    })
    
    return await this.collectEntries(candidates, 'PREDICTIVE')
  }

  /**
   * Actually collect (remove) the selected entries
   */
  async collectEntries(candidates, strategy) {
    let itemsCollected = 0
    let bytesFreed = 0
    const failures = []
    
    for (const entry of candidates) {
      try {
        await this.storage.remove(entry.hash)
        
        itemsCollected++
        bytesFreed += entry.metadata?.size || 0
        
      } catch (error) {
        failures.push({
          hash: entry.hash,
          error: error.message
        })
      }
    }
    
    return {
      strategy,
      candidatesEvaluated: candidates.length,
      itemsCollected,
      bytesFreed,
      failures,
      successRate: candidates.length > 0 ? (itemsCollected / candidates.length) : 0
    }
  }

  /**
   * Check if entry should be considered for collection
   */
  shouldConsiderForCollection(entry) {
    const contentType = entry.metadata?.contentType || 'unknown'
    const priority = this.options.contentTypePriorities[contentType]
    
    // Never collect preserved content
    if (priority === CollectionPriority.PRESERVE) {
      return false
    }
    
    return true
  }

  /**
   * Check if entry is expired
   */
  isExpired(entry, now = Date.now()) {
    const maxAgeMs = this.parseAge(this.options.maxAge)
    const age = now - (entry.metadata?.createdAt || 0)
    
    return age > maxAgeMs
  }

  /**
   * Get garbage collection statistics
   */
  async getStats() {
    const uptime = Date.now() - this.stats.startTime
    
    return {
      // Collection stats
      totalCollections: this.stats.totalCollections,
      totalItemsCollected: this.stats.totalItemsCollected,
      totalBytesFreed: this.stats.totalBytesFreed,
      averageCollectionTime: this.stats.averageCollectionTime,
      
      // Timing
      uptime,
      lastCollection: this.stats.lastCollection,
      
      // Strategy usage
      strategyUsage: Object.fromEntries(this.stats.strategyUsage),
      
      // Collection efficiency
      averageItemsPerCollection: this.stats.totalCollections > 0 ? 
        this.stats.totalItemsCollected / this.stats.totalCollections : 0,
      averageBytesPerCollection: this.stats.totalCollections > 0 ? 
        this.stats.totalBytesFreed / this.stats.totalCollections : 0,
      
      // Recent history
      recentCollections: this.collectionHistory.slice(-10)
    }
  }

  /**
   * Start automatic garbage collection
   */
  startAutoCollection() {
    if (this.collectTimer) return
    
    this.collectTimer = setInterval(async () => {
      try {
        await this.collect()
      } catch (error) {
        console.warn('Auto garbage collection failed:', error.message)
      }
    }, this.options.collectInterval)
  }

  /**
   * Stop automatic garbage collection
   */
  stopAutoCollection() {
    if (this.collectTimer) {
      clearInterval(this.collectTimer)
      this.collectTimer = null
    }
  }

  // Utility methods

  /**
   * Update collection statistics
   */
  updateCollectionStats(strategy, result, duration) {
    this.stats.totalCollections++
    this.stats.totalItemsCollected += result.itemsCollected
    this.stats.totalBytesFreed += result.bytesFreed
    this.stats.lastCollection = Date.now()
    
    // Update average collection time
    this.stats.averageCollectionTime = (
      (this.stats.averageCollectionTime * (this.stats.totalCollections - 1) + duration) /
      this.stats.totalCollections
    )
    
    // Update strategy usage
    const currentUsage = this.stats.strategyUsage.get(strategy) || 0
    this.stats.strategyUsage.set(strategy, currentUsage + 1)
  }

  /**
   * Trim collection history to prevent memory growth
   */
  trimCollectionHistory() {
    const maxHistory = 50
    if (this.collectionHistory.length > maxHistory) {
      this.collectionHistory = this.collectionHistory.slice(-maxHistory)
    }
  }

  /**
   * Parse size string to bytes
   */
  parseSize(sizeStr) {
    if (typeof sizeStr === 'number') return sizeStr
    
    const match = sizeStr.match(/^(\d+(?:\.\d+)?)\s*([KMGT]?B?)$/i)
    if (!match) throw new Error(`Invalid size format: ${sizeStr}`)
    
    const [, num, unit = 'B'] = match
    const value = parseFloat(num)
    
    const multipliers = {
      B: 1,
      KB: 1024,
      MB: 1024 ** 2,
      GB: 1024 ** 3,
      TB: 1024 ** 4
    }
    
    return Math.floor(value * (multipliers[unit.toUpperCase()] || 1))
  }

  /**
   * Parse age string to milliseconds
   */
  parseAge(ageStr) {
    if (typeof ageStr === 'number') return ageStr
    
    const match = ageStr.match(/^(\d+(?:\.\d+)?)\s*([smhd])$/i)
    if (!match) throw new Error(`Invalid age format: ${ageStr}`)
    
    const [, num, unit = 's'] = match
    const value = parseFloat(num)
    
    const multipliers = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000
    }
    
    return Math.floor(value * (multipliers[unit.toLowerCase()] || 1000))
  }

  /**
   * Shutdown garbage collector
   */
  async shutdown() {
    this.stopAutoCollection()
    
    // If currently collecting, wait for completion
    while (this.isCollecting) {
      await new Promise(resolve => setTimeout(resolve, 100))
    }
  }
}

export default GarbageCollector