/**
 * Async Test Utilities
 * 
 * Utilities for testing asynchronous operations
 */

/**
 * Wait for a condition to become true
 */
export async function waitFor(condition, timeout = 5000, interval = 100) {
  const startTime = Date.now();
  
  while (Date.now() - startTime < timeout) {
    if (await condition()) {
      return true;
    }
    await sleep(interval);
  }
  
  throw new Error(`Condition not met within ${timeout}ms`);
}

/**
 * Sleep for specified milliseconds
 */
export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry an async operation
 */
export async function retry(operation, maxAttempts = 3, delay = 1000) {
  let lastError;
  
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts) {
        throw error;
      }
      await sleep(delay * attempt); // Exponential backoff
    }
  }
  
  throw lastError;
}

/**
 * Execute operations in parallel with concurrency limit
 */
export async function parallelMap(items, mapper, concurrency = 5) {
  const results = [];
  const executing = [];
  
  for (const item of items) {
    const promise = mapper(item).then(result => {
      results.push(result);
      executing.splice(executing.indexOf(promise), 1);
      return result;
    });
    
    results.push(promise);
    executing.push(promise);
    
    if (executing.length >= concurrency) {
      await Promise.race(executing);
    }
  }
  
  return Promise.all(results);
}

/**
 * Timeout wrapper for promises
 */
export function withTimeout(promise, timeout = 10000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error(`Operation timed out after ${timeout}ms`)), timeout);
    })
  ]);
}

/**
 * Debounce function for testing
 */
export function debounce(func, delay) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), delay);
  };
}

/**
 * Create a deferred promise
 */
export function createDeferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/**
 * Wait for multiple promises with timeout
 */
export async function waitForAll(promises, timeout = 10000) {
  return withTimeout(Promise.all(promises), timeout);
}

/**
 * Wait for any promise to resolve
 */
export async function waitForAny(promises, timeout = 10000) {
  return withTimeout(Promise.race(promises), timeout);
}

/**
 * Create a mock async function that resolves after delay
 */
export function createAsyncMock(result, delay = 0) {
  return async (...args) => {
    if (delay > 0) {
      await sleep(delay);
    }
    return typeof result === 'function' ? result(...args) : result;
  };
}

/**
 * Create a mock async function that rejects after delay
 */
export function createAsyncRejectMock(error, delay = 0) {
  return async (...args) => {
    if (delay > 0) {
      await sleep(delay);
    }
    throw typeof error === 'function' ? error(...args) : error;
  };
}

/**
 * Measure execution time of async operation
 */
export async function measureTime(operation) {
  const startTime = process.hrtime.bigint();
  const result = await operation();
  const endTime = process.hrtime.bigint();
  const duration = Number(endTime - startTime) / 1000000; // Convert to milliseconds
  
  return { result, duration };
}

/**
 * Create a rate limiter for testing
 */
export function createRateLimiter(maxCalls, windowMs) {
  const calls = [];
  
  return async (operation) => {
    const now = Date.now();
    
    // Remove old calls outside the window
    while (calls.length > 0 && calls[0] <= now - windowMs) {
      calls.shift();
    }
    
    // Check if we've exceeded the limit
    if (calls.length >= maxCalls) {
      const oldestCall = calls[0];
      const waitTime = windowMs - (now - oldestCall);
      await sleep(waitTime);
    }
    
    calls.push(Date.now());
    return await operation();
  };
}