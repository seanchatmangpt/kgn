/**
 * Mock Network Services
 * 
 * Provides mock implementations for network requests and external services
 */

import { vi } from 'vitest';

export class MockNetworkServices {
  constructor() {
    this.responses = new Map();
    this.requests = [];
    this.mocks = {};
  }

  async initialize() {
    // Mock fetch API
    this.mocks.fetch = vi.fn(async (url, options = {}) => {
      this.requests.push({ url, options, timestamp: new Date() });
      
      const key = this.getResponseKey(url, options.method || 'GET');
      
      if (this.responses.has(key)) {
        const response = this.responses.get(key);
        if (typeof response === 'function') {
          return await response(url, options);
        }
        return this.createMockResponse(response);
      }
      
      // Default 404 response
      return this.createMockResponse({
        status: 404,
        statusText: 'Not Found',
        data: { error: 'Not found' }
      });
    });

    // Mock axios-like HTTP client
    this.mocks.http = {
      get: vi.fn(async (url, config) => {
        const response = await this.mocks.fetch(url, { method: 'GET', ...config });
        return { data: await response.json(), status: response.status };
      }),
      post: vi.fn(async (url, data, config) => {
        const response = await this.mocks.fetch(url, { 
          method: 'POST', 
          body: JSON.stringify(data),
          ...config 
        });
        return { data: await response.json(), status: response.status };
      }),
      put: vi.fn(async (url, data, config) => {
        const response = await this.mocks.fetch(url, { 
          method: 'PUT', 
          body: JSON.stringify(data),
          ...config 
        });
        return { data: await response.json(), status: response.status };
      }),
      delete: vi.fn(async (url, config) => {
        const response = await this.mocks.fetch(url, { method: 'DELETE', ...config });
        return { data: await response.json(), status: response.status };
      })
    };

    // Make fetch available globally
    global.fetch = this.mocks.fetch;
  }

  createMockResponse(response) {
    const mockResponse = {
      ok: response.status >= 200 && response.status < 300,
      status: response.status || 200,
      statusText: response.statusText || 'OK',
      headers: new Map(Object.entries(response.headers || {})),
      json: async () => response.data || response.body || {},
      text: async () => JSON.stringify(response.data || response.body || {}),
      blob: async () => new Blob([JSON.stringify(response.data || response.body || {})]),
      arrayBuffer: async () => new ArrayBuffer(0)
    };
    
    return mockResponse;
  }

  getResponseKey(url, method) {
    return `${method.toUpperCase()} ${url}`;
  }

  // Set response for specific URL and method
  setResponse(url, method, response) {
    const key = this.getResponseKey(url, method);
    this.responses.set(key, response);
  }

  // Set response for GET request
  setGetResponse(url, response) {
    this.setResponse(url, 'GET', response);
  }

  // Set response for POST request
  setPostResponse(url, response) {
    this.setResponse(url, 'POST', response);
  }

  // Set response for any method
  setAnyResponse(url, response) {
    ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'].forEach(method => {
      this.setResponse(url, method, response);
    });
  }

  // Set error response
  setErrorResponse(url, method, error) {
    this.setResponse(url, method, () => {
      throw new Error(error);
    });
  }

  // Mock common external services
  mockGitHubAPI() {
    this.setGetResponse('https://api.github.com/user', {
      status: 200,
      data: {
        id: 123,
        login: 'testuser',
        name: 'Test User'
      }
    });

    this.setGetResponse('https://api.github.com/repos/test/repo', {
      status: 200,
      data: {
        id: 456,
        name: 'repo',
        full_name: 'test/repo',
        private: false
      }
    });
  }

  mockNpmRegistry() {
    this.setGetResponse('https://registry.npmjs.org/@kgen/core', {
      status: 200,
      data: {
        name: '@kgen/core',
        version: '1.0.0',
        description: 'KGEN core package'
      }
    });
  }

  mockOpenAIAPI() {
    this.setPostResponse('https://api.openai.com/v1/chat/completions', {
      status: 200,
      data: {
        id: 'chatcmpl-123',
        choices: [{
          message: {
            role: 'assistant',
            content: 'Mock AI response'
          }
        }]
      }
    });
  }

  mockSHACLValidator() {
    this.setPostResponse('http://localhost:8080/validate', {
      status: 200,
      data: {
        valid: true,
        violations: []
      }
    });
  }

  // Network failure simulations
  simulateNetworkError(url, method = 'GET') {
    this.setResponse(url, method, () => {
      throw new Error('Network Error: ECONNREFUSED');
    });
  }

  simulateTimeout(url, method = 'GET', timeout = 5000) {
    this.setResponse(url, method, () => {
      return new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Request timeout')), timeout);
      });
    });
  }

  simulateSlowResponse(url, method = 'GET', delay = 2000) {
    this.setResponse(url, method, async () => {
      await new Promise(resolve => setTimeout(resolve, delay));
      return this.createMockResponse({
        status: 200,
        data: { delayed: true }
      });
    });
  }

  // Utility methods
  getRequests() {
    return this.requests;
  }

  getRequestsTo(url) {
    return this.requests.filter(req => req.url === url);
  }

  getLastRequest() {
    return this.requests[this.requests.length - 1];
  }

  wasRequested(url, method = null) {
    return this.requests.some(req => {
      return req.url === url && (method ? req.options.method === method : true);
    });
  }

  getRequestCount(url, method = null) {
    return this.requests.filter(req => {
      return req.url === url && (method ? req.options.method === method : true);
    }).length;
  }

  clearRequests() {
    this.requests = [];
  }

  async reset() {
    this.responses.clear();
    this.requests = [];
    
    // Reset mock implementations
    Object.values(this.mocks).forEach(mock => {
      if (mock.mockClear) {
        mock.mockClear();
      }
    });
    
    if (this.mocks.http) {
      Object.values(this.mocks.http).forEach(mock => {
        if (mock.mockClear) {
          mock.mockClear();
        }
      });
    }
  }

  async cleanup() {
    this.responses.clear();
    this.requests = [];
    
    // Restore original fetch if it existed
    if (global.originalFetch) {
      global.fetch = global.originalFetch;
    } else {
      delete global.fetch;
    }
    
    Object.values(this.mocks).forEach(mock => {
      if (mock.mockRestore) {
        mock.mockRestore();
      }
    });
    
    if (this.mocks.http) {
      Object.values(this.mocks.http).forEach(mock => {
        if (mock.mockRestore) {
          mock.mockRestore();
        }
      });
    }
  }
}