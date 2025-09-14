/**
 * Determinism Validator for KGEN Migration
 *
 * Validates that template rendering and other operations produce
 * byte-identical outputs across multiple executions
 *
 * Features:
 * - Byte-level comparison validation
 * - Statistical analysis of output variations
 * - Performance impact measurement
 * - Cross-platform determinism verification
 * - Comprehensive reporting of non-deterministic sources
 */

export class DeterminismValidator {
  constructor(options = {}) {
    this.config = {
      defaultIterations: options.defaultIterations || 10,
      maxIterations: options.maxIterations || 100,
      byteLevelComparison: options.byteLevelComparison !== false,
      trackVariationSources: options.trackVariationSources !== false,
      enableStatisticalAnalysis: options.enableStatisticalAnalysis !== false,
      toleranceLevel: options.toleranceLevel || 'strict' // 'strict', 'moderate', 'lenient'
    };

    this.results = new Map();
    this.checksumHistory = [];
    this.variationSources = [];
    this.performanceMetrics = {
      validationTimes: [],
      averageValidationTime: 0,
      checksumTimes: []
    };
  }

  // === PRIMARY VALIDATION METHODS ===

  async validateDeterministicOutput(testFunction, iterations = null) {
    iterations = iterations || this.config.defaultIterations;

    if (iterations > this.config.maxIterations) {
      throw new Error(`Iteration count ${iterations} exceeds maximum ${this.config.maxIterations}`);
    }

    console.log(`🎯 Validating deterministic output over ${iterations} iterations...`);

    const validationStartTime = Date.now();
    const outputs = [];
    const checksums = [];
    const executionTimes = [];

    // Execute the function multiple times and collect outputs
    for (let i = 0; i < iterations; i++) {
      try {
        const executionStart = Date.now();
        const output = await testFunction();
        const executionTime = Date.now() - executionStart;

        // Calculate multiple checksums for comprehensive validation
        const checksum = this._calculateComprehensiveChecksum(output);

        outputs.push(output);
        checksums.push(checksum);
        executionTimes.push(executionTime);

        // Store for historical analysis
        this.checksumHistory.push({
          iteration: i,
          checksum: checksum.primary,
          timestamp: Date.now(),
          executionTime
        });

      } catch (error) {
        console.error(`❌ Error in iteration ${i}:`, error);
        throw new Error(`Determinism validation failed at iteration ${i}: ${error.message}`);
      }
    }

    const validationTime = Date.now() - validationStartTime;
    this.performanceMetrics.validationTimes.push(validationTime);

    // Analyze results for determinism
    const analysis = this._analyzeDeterminism(outputs, checksums, executionTimes);

    // Store results for reporting
    const testId = this._generateTestId(testFunction);
    this.results.set(testId, analysis);

    console.log(`✅ Determinism validation completed in ${validationTime}ms`);

    return analysis;
  }

  async validateCrossPlatformDeterminism(testFunction, platforms = ['linux', 'darwin', 'win32']) {
    console.log(`🌐 Validating cross-platform determinism across ${platforms.length} platforms...`);

    const platformResults = new Map();

    for (const platform of platforms) {
      console.log(`🔍 Testing platform: ${platform}`);

      // Mock platform-specific behavior
      const originalPlatform = process.platform;
      Object.defineProperty(process, 'platform', { value: platform });

      try {
        const result = await this.validateDeterministicOutput(testFunction, 5);
        platformResults.set(platform, result);
      } finally {
        // Restore original platform
        Object.defineProperty(process, 'platform', { value: originalPlatform });
      }
    }

    // Analyze cross-platform consistency
    const crossPlatformAnalysis = this._analyzeCrossPlatformConsistency(platformResults);

    console.log(`✅ Cross-platform determinism analysis completed`);

    return crossPlatformAnalysis;
  }

  async validatePerformanceDeterminism(testFunction, performanceThresholds = {}) {
    const thresholds = {
      maxExecutionTime: performanceThresholds.maxExecutionTime || 1000, // 1 second
      maxVariancePercent: performanceThresholds.maxVariancePercent || 10, // 10%
      ...performanceThresholds
    };

    console.log(`⚡ Validating performance determinism with thresholds:`, thresholds);

    const iterations = 20; // More iterations for performance analysis
    const result = await this.validateDeterministicOutput(testFunction, iterations);

    // Analyze performance consistency
    const performanceAnalysis = this._analyzePerformanceConsistency(result, thresholds);

    console.log(`✅ Performance determinism analysis completed`);

    return {
      ...result,
      performance: performanceAnalysis
    };
  }

  // === ANALYSIS METHODS ===

