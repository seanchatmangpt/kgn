/**
 * KGEN RDF Engine Error Classes
 *
 * Hierarchical error types for precise error handling.
 */

/**
 * Base error class for all engine errors
 */
export class EngineError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = 'EngineError';
    this.code = options.code || 'ENGINE_ERROR';
    this.cause = options.cause;
    this.context = options.context || {};
    this.timestamp = Date.now();
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      context: this.context,
      timestamp: this.timestamp,
      stack: this.stack
    };
  }
}

/**
 * Thrown when RDF parsing fails
 */
export class ParseError extends EngineError {
  constructor(message, options = {}) {
    super(message, { ...options, code: options.code || 'PARSE_ERROR' });
    this.name = 'ParseError';
    this.format = options.format;
    this.line = options.line;
    this.column = options.column;
  }
}

/**
 * Thrown when SHACL validation fails
 */
export class ValidationError extends EngineError {
  constructor(message, options = {}) {
    super(message, { ...options, code: options.code || 'VALIDATION_ERROR' });
    this.name = 'ValidationError';
    this.violations = options.violations || [];
    this.shapesGraph = options.shapesGraph;
  }
}

/**
 * Thrown when SPARQL query execution fails
 */
export class QueryError extends EngineError {
  constructor(message, options = {}) {
    super(message, { ...options, code: options.code || 'QUERY_ERROR' });
    this.name = 'QueryError';
    this.query = options.query;
    this.queryType = options.queryType;
  }
}

/**
 * Thrown when an operation times out
 */
export class TimeoutError extends EngineError {
  constructor(message, options = {}) {
    super(message, { ...options, code: options.code || 'TIMEOUT_ERROR' });
    this.name = 'TimeoutError';
    this.operation = options.operation;
    this.timeout = options.timeout;
    this.elapsed = options.elapsed;
  }
}

/**
 * Thrown when a transaction fails
 */
export class TransactionError extends EngineError {
  constructor(message, options = {}) {
    super(message, { ...options, code: options.code || 'TRANSACTION_ERROR' });
    this.name = 'TransactionError';
    this.operationId = options.operationId;
    this.phase = options.phase;
    this.rolledBack = options.rolledBack || false;
  }
}

/**
 * Thrown when template rendering fails
 */
export class RenderError extends EngineError {
  constructor(message, options = {}) {
    super(message, { ...options, code: options.code || 'RENDER_ERROR' });
    this.name = 'RenderError';
    this.template = options.template;
    this.line = options.line;
  }
}

/**
 * Thrown when reasoning/inference fails
 */
export class ReasoningError extends EngineError {
  constructor(message, options = {}) {
    super(message, { ...options, code: options.code || 'REASONING_ERROR' });
    this.name = 'ReasoningError';
    this.rules = options.rules;
  }
}
