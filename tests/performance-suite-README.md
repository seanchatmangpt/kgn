# KGEN Performance Testing Suite

A comprehensive performance testing framework for KGEN using vitest-cucumber, providing benchmarks, load testing, memory optimization analysis, concurrency validation, and regression detection.

## 🚀 Features

### Core Testing Capabilities
- **Performance Benchmarks**: Throughput, latency, and scalability testing
- **Load Testing**: Ramp-up, sustained, spike, and volume testing  
- **Memory Optimization**: Usage analysis, leak detection, GC optimization
- **Concurrency Testing**: Parallel processing, thread safety, resource sharing
- **Regression Detection**: Automated baseline comparison and trend analysis

### Advanced Features
- **Real-time Performance Monitoring**: Memory, CPU, and I/O tracking
- **Statistical Analysis**: Percentile calculations, trend detection, outlier identification
- **Adaptive Testing**: Dynamic load adjustment based on system performance
- **Comprehensive Reporting**: Detailed reports with visualizations and recommendations

## 📁 File Structure

```
tests/
├── features/performance/
│   ├── kgen-performance-benchmarks.feature    # Core performance scenarios
│   ├── kgen-load-testing.feature             # Load and stress testing
│   ├── kgen-memory-optimization.feature      # Memory analysis scenarios
│   ├── kgen-concurrency-parallel.feature     # Concurrency testing
│   └── kgen-regression-detection.feature     # Regression analysis
├── step-definitions/
│   ├── performance-benchmarks.steps.js       # Benchmark implementations
│   ├── load-testing.steps.js                 # Load test implementations
│   ├── memory-optimization.steps.js          # Memory test implementations
│   ├── regression-detection.steps.js         # Regression analysis
│   └── performance-runner.js                 # Test orchestration utilities
├── performance-config.js                     # Configuration management
├── performance-integration.js                # Integration with main test suite
└── performance-suite-README.md              # This documentation
```

## 🧪 Test Categories

### 1. Performance Benchmarks (@performance @benchmarks)
- **Throughput Testing**: Artifact generation rate, template processing speed
- **Latency Analysis**: Response times, percentile distributions
- **Scalability Validation**: Performance across different graph sizes
- **Resource Utilization**: CPU, memory, and I/O efficiency

### 2. Load Testing (@load-testing @stress)
- **Ramp-up Testing**: Gradual load increase from 1-100 concurrent users
- **Sustained Load**: Constant load over extended periods (30-60 minutes)  
- **Spike Testing**: Sudden load increases and recovery validation
- **Volume Testing**: Large dataset processing capabilities

### 3. Memory Optimization (@memory @optimization)
- **Baseline Establishment**: Memory footprint measurement
- **Usage Monitoring**: Real-time memory tracking during operations
- **Leak Detection**: Automated memory leak identification
- **GC Analysis**: Garbage collection impact and optimization

### 4. Concurrency & Parallel Processing (@concurrency @parallel-processing)
- **Thread Safety**: Validation of concurrent operations
- **Resource Sharing**: Shared cache and connection pool testing
- **Work Distribution**: Load balancing and work-stealing algorithms
- **Deadlock Prevention**: Concurrent access safety

### 5. Regression Detection (@regression @monitoring)
- **Baseline Comparison**: Automated performance comparison
- **Trend Analysis**: Long-term performance pattern detection  
- **Statistical Validation**: Confidence intervals and significance testing
- **Alert Generation**: Automated regression notifications

## 🔧 Configuration

### Environment-Specific Settings
```javascript
// Development environment (faster, lighter testing)
environments.development = {
  timeout: 60000,
  maxConcurrency: 2,
  memoryLimits: { baseline: 32MB }
}

// CI environment (balanced testing)  
environments.ci = {
  timeout: 180000,
  maxConcurrency: 4,
  memoryLimits: { baseline: 32MB, generation: 128MB }
}

// Production benchmarks (full performance validation)
environments.production = {
  throughputTargets: { minimum: 100, target: 200, excellent: 500 },
  latencyTargets: { p50: 200ms, p95: 500ms, p99: 1000ms }
}
```

### Performance Targets
- **Throughput**: 25+ artifacts/second (minimum), 50+ (target)
- **Latency**: P95 < 1s, P99 < 2s for artifact generation
- **Memory**: Peak usage < 256MB for standard operations
- **Scalability**: Sub-linear scaling with graph size

## 🏃‍♂️ Running Performance Tests

### Full Performance Suite
```bash
# Run all performance tests
npm run test:cucumber -- --grep "@performance"

# Run specific categories
npm run test:cucumber -- --grep "@performance.*@benchmarks"
npm run test:cucumber -- --grep "@load-testing"  
npm run test:cucumber -- --grep "@memory.*@optimization"
npm run test:cucumber -- --grep "@concurrency"
npm run test:cucumber -- --grep "@regression"
```

