/**
 * Bounded SPARQL Implementation for KGEN
 * Compile-time optimized query engine with AST parsing and pre-indexed lookups
 */
import { DataFactory } from 'n3';
import { performance } from 'perf_hooks';

const { namedNode, literal, blankNode, quad } = DataFactory;

/**
 * SPARQL AST Node Types
 */
export const ASTNodeType = {
  QUERY: 'Query',
  SELECT: 'Select', 
  CONSTRUCT: 'Construct',
  TRIPLE_PATTERN: 'TriplePattern',
  BGP: 'BasicGraphPattern',
  FILTER: 'Filter',
  OPTIONAL: 'Optional',
  UNION: 'Union',
  PATH: 'Path',
  VARIABLE: 'Variable',
  URI: 'URI',
  LITERAL: 'Literal'
};

/**
 * Bitset implementation for fast triple lookups
 */
class TripleBitset {
  constructor() {
    this.subjectIndex = new Map(); // subject -> Set<tripleId>
    this.predicateIndex = new Map(); // predicate -> Set<tripleId>  
    this.objectIndex = new Map(); // object -> Set<tripleId>
    this.triples = new Map(); // tripleId -> triple
    this.nextTripleId = 0;
  }

  /**
   * Add triple to bitset indexes
   */
  addTriple(subject, predicate, object) {
    const tripleId = this.nextTripleId++;
    const triple = { subject, predicate, object, id: tripleId };
    
    this.triples.set(tripleId, triple);
    
    // Index by subject
    if (!this.subjectIndex.has(subject)) {
      this.subjectIndex.set(subject, new Set());
    }
    this.subjectIndex.get(subject).add(tripleId);
    
    // Index by predicate
    if (!this.predicateIndex.has(predicate)) {
      this.predicateIndex.set(predicate, new Set());
    }
    this.predicateIndex.get(predicate).add(tripleId);
    
    // Index by object
    if (!this.objectIndex.has(object)) {
      this.objectIndex.set(object, new Set());
    }
    this.objectIndex.get(object).add(tripleId);
    
    return tripleId;
  }

  /**
   * Fast lookup by pattern using bitset intersection
   */
  findMatches(subject, predicate, object) {
    let candidates = null;
    
    // Start with most restrictive index
    if (subject && !subject.startsWith('?')) {
      candidates = this.subjectIndex.get(subject) || new Set();
    }
    
    if (predicate && !predicate.startsWith('?')) {
      const predicateCandidates = this.predicateIndex.get(predicate) || new Set();
      candidates = candidates ? 
        new Set([...candidates].filter(id => predicateCandidates.has(id))) :
        predicateCandidates;
    }
    
    if (object && !object.startsWith('?')) {
      const objectCandidates = this.objectIndex.get(object) || new Set();
      candidates = candidates ?
        new Set([...candidates].filter(id => objectCandidates.has(id))) :
        objectCandidates;
    }
    
    // If no specific constraints, return all triples
    if (!candidates) {
      candidates = new Set(this.triples.keys());
    }
    
    return Array.from(candidates).map(id => this.triples.get(id));
  }
}

/**
 * LOUDS (Level-Order Unary Degree Sequence) structure for tree paths
 */
class LOUDSPathIndex {
  constructor(maxPathLength = 3) {
    this.maxPathLength = maxPathLength;
    this.pathCache = new Map(); // path -> results
    this.nodeChildren = new Map(); // node -> [children]
    this.pathDepths = new Map(); // node -> depth
  }

  /**
   * Build LOUDS index from triples with path length constraints
   */
  buildIndex(triples) {
    // Build adjacency graph
    const graph = new Map();
    
    for (const triple of triples) {
      const { subject, predicate, object } = triple;
      
      if (!graph.has(subject)) {
        graph.set(subject, new Map());
      }
      
      if (!graph.get(subject).has(predicate)) {
        graph.get(subject).set(predicate, new Set());
      }
      
      graph.get(subject).get(predicate).add(object);
    }
    
    // Build LOUDS structure with depth limits
    this.buildLOUDS(graph);
  }