  _analyzeDeterminism(outputs, checksums, executionTimes) {
    const uniqueOutputs = new Set(outputs).size;
    const uniqueChecksums = new Set(checksums.map(c => c.primary)).size;
    const uniqueSecondaryChecksums = new Set(checksums.map(c => c.secondary)).size;

    const isDeterministic = uniqueOutputs === 1 && uniqueChecksums === 1;
    const isStrictlyDeterministic = isDeterministic && uniqueSecondaryChecksums === 1;

    // Detailed variation analysis
    const variations = this._findDetailedVariations(outputs);
    const checksumVariations = this._findChecksumVariations(checksums);

    // Statistical analysis
    const statistics = this._calculateStatistics(outputs, executionTimes);

    // Performance analysis
    const performanceAnalysis = this._analyzeExecutionTimes(executionTimes);

    return {
      // Core determinism results
      isDeterministic,
      isStrictlyDeterministic,
      confidence: this._calculateConfidence(uniqueOutputs, outputs.length),

      // Metrics
      totalRuns: outputs.length,
      uniqueOutputs,
      uniqueChecksums,
      uniqueSecondaryChecksums,

      // Reference data
      firstOutput: outputs[0],
      firstChecksum: checksums[0],
      referenceLength: outputs[0]?.length || 0,

      // Variation analysis
      variations,
      checksumVariations,
      variationSources: this.variationSources,

      // Statistical analysis
      statistics,
      performance: performanceAnalysis,

      // Recommendations
      recommendations: this._generateRecommendations(uniqueOutputs, variations)
    };
  }

  _analyzeCrossPlatformConsistency(platformResults) {
    const platforms = Array.from(platformResults.keys());
    const consistencyResults = new Map();

    // Compare each platform pair
    for (let i = 0; i < platforms.length; i++) {
      for (let j = i + 1; j < platforms.length; j++) {
        const platform1 = platforms[i];
        const platform2 = platforms[j];

        const result1 = platformResults.get(platform1);
        const result2 = platformResults.get(platform2);

        const consistency = this._comparePlatformResults(result1, result2);
        consistencyResults.set(`${platform1}-${platform2}`, consistency);
      }
    }

    const overallConsistency = this._calculateOverallConsistency(consistencyResults);

    return {
      platforms,
      platformResults: Object.fromEntries(platformResults),
      pairwiseConsistency: Object.fromEntries(consistencyResults),
      overallConsistency,
      isConsistentAcrossPlatforms: overallConsistency.score > 0.95,
      recommendations: this._generateCrossPlatformRecommendations(consistencyResults)
    };
  }

  _analyzePerformanceConsistency(result, thresholds) {
    const executionTimes = this.performanceMetrics.validationTimes;

    const avgTime = executionTimes.reduce((sum, time) => sum + time, 0) / executionTimes.length;
    const variance = this._calculateVariance(executionTimes, avgTime);
    const variancePercent = (variance / avgTime) * 100;

    const meetsTimeThreshold = avgTime <= thresholds.maxExecutionTime;
    const meetsVarianceThreshold = variancePercent <= thresholds.maxVariancePercent;

    return {
      averageExecutionTime: avgTime,
      variance,
      variancePercent,
      meetsTimeThreshold,
      meetsVarianceThreshold,
      isPerformanceDeterministic: meetsTimeThreshold && meetsVarianceThreshold,
      thresholds,
      recommendations: this._generatePerformanceRecommendations(avgTime, variancePercent, thresholds)
    };
  }

  // === CHECKSUM AND COMPARISON METHODS ===

  _calculateComprehensiveChecksum(content) {
    const str = typeof content === 'string' ? content : JSON.stringify(content);

    return {
      primary: this._calculateChecksum(str),
      secondary: this._calculateAlternativeChecksum(str),
      byteLength: Buffer.byteLength(str, 'utf8'),
      characterCount: str.length,
      lineCount: str.split('\n').length,
      wordCount: str.split(/\s+/).length
    };
  }

  _calculateChecksum(content) {
    // Simple but effective checksum for determinism validation
    let hash = 0;
    const str = typeof content === 'string' ? content : JSON.stringify(content);

    if (str.length === 0) return hash.toString(16);

    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return hash.toString(16);
  }

