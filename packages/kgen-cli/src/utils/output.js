/**
 * Standardized JSON output utilities for machine-first CLI
 * Ensures consistent JSON structure across all commands
 */

/**
 * Create success response
 */
export function success(operation, data = null, metadata = {}) {
  return {
    success: true,
    operation,
    data,
    metadata: {
      timestamp: new Date().toISOString(),
      ...metadata
    }
  };
}

/**
 * Create error response
 */
export function error(operation, code, message, details = null) {
  return {
    success: false,
    operation,
    error: {
      code,
      message,
      details
    },
    metadata: {
      timestamp: new Date().toISOString()
    }
  };
}

/**
 * Output result to console in JSON format
 */
export function output(result, format = 'json') {
  if (format === 'json') {
    console.log(JSON.stringify(result, null, 2));
  } else {
    // Future: YAML support
    console.log(JSON.stringify(result, null, 2));
  }
}

/**
 * Get deterministic timestamp for reproducible builds
 */
export function getDeterministicTimestamp() {
  return process.env.KGEN_BUILD_TIME || new Date().toISOString();
}