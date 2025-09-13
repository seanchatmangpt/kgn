/**
 * Mocking Utilities
 * 
 * Utilities for creating mocks and stubs in tests
 */

import { vi } from 'vitest';

/**
 * Create a mock function with call tracking
 */
export function createMockFunction(implementation) {
  const mock = vi.fn(implementation);
  return mock;
}

/**
 * Create a spy on an object method
 */
export function createSpy(object, methodName) {
  return vi.spyOn(object, methodName);
}

/**
 * Mock a module
 */
export function mockModule(modulePath, implementation) {
  return vi.mock(modulePath, implementation);
}

/**
 * Create a mock timer
 */
export function mockTimer() {
  vi.useFakeTimers();
  return {
    advanceTimersByTime: (ms) => vi.advanceTimersByTime(ms),
    advanceTimersToNextTimer: () => vi.advanceTimersToNextTimer(),
    runAllTimers: () => vi.runAllTimers(),
    restore: () => vi.useRealTimers()
  };
}

/**
 * Mock filesystem operations
 */
export function mockFilesystem(files = {}) {
  const fs = {
    files: { ...files },
    readFile: vi.fn(async (path) => {
      if (path in fs.files) {
        return fs.files[path];
      }
      throw new Error(`ENOENT: no such file or directory, open '${path}'`);
    }),
    writeFile: vi.fn(async (path, content) => {
      fs.files[path] = content;
    }),
    exists: vi.fn(async (path) => path in fs.files),
    mkdir: vi.fn(async (path) => {
      // Mock directory creation
    }),
    unlink: vi.fn(async (path) => {
      delete fs.files[path];
    }),
    stat: vi.fn(async (path) => {
      if (!(path in fs.files)) {
        throw new Error(`ENOENT: no such file or directory, stat '${path}'`);
      }
      return {
        size: fs.files[path].length,
        mtime: new Date(),
        isFile: () => true,
        isDirectory: () => false
      };
    })
  };
  
  return fs;
}

/**
 * Mock console methods
 */
export function mockConsole() {
  const originalConsole = { ...console };
  
  const mock = {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    restore: () => {
      Object.assign(console, originalConsole);
    },
    getLogs: () => mock.log.mock.calls.map(call => call.join(' ')),
    getErrors: () => mock.error.mock.calls.map(call => call.join(' ')),
    getWarnings: () => mock.warn.mock.calls.map(call => call.join(' '))
  };
  
  Object.assign(console, mock);
  
  return mock;
}

/**
 * Mock HTTP requests
 */
export function mockHttp() {
  const responses = new Map();
  
  const mock = {
    get: vi.fn(async (url) => {
      if (responses.has(url)) {
        return responses.get(url);
      }
      throw new Error(`No mock response for GET ${url}`);
    }),
    post: vi.fn(async (url, data) => {
      const key = `${url}:POST`;
      if (responses.has(key)) {
        return responses.get(key);
      }
      throw new Error(`No mock response for POST ${url}`);
    }),
    setResponse: (url, method, response) => {
      const key = method ? `${url}:${method}` : url;
      responses.set(key, response);
    },
    clearResponses: () => responses.clear()
  };
  
  return mock;
}

/**
 * Mock process object
 */
export function mockProcess(overrides = {}) {
  const originalProcess = {
    env: process.env,
    cwd: process.cwd,
    exit: process.exit,
    stdout: process.stdout,
    stderr: process.stderr
  };
  
  const mock = {
    env: { ...process.env, ...overrides.env },
    cwd: vi.fn(() => overrides.cwd || process.cwd()),
    exit: vi.fn((code) => {
      if (!overrides.preventExit) {
        originalProcess.exit(code);
      }
    }),
    stdout: {
      write: vi.fn()
    },
    stderr: {
      write: vi.fn()
    },
    restore: () => {
      Object.assign(process, originalProcess);
    }
  };
  
  Object.assign(process, mock);
  
  return mock;
}

/**
 * Create a mock database
 */
export function mockDatabase() {
  const data = new Map();
  
  const mock = {
    data,
    connect: vi.fn(async () => {}),
    disconnect: vi.fn(async () => {}),
    query: vi.fn(async (sql, params) => {
      // Simple query simulation
      if (sql.startsWith('SELECT')) {
        return Array.from(data.values());
      } else if (sql.startsWith('INSERT')) {
        const id = Math.random().toString(36);
        data.set(id, { id, ...params });
        return { insertId: id };
      } else if (sql.startsWith('UPDATE')) {
        // Simple update simulation
        return { affectedRows: 1 };
      } else if (sql.startsWith('DELETE')) {
        data.clear();
        return { affectedRows: data.size };
      }
      return [];
    }),
    transaction: vi.fn(async (callback) => {
      const backup = new Map(data);
      try {
        await callback();
      } catch (error) {
        data.clear();
        backup.forEach((value, key) => data.set(key, value));
        throw error;
      }
    }),
    seed: (seedData) => {
      data.clear();
      Object.entries(seedData).forEach(([key, value]) => {
        data.set(key, value);
      });
    },
    clear: () => data.clear()
  };
  
  return mock;
}

/**
 * Mock external command execution
 */
export function mockExec() {
  const commands = new Map();
  
  const mock = {
    exec: vi.fn(async (command, options) => {
      if (commands.has(command)) {
        const result = commands.get(command);
        if (result.error) {
          throw result.error;
        }
        return result;
      }
      return {
        stdout: '',
        stderr: '',
        exitCode: 0
      };
    }),
    setCommandResult: (command, result) => {
      commands.set(command, result);
    },
    clearCommands: () => commands.clear()
  };
  
  return mock;
}

/**
 * Restore all mocks
 */
export function restoreAllMocks() {
  vi.restoreAllMocks();
}

/**
 * Clear all mocks
 */
export function clearAllMocks() {
  vi.clearAllMocks();
}