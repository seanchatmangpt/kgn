/**
 * KGEN Performance Testing Configuration
 * Centralized configuration for all performance testing scenarios
 */

export const PerformanceConfig = {
  // Global test settings
  global: {
    timeout: 300000, // 5 minutes default timeout
    retries: 1,
    parallelization: true,
    maxConcurrency: require('os').cpus().length,
    reportingInterval: 5000, // 5 seconds
    memoryMonitoringInterval: 1000, // 1 second
  },

  // Memory thresholds and limits
  memory: {
    // Memory usage limits (in MB)
    limits: {
      baseline: 64,           // Base system memory usage
      artifactGeneration: 256, // Maximum during artifact generation
      largeGraph: 512,        // Large graph processing
      stressTest: 1024        // Under stress conditions
    },
    
    // Garbage collection thresholds
    gc: {
      maxPauseTime: 100,      // Maximum GC pause time (ms)
      maxFrequency: 10,       // Maximum GC events per minute
      maxOverhead: 5          // Maximum GC overhead (% of total time)
    },
    
    // Leak detection settings
    leakDetection: {
      samplingInterval: 5000,  // Memory sampling interval (ms)
      confidenceThreshold: 70, // Minimum confidence for leak detection
      growthThreshold: 100 * 1024, // 100KB growth threshold
    }
  },

  // Performance benchmarks and targets
  benchmarks: {
    // Throughput targets (operations per second)
    throughput: {
      artifactGeneration: {
        minimum: 25,     // Minimum acceptable throughput
        target: 50,      // Target throughput
        excellent: 100   // Excellent performance threshold
      },
      
      templateProcessing: {
        minimum: 100,
        target: 200,
        excellent: 500
      },
      
      graphProcessing: {
        minimum: 10,
        target: 25,
        excellent: 50
      }
    },

    // Latency targets (milliseconds)
    latency: {
      artifactGeneration: {
        p50: 500,      // 50th percentile
        p95: 1000,     // 95th percentile
        p99: 2000,     // 99th percentile
        max: 5000      // Maximum acceptable latency
      },
      
      templateRendering: {
        p50: 100,
        p95: 250,
        p99: 500,
        max: 1000
      },
      
      graphValidation: {
        p50: 50,
        p95: 150,
        p99: 300,
        max: 500
      }
    },

    // Scalability targets
    scalability: {
      // Performance should scale sub-linearly with these ratios
      nodeScaling: 1.5,        // Memory/time scaling factor per 10x nodes
      templateScaling: 1.2,     // Performance scaling factor per template
      concurrencyScaling: 0.8   // Efficiency factor with increased concurrency
    }
  },

  // Load testing configurations
  loadTesting: {
    // Ramp-up testing
    rampUp: {
      startUsers: 1,
      maxUsers: 100,
      rampDuration: 600000,    // 10 minutes
      stepSize: 5,
      stepDuration: 30000      // 30 seconds per step
    },

    // Sustained load testing
    sustained: {
      userCounts: [10, 25, 50, 100],
      duration: 1800000,       // 30 minutes
      thinkTime: { min: 1000, max: 5000 },
      operationMix: {
        simple: 0.6,           // 60% simple operations
        medium: 0.3,           // 30% medium complexity
        complex: 0.1           // 10% complex operations
      }
    },

    // Spike testing
    spike: {
      normalLoad: 10,
      spikeLoad: 100,
      spikeDuration: 300000,   // 5 minutes
      recoveryTime: 600000     // 10 minutes recovery
    },

    // Volume testing
    volume: {
      graphSizes: [1000, 10000, 100000],
      templateComplexity: ['simple', 'medium', 'complex'],
      batchSizes: [10, 50, 100, 500]
    }
  },

  // Concurrency and parallel processing settings
  concurrency: {
    // Thread pool configurations
    threadPools: {
      artifactGeneration: {
        coreSize: 4,
        maxSize: 16,
        queueSize: 1000,
        keepAliveTime: 60000
      },
      
      templateProcessing: {
        coreSize: 2,
        maxSize: 8,
        queueSize: 500,
        keepAliveTime: 30000
      }
    },

    // Parallel processing limits
    parallelism: {
      maxConcurrentArtifacts: 20,
      maxConcurrentGraphs: 10,
      maxConcurrentTemplates: 50,
      
      // Work stealing configuration
      workStealing: {
        enabled: true,
        stealThreshold: 2,
        maxSteals: 3
      }
    }
  },

  // Cache configuration for performance testing
  caching: {
    templates: {
      maxSize: 1000,
      ttl: 3600000,           // 1 hour
      hitRateTarget: 85       // 85% hit rate target
    },
    
    graphs: {
      maxSize: 100,
      ttl: 1800000,           // 30 minutes
      hitRateTarget: 90       // 90% hit rate target
    },
    
    artifacts: {
      maxSize: 500,
      ttl: 7200000,           // 2 hours
      hitRateTarget: 80       // 80% hit rate target
    }
  },

  // Regression detection settings
  regression: {
    // Detection thresholds (as percentage change)
    thresholds: {
      throughput: {
        significant: 0.10,     // 10% decrease is significant
        critical: 0.25,        // 25% decrease is critical
        improvement: -0.05     // 5% increase is improvement
      },
      
      latency: {
        significant: 0.15,     // 15% increase is significant
        critical: 0.30,        // 30% increase is critical
        improvement: -0.10     // 10% decrease is improvement
      },
      
      memory: {
        significant: 0.20,     // 20% increase is significant
        critical: 0.50,        // 50% increase is critical
        improvement: -0.15     // 15% decrease is improvement
      }
    },

    // Statistical analysis settings
    statistical: {
      confidenceLevel: 0.95,   // 95% confidence level
      sampleSizeMin: 30,       // Minimum sample size for significance
      outlierThreshold: 2.0,   // Standard deviations for outlier detection
      trendWindow: 10          // Number of data points for trend analysis
    },

    // Baseline management
    baselines: {
      maxAge: 2592000000,      // 30 days in milliseconds
      autoUpdate: true,
      environments: ['dev', 'staging', 'prod'],
      retentionCount: 10       // Keep last 10 baselines
    }
  },

  // Test data generation settings
  testData: {
    graphs: {
      sizes: {
        small: { min: 10, max: 100 },
        medium: { min: 500, max: 2000 },
        large: { min: 5000, max: 20000 },
        xlarge: { min: 50000, max: 100000 }
      },
      
      complexity: {
        simple: { relationshipRatio: 1.5 },
        medium: { relationshipRatio: 3.0 },
        complex: { relationshipRatio: 5.0 }
      }
    },
    
    templates: {
      types: ['code', 'documentation', 'configuration', 'schema'],
      complexities: ['simple', 'medium', 'complex'],
      outputSizes: {
        small: 1024,         // 1KB
        medium: 10240,       // 10KB
        large: 102400,       // 100KB
        xlarge: 1048576      // 1MB
      }
    }
  },

  // Monitoring and observability
  monitoring: {
    metrics: {
      // System metrics to track
      system: ['cpu', 'memory', 'disk', 'network'],
      
      // Application metrics
      application: [
        'throughput',
        'latency',
        'error_rate',
        'queue_depth',
        'cache_hit_rate'
      ],
      
      // Custom business metrics
      business: [
        'artifacts_generated',
        'graphs_processed',
        'templates_rendered'
      ]
    },

    // Alerting thresholds
    alerts: {
      cpu: 80,              // CPU usage percentage
      memory: 85,           // Memory usage percentage
      errorRate: 5,         // Error rate percentage
      latencyP99: 5000      // 99th percentile latency (ms)
    },

    // Sampling rates
    sampling: {
      traces: 0.1,          // 10% trace sampling
      metrics: 1.0,         // 100% metrics collection
      logs: 0.5             // 50% log sampling
    }
  },

  // Environment-specific overrides
  environments: {
    development: {
      global: {
        timeout: 60000,      // Shorter timeouts in dev
        maxConcurrency: 2    // Limited concurrency
      },
      benchmarks: {
        throughput: {
          artifactGeneration: { minimum: 5, target: 10, excellent: 20 }
        }
      }
    },
    
    ci: {
      global: {
        timeout: 180000,     // 3 minutes for CI
        maxConcurrency: 4
      },
      memory: {
        limits: {
          baseline: 32,      // Lower limits for CI
          artifactGeneration: 128
        }
      }
    },
    
    production: {
      benchmarks: {
        throughput: {
          artifactGeneration: { minimum: 100, target: 200, excellent: 500 }
        },
        latency: {
          artifactGeneration: { p50: 200, p95: 500, p99: 1000, max: 2000 }
        }
      }
    }
  }
}