  buildLOUDS(graph) {
    // BFS traversal with depth limiting
    const queue = [];
    const visited = new Set();
    
    // Initialize with all subjects as potential roots
    for (const subject of graph.keys()) {
      if (!visited.has(subject)) {
        queue.push({ node: subject, depth: 0, path: [subject] });
        this.pathDepths.set(subject, 0);
      }
    }
    
    while (queue.length > 0) {
      const { node, depth, path } = queue.shift();
      
      if (depth >= this.maxPathLength) {
        continue; // Enforce path length cap
      }
      
      visited.add(node);
      
      const predicates = graph.get(node) || new Map();
      const children = [];
      
      for (const [predicate, objects] of predicates) {
        for (const object of objects) {
          if (!visited.has(object)) {
            const newPath = [...path, predicate, object];
            children.push({ predicate, object, path: newPath });
            queue.push({ node: object, depth: depth + 1, path: newPath });
            this.pathDepths.set(object, depth + 1);
          }
        }
      }
      
      this.nodeChildren.set(node, children);
      
      // Cache path queries
      const pathKey = path.join('|');
      this.pathCache.set(pathKey, { node, depth, children });
    }
  }

  /**
   * Query paths with length constraints
   */
  queryPath(startNode, pathPattern, maxLength = this.maxPathLength) {
    const results = [];
    const queue = [{ node: startNode, depth: 0, bindings: new Map() }];
    
    while (queue.length > 0) {
      const { node, depth, bindings } = queue.shift();
      
      if (depth >= Math.min(maxLength, this.maxPathLength)) {
        continue;
      }
      
      const children = this.nodeChildren.get(node) || [];
      
      for (const child of children) {
        const newBindings = new Map(bindings);
        
        // Match path pattern
        if (this.matchesPattern(child, pathPattern[depth], newBindings)) {
          if (depth === pathPattern.length - 1) {
            results.push({ node: child.object, bindings: newBindings });
          } else {
            queue.push({
              node: child.object,
              depth: depth + 1,
              bindings: newBindings
            });
          }
        }
      }
    }
    
    return results;
  }

  matchesPattern(child, pattern, bindings) {
    if (pattern.startsWith('?')) {
      bindings.set(pattern, child.predicate);
      return true;
    }
    return child.predicate === pattern;
  }
}

/**
 * SPARQL AST Parser - compiles queries to AST at parse time
 */
export class BoundedSPARQLParser {
  constructor() {
    this.prefixes = new Map();
  }

  /**
   * Parse SPARQL query string to optimized AST
   */
  parse(queryString) {
    const query = this.tokenize(queryString);
    return this.buildAST(query);
  }