### Targeted Testing
```bash
# Critical performance tests only
npm run test:cucumber -- --grep "@critical"

# Stress testing
npm run test:cucumber -- --grep "@stress"

# Quick smoke tests
npm run test:cucumber -- --grep "@throughput.*@basic"
```

### Continuous Integration
```bash
# CI-optimized performance validation
NODE_ENV=ci npm run test:cucumber -- --grep "@performance.*@critical"

# Regression detection for PRs
npm run test:cucumber -- --grep "@regression.*@automated-detection"
```

## 📊 Performance Monitoring

### Real-time Metrics
- **System Resources**: CPU, memory, disk I/O, network
- **Application Metrics**: Throughput, latency, error rates, queue depths
- **Business Metrics**: Artifacts generated, graphs processed, templates rendered

### Alerting Thresholds
- **CPU Usage**: > 80% sustained
- **Memory Usage**: > 85% of available heap
- **Error Rate**: > 5% of operations
- **P99 Latency**: > 5000ms

### Reporting Features
- **Automated Reports**: JSON and Markdown format reports
- **Trend Visualization**: Historical performance charts
- **Regression Alerts**: Email/Slack notifications for performance degradations
- **Baseline Management**: Automatic baseline updates and version tracking

## 🔍 Analysis & Debugging

### Performance Profiling
```javascript
// Enable detailed profiling
const profiler = new PerformanceProfiler()
profiler.startProfiling(['cpu', 'memory', 'io'])

// Run operation
await generateArtifacts()

// Analyze results
const analysis = profiler.analyzeResults()
console.log(analysis.bottlenecks) // Identified performance bottlenecks
```

### Memory Analysis
```javascript
// Memory leak detection
const memoryMonitor = new MemoryProfiler()
memoryMonitor.startLeakDetection()

// Continuous operation
for (let i = 0; i < 1000; i++) {
  await processGraph()
}

// Leak analysis
const leakReport = memoryMonitor.detectLeaks()
if (leakReport.hasLeaks) {
  console.log('Memory leaks detected:', leakReport.details)
}
```

### Regression Analysis
```javascript
// Compare against baselines
const regressionDetector = new RegressionDetector()
await regressionDetector.loadBaselines()
regressionDetector.recordResult('test-name', currentResults)
const regressions = regressionDetector.analyzeRegressions()

// Statistical significance
if (regressions.some(r => r.confidence > 95)) {
  console.log('Statistically significant regressions detected')
}
```

## 📈 Performance Optimization Guidelines

### Memory Optimization
1. **Object Pooling**: Reuse heavy objects like parsers and validators
2. **Streaming Processing**: Use streams for large graphs and outputs
3. **Cache Tuning**: Optimize cache sizes based on usage patterns
4. **GC Tuning**: Minimize GC pause times and frequency

### Throughput Optimization  
1. **Parallel Processing**: Utilize all available CPU cores
2. **Batch Operations**: Group small operations for efficiency
3. **I/O Optimization**: Minimize file system and network operations
4. **Algorithm Selection**: Choose optimal algorithms for different scenarios

### Latency Optimization
1. **Cache Warming**: Pre-load frequently accessed data
2. **Connection Pooling**: Reuse database and network connections  
3. **Lazy Loading**: Load resources only when needed
4. **Async Operations**: Use non-blocking I/O patterns

## 🚨 Troubleshooting

### Common Issues
1. **Memory Leaks**: Check object retention, event listeners, and closures
2. **CPU Bottlenecks**: Profile hot code paths and optimize algorithms
3. **I/O Bottlenecks**: Analyze file access patterns and network calls
4. **Concurrency Issues**: Validate thread safety and shared resource access

### Debug Commands
```bash
# Enable GC logging
NODE_OPTIONS="--expose-gc --trace-gc" npm run test:cucumber

# Memory profiling  
NODE_OPTIONS="--max-old-space-size=512" npm run test:cucumber

# CPU profiling
NODE_OPTIONS="--prof" npm run test:cucumber
```

## 🎯 Performance Goals

### Short-term (Current Release)
- ✅ Comprehensive test coverage for core operations
- ✅ Automated regression detection in CI/CD
- ✅ Memory usage optimization and leak prevention
- ✅ Concurrency validation and thread safety

### Medium-term (Next Release)  
- 📊 Real-time performance dashboard
- 🔄 Adaptive load testing based on system capabilities
- 📈 Machine learning-based performance prediction
- 🎛️ Dynamic performance tuning and optimization

### Long-term (Future Releases)
- ☁️ Distributed performance testing across multiple nodes
- 🧠 AI-powered performance anomaly detection  
- 📱 Mobile and edge device performance validation
- 🌐 Global performance monitoring and optimization

---

**Performance Testing Engineer**: KGEN Hive Mind  
**Last Updated**: 2024-12-09  
**Version**: 1.0.0