// Environment detection and configuration loading
export function loadPerformanceConfig(environment = null) {
  const env = environment || process.env.NODE_ENV || 'development'
  const baseConfig = JSON.parse(JSON.stringify(PerformanceConfig))
  
  // Apply environment-specific overrides
  if (PerformanceConfig.environments[env]) {
    const envOverrides = PerformanceConfig.environments[env]
    return deepMerge(baseConfig, envOverrides)
  }
  
  return baseConfig
}

// Deep merge utility function
function deepMerge(target, source) {
  const result = { ...target }
  
  for (const key in source) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      result[key] = deepMerge(target[key] || {}, source[key])
    } else {
      result[key] = source[key]
    }
  }
  
  return result
}

// Export singleton configuration instance
export const performanceConfig = loadPerformanceConfig()

// Performance test suite factory
export function createPerformanceTestSuite(suiteName, config = {}) {
  const suiteConfig = deepMerge(performanceConfig, config)
  
  return {
    name: suiteName,
    config: suiteConfig,
    
    // Test category helpers
    isBenchmark: (testName) => testName.includes('benchmark'),
    isLoadTest: (testName) => testName.includes('load'),
    isStressTest: (testName) => testName.includes('stress'),
    isRegressionTest: (testName) => testName.includes('regression'),
    
    // Configuration getters
    getTimeoutFor: (testType) => {
      const timeouts = {
        benchmark: suiteConfig.global.timeout,
        load: suiteConfig.global.timeout * 2,
        stress: suiteConfig.global.timeout * 3,
        regression: suiteConfig.global.timeout
      }
      return timeouts[testType] || suiteConfig.global.timeout
    },
    
    getMemoryLimitFor: (operation) => {
      return suiteConfig.memory.limits[operation] || suiteConfig.memory.limits.baseline
    },
    
    getThroughputTargetFor: (operation) => {
      return suiteConfig.benchmarks.throughput[operation] || { minimum: 1, target: 5, excellent: 10 }
    },
    
    getLatencyTargetFor: (operation) => {
      return suiteConfig.benchmarks.latency[operation] || { p50: 1000, p95: 2000, p99: 5000, max: 10000 }
    }
  }
}