  _calculateAlternativeChecksum(content) {
    // Alternative checksum algorithm for additional validation
    let hash = 5381;
    const str = typeof content === 'string' ? content : JSON.stringify(content);

    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) + hash) + str.charCodeAt(i);
    }

    return hash.toString(16);
  }

  _findDetailedVariations(outputs) {
    if (outputs.length < 2) return [];

    const first = outputs[0];
    const variations = [];

    for (let i = 1; i < outputs.length; i++) {
      const current = outputs[i];

      if (current !== first) {
        const difference = this._findDifference(first, current);
        variations.push({
          index: i,
          difference,
          severity: this._categorizeSeverity(difference)
        });
      }
    }

    return variations;
  }

  _findDifference(str1, str2) {
    if (typeof str1 !== 'string') str1 = JSON.stringify(str1);
    if (typeof str2 !== 'string') str2 = JSON.stringify(str2);

    // Find first difference
    const len = Math.min(str1.length, str2.length);
    for (let i = 0; i < len; i++) {
      if (str1[i] !== str2[i]) {
        return {
          position: i,
          expected: str1[i],
          actual: str2[i],
          context: {
            before: str1.slice(Math.max(0, i - 10), i),
            after: str1.slice(i + 1, i + 11)
          },
          lengthDifference: str2.length - str1.length
        };
      }
    }

    // If no character differences, check length
    if (str1.length !== str2.length) {
      return {
        position: len,
        type: 'length_difference',
        expected: str1.length,
        actual: str2.length,
        lengthDifference: str2.length - str1.length
      };
    }

    return null;
  }

  _findChecksumVariations(checksums) {
    const primaryChecksums = checksums.map(c => c.primary);
    const secondaryChecksums = checksums.map(c => c.secondary);

    return {
      primaryVariations: [...new Set(primaryChecksums)],
      secondaryVariations: [...new Set(secondaryChecksums)],
      byteLengthVariations: [...new Set(checksums.map(c => c.byteLength))],
      characterCountVariations: [...new Set(checksums.map(c => c.characterCount))]
    };
  }

  // === STATISTICAL ANALYSIS ===

  _calculateStatistics(outputs, executionTimes) {
    const outputLengths = outputs.map(output =>
      typeof output === 'string' ? output.length : JSON.stringify(output).length
    );

    return {
      outputLength: {
        min: Math.min(...outputLengths),
        max: Math.max(...outputLengths),
        average: outputLengths.reduce((sum, len) => sum + len, 0) / outputLengths.length,
        variance: this._calculateVariance(outputLengths),
        standardDeviation: this._calculateStandardDeviation(outputLengths)
      },
      executionTime: {
        min: Math.min(...executionTimes),
        max: Math.max(...executionTimes),
        average: executionTimes.reduce((sum, time) => sum + time, 0) / executionTimes.length,
        variance: this._calculateVariance(executionTimes),
        standardDeviation: this._calculateStandardDeviation(executionTimes)
      }
    };
  }

  _calculateVariance(values, mean = null) {
    if (values.length === 0) return 0;

    mean = mean || values.reduce((sum, val) => sum + val, 0) / values.length;
    const squaredDiffs = values.map(val => Math.pow(val - mean, 2));
    return squaredDiffs.reduce((sum, diff) => sum + diff, 0) / values.length;
  }

  _calculateStandardDeviation(values, mean = null) {
    return Math.sqrt(this._calculateVariance(values, mean));
  }

  _calculateConfidence(uniqueOutputs, totalRuns) {
    if (uniqueOutputs === 1) {
      // Higher confidence with more runs
      return Math.min(0.95 + (totalRuns / 100) * 0.05, 0.99);
    }
    // Lower confidence with more variations
    return Math.max(0.1, 1 - (uniqueOutputs / totalRuns));
  }

  // === UTILITY AND HELPER METHODS ===

  _analyzeExecutionTimes(executionTimes) {
    const avg = executionTimes.reduce((sum, time) => sum + time, 0) / executionTimes.length;
    const variance = this._calculateVariance(executionTimes, avg);

    return {
      average: avg,
      min: Math.min(...executionTimes),
      max: Math.max(...executionTimes),
      variance,
      standardDeviation: Math.sqrt(variance),
      coefficientOfVariation: variance / avg
    };
  }

  _categorizeSeverity(difference) {
    if (!difference) return 'none';

    if (difference.lengthDifference && Math.abs(difference.lengthDifference) > 100) {
      return 'high';
    }

    if (difference.position < 10) {
      return 'high'; // Early differences are more significant
    }

    return 'medium';
  }

  _comparePlatformResults(result1, result2) {
    return {
      bothDeterministic: result1.isDeterministic && result2.isDeterministic,
      identicalOutputs: result1.firstChecksum.primary === result2.firstChecksum.primary,
      lengthConsistent: result1.referenceLength === result2.referenceLength,
      score: this._calculateConsistencyScore(result1, result2)
    };
  }

  _calculateConsistencyScore(result1, result2) {
    let score = 0;

    if (result1.isDeterministic && result2.isDeterministic) score += 0.4;
    if (result1.firstChecksum.primary === result2.firstChecksum.primary) score += 0.4;
    if (result1.referenceLength === result2.referenceLength) score += 0.1;
    if (Math.abs(result1.performance.average - result2.performance.average) < 10) score += 0.1;

    return score;
  }

  _calculateOverallConsistency(consistencyResults) {
    const scores = Array.from(consistencyResults.values()).map(c => c.score);
    const averageScore = scores.reduce((sum, score) => sum + score, 0) / scores.length;

    return {
      score: averageScore,
      passCount: scores.filter(s => s > 0.8).length,
      totalComparisons: scores.length
    };
  }

  // === RECOMMENDATION GENERATION ===

  _generateRecommendations(uniqueOutputs, variations) {
    const recommendations = [];

    if (uniqueOutputs > 1) {
      recommendations.push('Output is not deterministic - investigate sources of variation');

      if (variations.length > 0) {
        const highSeverityVariations = variations.filter(v => v.severity === 'high');
        if (highSeverityVariations.length > 0) {
          recommendations.push('High-severity variations detected - check for time-based or random operations');
        }

        const earlyVariations = variations.filter(v => v.difference && v.difference.position < 50);
        if (earlyVariations.length > 0) {
          recommendations.push('Early content variations - check template headers and initialization');
        }
      }

      recommendations.push('Ensure all time, random, and UUID operations are mocked');
      recommendations.push('Verify file system operations use mocked file system');
      recommendations.push('Check for environment-dependent operations');
    }

    if (uniqueOutputs === 1) {
      recommendations.push('Excellent! Output is fully deterministic');
    }

    return recommendations;
  }

  _generateCrossPlatformRecommendations(consistencyResults) {
    const recommendations = [];
    const inconsistentPairs = Array.from(consistencyResults.entries())
      .filter(([_, result]) => result.score < 0.8);

    if (inconsistentPairs.length > 0) {
      recommendations.push('Cross-platform inconsistencies detected');
      recommendations.push('Mock path separators and OS-specific operations');
      recommendations.push('Normalize line endings in templates');
      recommendations.push('Use platform-agnostic path operations');
    } else {
      recommendations.push('Excellent cross-platform consistency!');
    }

    return recommendations;
  }

  _generatePerformanceRecommendations(avgTime, variancePercent, thresholds) {
    const recommendations = [];

    if (avgTime > thresholds.maxExecutionTime) {
      recommendations.push(`Average execution time ${avgTime}ms exceeds threshold ${thresholds.maxExecutionTime}ms`);
      recommendations.push('Optimize mock operations for better performance');
    }

    if (variancePercent > thresholds.maxVariancePercent) {
      recommendations.push(`Performance variance ${variancePercent.toFixed(1)}% exceeds threshold ${thresholds.maxVariancePercent}%`);
      recommendations.push('Investigate inconsistent performance in test execution');
    }

    if (avgTime <= thresholds.maxExecutionTime && variancePercent <= thresholds.maxVariancePercent) {
      recommendations.push('Performance is consistent and meets thresholds!');
    }

    return recommendations;
  }

  _generateTestId(testFunction) {
    // Generate a unique ID for the test function
    return `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // === PUBLIC UTILITY METHODS ===

  getValidationSummary() {
    const totalValidations = this.results.size;
    const deterministicCount = Array.from(this.results.values())
      .filter(r => r.isDeterministic).length;

    return {
      totalValidations,
      deterministicCount,
      nonDeterministicCount: totalValidations - deterministicCount,
      successRate: totalValidations > 0 ? (deterministicCount / totalValidations) * 100 : 0,
      averageValidationTime: this.performanceMetrics.validationTimes.length > 0 ?
        this.performanceMetrics.validationTimes.reduce((sum, time) => sum + time, 0) /
        this.performanceMetrics.validationTimes.length : 0
    };
  }

  reset() {
    this.results.clear();
    this.checksumHistory = [];
    this.variationSources = [];
    this.performanceMetrics = {
      validationTimes: [],
      averageValidationTime: 0,
      checksumTimes: []
    };
  }

  exportResults() {
    return {
      config: this.config,
      results: Object.fromEntries(this.results),
      checksumHistory: this.checksumHistory,
      variationSources: this.variationSources,
      performanceMetrics: this.performanceMetrics,
      summary: this.getValidationSummary(),
      timestamp: new Date().toISOString()
    };
  }
}

export default DeterminismValidator;