  tokenize(queryString) {
    // Remove comments and normalize whitespace
    const normalized = queryString
      .replace(/#[^\n]*/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    
    // Extract prefixes
    const prefixRegex = /@prefix\s+(\w+):\s*<([^>]+)>\s*\./g;
    let match;
    while ((match = prefixRegex.exec(normalized)) !== null) {
      this.prefixes.set(match[1], match[2]);
    }
    
    // Basic tokenization (simplified for bounded SPARQL)
    const tokens = normalized
      .replace(/@prefix[^.]*\./g, '')
      .split(/\s+/)
      .filter(token => token.length > 0);
    
    return tokens;
  }

  buildAST(tokens) {
    const ast = {
      type: ASTNodeType.QUERY,
      queryType: null,
      selectClause: null,
      whereClause: null,
      prefixes: Object.fromEntries(this.prefixes)
    };
    
    let i = 0;
    
    // Parse query type
    if (tokens[i] && tokens[i].toUpperCase() === 'SELECT') {
      ast.queryType = ASTNodeType.SELECT;
      ast.selectClause = this.parseSelectClause(tokens, ++i);
      i = ast.selectClause.nextIndex;
    } else if (tokens[i] && tokens[i].toUpperCase() === 'CONSTRUCT') {
      ast.queryType = ASTNodeType.CONSTRUCT;
      ast.constructClause = this.parseConstructClause(tokens, ++i);
      i = ast.constructClause.nextIndex;
    }
    
    // Parse WHERE clause
    while (i < tokens.length && tokens[i].toUpperCase() !== 'WHERE') {
      i++;
    }
    
    if (i < tokens.length) {
      ast.whereClause = this.parseWhereClause(tokens, ++i);
    }
    
    return ast;
  }

  parseSelectClause(tokens, startIndex) {
    const variables = [];
    let i = startIndex;
    
    while (i < tokens.length && tokens[i].toUpperCase() !== 'WHERE') {
      if (tokens[i].startsWith('?')) {
        variables.push({
          type: ASTNodeType.VARIABLE,
          name: tokens[i]
        });
      }
      i++;
    }
    
    return {
      type: ASTNodeType.SELECT,
      variables,
      nextIndex: i
    };
  }

  parseConstructClause(tokens, startIndex) {
    // Simplified CONSTRUCT parsing
    const template = [];
    let i = startIndex;
    
    while (i < tokens.length && tokens[i].toUpperCase() !== 'WHERE') {
      // Parse construct template (simplified)
      i++;
    }
    
    return {
      type: ASTNodeType.CONSTRUCT,
      template,
      nextIndex: i
    };
  }

  parseWhereClause(tokens, startIndex) {
    const bgp = {
      type: ASTNodeType.BGP,
      patterns: []
    };
    
    let i = startIndex;
    
    // Skip opening brace if present
    if (tokens[i] === '{') i++;
    
    // Parse triple patterns
    while (i < tokens.length - 2 && tokens[i] !== '}') {
      const subject = this.parseNode(tokens[i]);
      const predicate = this.parseNode(tokens[i + 1]);
      const object = this.parseNode(tokens[i + 2]);
      
      bgp.patterns.push({
        type: ASTNodeType.TRIPLE_PATTERN,
        subject,
        predicate,
        object
      });
      
      i += 3;
      
      // Skip optional semicolon or dot
      if (i < tokens.length && (tokens[i] === ';' || tokens[i] === '.')) {
        i++;
      }
    }
    
    return bgp;
  }

  parseNode(token) {
    if (token.startsWith('?')) {
      return { type: ASTNodeType.VARIABLE, name: token };
    } else if (token.startsWith('<') && token.endsWith('>')) {
      return { type: ASTNodeType.URI, value: token.slice(1, -1) };
    } else if (token.includes(':') && !token.startsWith('<')) {
      // Prefixed name
      const [prefix, local] = token.split(':');
      const baseUri = this.prefixes.get(prefix);
      return { 
        type: ASTNodeType.URI, 
        value: baseUri ? baseUri + local : token
      };
    } else {
      // Treat as literal
      return { type: ASTNodeType.LITERAL, value: token.replace(/"/g, '') };
    }
  }
}

/**
 * Compile-time Query Optimizer
 */
export class QueryOptimizer {
  constructor() {
    this.statistics = new Map(); // predicate -> selectivity stats
  }

  /**
   * Optimize AST at compile time
   */
  optimize(ast, schema = null) {
    const optimized = JSON.parse(JSON.stringify(ast)); // Deep clone
    
    if (optimized.whereClause && optimized.whereClause.type === ASTNodeType.BGP) {
      // Reorder triple patterns by selectivity
      optimized.whereClause.patterns = this.reorderPatterns(
        optimized.whereClause.patterns,
        schema
      );
      
      // Apply schema-based optimizations
      if (schema) {
        optimized.whereClause.patterns = this.applySchemaOptimizations(
          optimized.whereClause.patterns,
          schema
        );
      }
    }
    
    return optimized;
  }

  /**
   * Reorder patterns by estimated selectivity (compile-time)
   */
  reorderPatterns(patterns, schema) {
    return patterns.sort((a, b) => {
      const scoreA = this.calculateSelectivity(a, schema);
      const scoreB = this.calculateSelectivity(b, schema);
      return scoreA - scoreB; // Most selective first
    });
  }

  calculateSelectivity(pattern, schema) {
    let score = 0;
    
    // Bound terms are more selective
    if (pattern.subject.type !== ASTNodeType.VARIABLE) score += 100;
    if (pattern.predicate.type !== ASTNodeType.VARIABLE) score += 50;
    if (pattern.object.type !== ASTNodeType.VARIABLE) score += 30;
    
    // Use schema statistics if available
    if (schema && pattern.predicate.type === ASTNodeType.URI) {
      const predicateStats = this.statistics.get(pattern.predicate.value);
      if (predicateStats) {
        score -= predicateStats.frequency; // Less frequent = more selective
      }
    }
    
    return score;
  }

  applySchemaOptimizations(patterns, schema) {
    // Apply schema-based path length constraints
    return patterns.filter(pattern => {
      // Skip patterns that would exceed schema-defined max path length
      if (schema.maxPathLength && this.estimatePathLength(pattern) > schema.maxPathLength) {
        return false;
      }
      return true;
    });
  }

  estimatePathLength(pattern) {
    // Simplified path length estimation
    return 1; // Each pattern adds 1 to path length
  }

  /**
   * Update statistics for future optimizations
   */
  updateStatistics(predicate, frequency) {
    this.statistics.set(predicate, { frequency });
  }
}

/**
 * Bounded SPARQL Query Engine - No runtime query planning
 */
export class BoundedSPARQLEngine {
  constructor(options = {}) {
    this.maxPathLength = options.maxPathLength || 3;
    this.parser = new BoundedSPARQLParser();
    this.optimizer = new QueryOptimizer();
    this.tripleBitset = new TripleBitset();
    this.loudsIndex = new LOUDSPathIndex(this.maxPathLength);
    this.compiled = new Map(); // queryString -> compiled query
  }

  /**
   * Load triples and build indexes at compile time
   */
  loadTriples(triples) {
    for (const triple of triples) {
      this.tripleBitset.addTriple(
        triple.subject.value,
        triple.predicate.value,
        triple.object.value
      );
    }
    
    // Build LOUDS path index
    this.loudsIndex.buildIndex(triples);
  }

  /**
   * Compile query to optimized execution plan (no runtime planning)
   */
  compileQuery(queryString, schema = null) {
    if (this.compiled.has(queryString)) {
      return this.compiled.get(queryString);
    }
    
    const startTime = performance.now();
    
    // Parse to AST
    const ast = this.parser.parse(queryString);
    
    // Optimize at compile time
    const optimizedAST = this.optimizer.optimize(ast, schema);
    
    // Create execution plan
    const plan = this.createExecutionPlan(optimizedAST);
    
    const compileTime = performance.now() - startTime;
    
    const compiled = {
      ast: optimizedAST,
      plan,
      compileTime,
      schema
    };
    
    this.compiled.set(queryString, compiled);
    return compiled;
  }

  createExecutionPlan(ast) {
    const plan = {
      type: 'ExecutionPlan',
      steps: []
    };
    
    if (ast.whereClause && ast.whereClause.patterns) {
      for (const pattern of ast.whereClause.patterns) {
        plan.steps.push({
          type: 'BitsetLookup',
          pattern,
          estimated_cost: this.estimateCost(pattern)
        });
      }
    }
    
    return plan;
  }

  estimateCost(pattern) {
    // Simple cost estimation based on bound/unbound terms
    let cost = 1000; // Base cost
    
    if (pattern.subject.type !== ASTNodeType.VARIABLE) cost *= 0.1;
    if (pattern.predicate.type !== ASTNodeType.VARIABLE) cost *= 0.3;
    if (pattern.object.type !== ASTNodeType.VARIABLE) cost *= 0.5;
    
    return Math.floor(cost);
  }

  /**
   * Execute compiled query (fast execution, no planning)
   */
  execute(queryString, schema = null) {
    const startTime = performance.now();

    // Enforce query bounds at execution time
    if (schema && schema.maxExecutionTime) {
      const timeoutId = setTimeout(() => {
        throw new Error(`Query execution timeout after ${schema.maxExecutionTime}ms`);
      }, schema.maxExecutionTime);

      try {
        const compiled = this.compileQuery(queryString, schema);
        const results = this.executeCompiledQuery(compiled);

        clearTimeout(timeoutId);
        const executionTime = performance.now() - startTime;

        return {
          results,
          executionTime,
          compileTime: compiled.compileTime,
          totalTime: executionTime + compiled.compileTime,
          bounded: true,
          constraints: {
            maxPathLength: this.maxPathLength,
            maxExecutionTime: schema.maxExecutionTime
          }
        };
      } catch (error) {
        clearTimeout(timeoutId);
        throw error;
      }
    }

    const compiled = this.compileQuery(queryString, schema);
    const results = this.executeCompiledQuery(compiled);

    const executionTime = performance.now() - startTime;

    return {
      results,
      executionTime,
      compileTime: compiled.compileTime,
      totalTime: executionTime + compiled.compileTime,
      bounded: true,
      constraints: {
        maxPathLength: this.maxPathLength
      }
    };
  }

  executeCompiledQuery(compiled) {
    const { ast, plan } = compiled;
    
    if (ast.queryType === ASTNodeType.SELECT) {
      return this.executeSelect(ast, plan);
    } else if (ast.queryType === ASTNodeType.CONSTRUCT) {
      return this.executeConstruct(ast, plan);
    }
    
    return { bindings: [] };
  }

  executeSelect(ast, plan) {
    const bindings = [];
    const solutions = this.findSolutions(plan.steps);
    
    for (const solution of solutions) {
      const binding = {};
      
      // Project only selected variables
      for (const variable of ast.selectClause.variables) {
        if (solution.has(variable.name)) {
          binding[variable.name] = solution.get(variable.name);
        }
      }
      
      bindings.push(binding);
    }
    
    return { bindings };
  }

  executeConstruct(ast, plan) {
    const triples = [];
    const solutions = this.findSolutions(plan.steps);
    
    // Construct new triples from template
    for (const solution of solutions) {
      // Apply solution bindings to construct template
      // (simplified implementation)
      triples.push({
        subject: 'constructed:subject',
        predicate: 'constructed:predicate', 
        object: 'constructed:object'
      });
    }
    
    return { triples };
  }

  findSolutions(steps) {
    let solutions = [new Map()]; // Start with empty bindings
    
    for (const step of steps) {
      const newSolutions = [];
      
      for (const solution of solutions) {
        const matches = this.executeStep(step, solution);
        newSolutions.push(...matches);
      }
      
      solutions = newSolutions;
      
      if (solutions.length === 0) {
        break; // No solutions possible
      }
    }
    
    return solutions;
  }

  executeStep(step, bindings) {
    if (step.type === 'BitsetLookup') {
      return this.executeBitsetLookup(step.pattern, bindings);
    }
    
    return [bindings]; // Fallback
  }

  executeBitsetLookup(pattern, bindings) {
    const subject = this.resolveNode(pattern.subject, bindings);
    const predicate = this.resolveNode(pattern.predicate, bindings);
    const object = this.resolveNode(pattern.object, bindings);
    
    const matches = this.tripleBitset.findMatches(subject, predicate, object);
    const solutions = [];
    
    for (const match of matches) {
      const newBindings = new Map(bindings);
      
      // Bind variables to matched values
      if (pattern.subject.type === ASTNodeType.VARIABLE) {
        newBindings.set(pattern.subject.name, match.subject);
      }
      if (pattern.predicate.type === ASTNodeType.VARIABLE) {
        newBindings.set(pattern.predicate.name, match.predicate);
      }
      if (pattern.object.type === ASTNodeType.VARIABLE) {
        newBindings.set(pattern.object.name, match.object);
      }
      
      solutions.push(newBindings);
    }
    
    return solutions;
  }

  resolveNode(node, bindings) {
    if (node.type === ASTNodeType.VARIABLE) {
      return bindings.get(node.name) || node.name; // Keep as variable if unbound
    }
    return node.value;
  }

  /**
   * Execute bounded query with enhanced resource limits and monitoring
   */
  async executeBounded(queryString, options = {}) {
    const {
      maxResults = 10000,
      maxExecutionTime = 5000,
      maxMemoryUsage = 100 * 1024 * 1024, // 100MB
      enableTimeouts = true,
      enableProgressCallback = false,
      progressCallback = null,
      enableQueryOptimization = true,
      maxQueryComplexity = 100
    } = options;

    // Validate query complexity before execution
    if (enableQueryOptimization) {
      const complexity = this.analyzeQueryComplexity(queryString);
      if (complexity.score > maxQueryComplexity) {
        throw new Error(
          `Query complexity too high: ${complexity.score} (max: ${maxQueryComplexity}). ` +
          `Complexity factors: ${JSON.stringify(complexity.factors)}`
        );
      }
    }

    const executionId = `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const startTime = performance.now();
    const startMemory = process.memoryUsage().heapUsed;

    // Enhanced resource monitoring
    const resourceMonitor = {
      timeoutId: null,
      memoryCheckInterval: null,
      progressInterval: null
    };

    // Set up timeout with more precise timing
    if (enableTimeouts && maxExecutionTime > 0) {
      resourceMonitor.timeoutId = setTimeout(() => {
        const error = new Error(
          `Query execution timeout after ${maxExecutionTime}ms (ID: ${executionId})`
        );
        error.type = 'EXECUTION_TIMEOUT';
        error.executionId = executionId;
        throw error;
      }, maxExecutionTime);
    }

    // Set up memory monitoring
    let memoryExceeded = false;
    if (maxMemoryUsage > 0) {
      resourceMonitor.memoryCheckInterval = setInterval(() => {
        const currentMemory = process.memoryUsage().heapUsed;
        const memoryUsed = currentMemory - startMemory;

        if (memoryUsed > maxMemoryUsage && !memoryExceeded) {
          memoryExceeded = true;
          const error = new Error(
            `Query exceeded memory limit: ${this.formatBytes(memoryUsed)} ` +
            `(max: ${this.formatBytes(maxMemoryUsage)}, ID: ${executionId})`
          );
          error.type = 'MEMORY_EXCEEDED';
          error.executionId = executionId;
          error.memoryUsed = memoryUsed;
          error.memoryLimit = maxMemoryUsage;
          throw error;
        }
      }, 100); // Check every 100ms
    }

    // Set up progress monitoring
    if (enableProgressCallback && typeof progressCallback === 'function') {
      resourceMonitor.progressInterval = setInterval(() => {
        const elapsedTime = performance.now() - startTime;
        const currentMemory = process.memoryUsage().heapUsed - startMemory;

        progressCallback({
          executionId,
          elapsedTime,
          memoryUsed: currentMemory,
          phase: 'executing',
          progress: Math.min((elapsedTime / maxExecutionTime) * 100, 99)
        });
      }, 250); // Progress updates every 250ms
    }

    try {
      const schema = {
        maxPathLength: this.maxPathLength,
        maxExecutionTime,
        maxResults,
        executionId,
        enableOptimizations: enableQueryOptimization
      };

      // Execute with enhanced error context
      let result;
      try {
        result = this.execute(queryString, schema);
      } catch (executionError) {
        // Enhance execution errors with context
        const enhancedError = new Error(
          `Query execution failed (ID: ${executionId}): ${executionError.message}`
        );
        enhancedError.type = executionError.type || 'EXECUTION_ERROR';
        enhancedError.executionId = executionId;
        enhancedError.originalError = executionError;
        enhancedError.queryString = queryString.substring(0, 200) + (queryString.length > 200 ? '...' : '');
        throw enhancedError;
      }

      // Enhanced result processing
      const executionTime = performance.now() - startTime;
      const memoryUsed = process.memoryUsage().heapUsed - startMemory;
      let resultCount = 0;

      // Apply result limits with detailed tracking
      if (result.results) {
        if (result.results.bindings && Array.isArray(result.results.bindings)) {
          const originalCount = result.results.bindings.length;
          result.results.bindings = result.results.bindings.slice(0, maxResults);
          resultCount = result.results.bindings.length;

          if (originalCount > maxResults) {
            result.truncated = {
              original: originalCount,
              returned: resultCount,
              truncated: originalCount - resultCount
            };
          }
        } else if (result.results.triples && Array.isArray(result.results.triples)) {
          const originalCount = result.results.triples.length;
          result.results.triples = result.results.triples.slice(0, maxResults);
          resultCount = result.results.triples.length;

          if (originalCount > maxResults) {
            result.truncated = {
              original: originalCount,
              returned: resultCount,
              truncated: originalCount - resultCount
            };
          }
        }
      }

      // Enhanced resource usage reporting
      result.resourceUsage = {
        executionId,
        memoryUsed,
        memoryUsedFormatted: this.formatBytes(memoryUsed),
        executionTime,
        resultCount,
        memoryEfficiency: maxMemoryUsage > 0 ? (memoryUsed / maxMemoryUsage) * 100 : 0,
        timeEfficiency: maxExecutionTime > 0 ? (executionTime / maxExecutionTime) * 100 : 0,
        bounded: true,
        constraints: {
          maxResults,
          maxExecutionTime,
          maxMemoryUsage,
          maxPathLength: this.maxPathLength
        }
      };

      // Performance classification
      result.performance = this.classifyPerformance({
        executionTime,
        memoryUsed,
        resultCount,
        maxExecutionTime,
        maxMemoryUsage
      });

      // Final progress callback
      if (enableProgressCallback && typeof progressCallback === 'function') {
        progressCallback({
          executionId,
          elapsedTime: executionTime,
          memoryUsed,
          phase: 'completed',
          progress: 100,
          resultCount
        });
      }

      return result;

    } finally {
      // Clean up all monitoring intervals and timeouts
      if (resourceMonitor.timeoutId) {
        clearTimeout(resourceMonitor.timeoutId);
      }
      if (resourceMonitor.memoryCheckInterval) {
        clearInterval(resourceMonitor.memoryCheckInterval);
      }
      if (resourceMonitor.progressInterval) {
        clearInterval(resourceMonitor.progressInterval);
      }
    }
  }

  /**
   * Analyze query complexity before execution
   */
  analyzeQueryComplexity(queryString) {
    const factors = {
      length: queryString.length,
      triplePatterns: (queryString.match(/\?\w+\s+\?\w+\s+\?\w+/g) || []).length,
      optionalClauses: (queryString.match(/OPTIONAL\s*\{/gi) || []).length,
      unionClauses: (queryString.match(/UNION\s*\{/gi) || []).length,
      filterClauses: (queryString.match(/FILTER\s*\(/gi) || []).length,
      nestedQueries: (queryString.match(/SELECT.*FROM.*WHERE/gi) || []).length,
      regexFilters: (queryString.match(/regex\s*\(/gi) || []).length,
      variables: new Set((queryString.match(/\?\w+/g) || [])).size
    };

    // Calculate complexity score (weighted)
    const score =
      factors.length * 0.001 +
      factors.triplePatterns * 5 +
      factors.optionalClauses * 10 +
      factors.unionClauses * 15 +
      factors.filterClauses * 8 +
      factors.nestedQueries * 25 +
      factors.regexFilters * 12 +
      factors.variables * 2;

    return { score: Math.round(score), factors };
  }

  /**
   * Classify query performance
   */
  classifyPerformance({ executionTime, memoryUsed, resultCount, maxExecutionTime, maxMemoryUsage }) {
    const timeRatio = maxExecutionTime > 0 ? executionTime / maxExecutionTime : 0;
    const memoryRatio = maxMemoryUsage > 0 ? memoryUsed / maxMemoryUsage : 0;

    let performanceClass = 'excellent';
    let score = 100;

    // Time performance impact
    if (timeRatio > 0.8) {
      performanceClass = 'poor';
      score -= 40;
    } else if (timeRatio > 0.6) {
      performanceClass = 'fair';
      score -= 25;
    } else if (timeRatio > 0.4) {
      performanceClass = 'good';
      score -= 15;
    }

    // Memory performance impact
    if (memoryRatio > 0.8) {
      performanceClass = 'poor';
      score -= 30;
    } else if (memoryRatio > 0.6) {
      if (performanceClass !== 'poor') performanceClass = 'fair';
      score -= 20;
    } else if (memoryRatio > 0.4) {
      if (performanceClass === 'excellent') performanceClass = 'good';
      score -= 10;
    }

    return {
      class: performanceClass,
      score: Math.max(0, score),
      metrics: {
        timeEfficiency: Math.round((1 - timeRatio) * 100),
        memoryEfficiency: Math.round((1 - memoryRatio) * 100),
        resultsPerMs: resultCount > 0 && executionTime > 0 ? Math.round(resultCount / executionTime) : 0
      }
    };
  }

  /**
   * Format bytes to human readable format
   */
  formatBytes(bytes) {
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    if (bytes === 0) return '0 Bytes';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Get comprehensive performance metrics
   */
  getMetrics() {
    const memUsage = process.memoryUsage();
    const compiledQueries = this.compiled.size;
    const tripleCount = this.tripleBitset.triples.size;

    // Calculate additional metrics
    const avgCompileTime = compiledQueries > 0 ?
      Array.from(this.compiled.values())
        .reduce((sum, query) => sum + query.compileTime, 0) / compiledQueries : 0;

    // Index efficiency metrics
    const subjectIndexSize = this.tripleBitset.subjectIndex.size;
    const predicateIndexSize = this.tripleBitset.predicateIndex.size;
    const objectIndexSize = this.tripleBitset.objectIndex.size;

    const indexEfficiency = tripleCount > 0 ? {
      subjectCoverage: (subjectIndexSize / tripleCount) * 100,
      predicateCoverage: (predicateIndexSize / tripleCount) * 100,
      objectCoverage: (objectIndexSize / tripleCount) * 100
    } : { subjectCoverage: 0, predicateCoverage: 0, objectCoverage: 0 };

    return {
      // Core metrics
      compiledQueries,
      tripleCount,
      maxPathLength: this.maxPathLength,
      indexedPaths: this.loudsIndex.pathCache.size,

      // Performance metrics
      averageCompileTime: Math.round(avgCompileTime * 100) / 100,
      cacheHitRate: compiledQueries > 0 ?
        ((compiledQueries - Array.from(this.compiled.values()).length) / compiledQueries) * 100 : 0,

      // Index metrics
      indexMetrics: {
        subjectIndexSize,
        predicateIndexSize,
        objectIndexSize,
        totalIndexEntries: subjectIndexSize + predicateIndexSize + objectIndexSize,
        efficiency: indexEfficiency
      },

      // Memory usage (formatted)
      memoryUsage: {
        raw: memUsage,
        formatted: {
          heapUsed: this.formatBytes(memUsage.heapUsed),
          heapTotal: this.formatBytes(memUsage.heapTotal),
          external: this.formatBytes(memUsage.external),
          rss: this.formatBytes(memUsage.rss)
        },
        estimated: {
          compiledQueries: this.formatBytes(compiledQueries * 1024), // ~1KB per query
          triples: this.formatBytes(tripleCount * 200), // ~200 bytes per triple
          indexes: this.formatBytes((subjectIndexSize + predicateIndexSize + objectIndexSize) * 100) // ~100 bytes per index entry
        }
      },

      // System health
      health: {
        status: this.getSystemHealth(),
        uptime: process.uptime(),
        nodeVersion: process.version
      },

      // Optimization opportunities
      optimizations: this.suggestOptimizations()
    };
  }

  /**
   * Get system health status
   */
  getSystemHealth() {
    const memUsage = process.memoryUsage();
    const heapUsagePercent = (memUsage.heapUsed / memUsage.heapTotal) * 100;

    if (heapUsagePercent > 90) {
      return 'critical';
    } else if (heapUsagePercent > 75) {
      return 'warning';
    } else if (heapUsagePercent > 50) {
      return 'fair';
    } else {
      return 'good';
    }
  }

  /**
   * Suggest optimization opportunities
   */
  suggestOptimizations() {
    const suggestions = [];
    const tripleCount = this.tripleBitset.triples.size;
    const compiledQueries = this.compiled.size;
    const pathCacheSize = this.loudsIndex.pathCache.size;

    // Large dataset optimizations
    if (tripleCount > 100000) {
      suggestions.push({
        type: 'indexing',
        message: 'Consider implementing bloom filters for large datasets',
        impact: 'high'
      });
    }

    // Query cache optimizations
    if (compiledQueries > 1000) {
      suggestions.push({
        type: 'caching',
        message: 'Query cache is large, consider implementing LRU eviction',
        impact: 'medium'
      });
    }

    // Path length optimizations
    if (this.maxPathLength > 5) {
      suggestions.push({
        type: 'complexity',
        message: 'High max path length may impact performance, consider reducing',
        impact: 'medium'
      });
    }

    // Memory optimizations
    const memUsage = process.memoryUsage();
    if (memUsage.heapUsed > 500 * 1024 * 1024) { // 500MB
      suggestions.push({
        type: 'memory',
        message: 'High memory usage detected, consider implementing streaming processing',
        impact: 'high'
      });
    }

    return suggestions;
  }

  /**
   * Clear compiled query cache
   */
  clearCache() {
    this.compiled.clear();
    return { cleared: true };
  }
}

/**
 * Create a bounded SPARQL triple store with resource limits
 */
export function createBoundedTripleStore(options = {}) {
  const engine = new BoundedSPARQLEngine(options);

  return {
    // Core triple store operations
    async addTriple(subject, predicate, object) {
      const triple = {
        subject: { value: subject },
        predicate: { value: predicate },
        object: { value: object }
      };
      engine.loadTriples([triple]);
      return true;
    },

    async query(sparqlQuery, options = {}) {
      return engine.executeBounded(sparqlQuery, options);
    },

    async size() {
      return engine.tripleBitset.triples.size;
    },

    async clear() {
      engine.tripleBitset = new TripleBitset();
      engine.loudsIndex = new LOUDSPathIndex(engine.maxPathLength);
      engine.clearCache();
      return true;
    },

    // Store interface compliance
    store: {
      async add(s, p, o) {
        return this.addTriple(s, p, o);
      },
      async query(sparql) {
        return this.query(sparql);
      },
      async size() {
        return engine.tripleBitset.triples.size;
      },
      async clear() {
        return this.clear();
      },
      async addNamespace(prefix, uri) {
        engine.parser.prefixes.set(prefix, uri);
      },
      async getNamespace(prefix) {
        return engine.parser.prefixes.get(prefix) || null;
      }
    },

    // Performance and metrics
    getMetrics: () => engine.getMetrics(),
    clearCache: () => engine.clearCache(),

    // Bounded execution
    executeBounded: (query, options) => engine.executeBounded(query, options)
  };
}

export default BoundedSPARQLEngine;