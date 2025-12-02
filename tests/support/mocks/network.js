/**
 * Mock Network Services
 *
 * Provides mock implementations for network operations, HTTP requests,
 * and external service calls used in KGEN testing.
 */

import { vi } from "vitest";

export class MockNetworkServices {
  constructor() {
    this.httpResponses = new Map();
    this.requestHistory = [];
    this.mocks = [];
  }

  async initialize() {
    // Mock fetch and other network functions
    global.fetch = vi.fn(this.mockFetch.bind(this));

    // Mock Node.js http/https modules if needed
    this.mocks = [
      vi.mock("http", () => ({
        request: vi.fn(this.mockHttpRequest.bind(this)),
        get: vi.fn(this.mockHttpGet.bind(this)),
      })),
      vi.mock("https", () => ({
        request: vi.fn(this.mockHttpRequest.bind(this)),
        get: vi.fn(this.mockHttpGet.bind(this)),
      })),
    ];
  }

  async reset() {
    this.httpResponses.clear();
    this.requestHistory = [];
  }

  async cleanup() {
    this.mocks.forEach((mock) => mock.mockRestore?.());
    this.mocks = [];
    delete global.fetch;
  }

  /**
   * Set mock response for a URL
   */
  setResponse(url, response) {
    const fullResponse = {
      status: 200,
      statusText: "OK",
      headers: { "content-type": "application/json" },
      body: "{}",
      delay: 0,
      ...response,
    };

    this.httpResponses.set(url, fullResponse);
  }

  /**
   * Set multiple mock responses
   */
  setResponses(responses) {
    Object.entries(responses).forEach(([url, response]) => {
      this.setResponse(url, response);
    });
  }

  /**
   * Get request history
   */
  getRequestHistory() {
    return [...this.requestHistory];
  }

  /**
   * Check if URL was requested
   */
  wasRequested(url, method) {
    return this.requestHistory.some((req) => {
      if (req.url !== url) return false;
      if (method && req.method !== method) return false;
      return true;
    });
  }

  /**
   * Get number of requests to URL
   */
  getRequestCount(url) {
    return this.requestHistory.filter((req) => req.url === url).length;
  }

  /**
   * Mock fetch function
   */
  async mockFetch(url, options = {}) {
    const method = options.method || "GET";
    const headers = options.headers || {};
    const body = options.body;

    // Record the request
    this.requestHistory.push({
      url,
      method,
      headers,
      body,
    });

    // Find matching response
    const response = this.httpResponses.get(url) || {
      status: 404,
      statusText: "Not Found",
      headers: { "content-type": "text/plain" },
      body: "Not Found",
      delay: 0,
    };

    // Simulate network delay
    if (response.delay && response.delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, response.delay));
    }

    // Create mock Response object
    const mockResponse = {
      ok: response.status >= 200 && response.status < 300,
      status: response.status,
      statusText: response.statusText,
      headers: new Map(Object.entries(response.headers)),
      url,
      json: async () => {
        if (typeof response.body === "string") {
          return JSON.parse(response.body);
        }
        return response.body;
      },
      text: async () => {
        if (typeof response.body === "object") {
          return JSON.stringify(response.body);
        }
        return response.body;
      },
      blob: async () =>
        new Blob([
          typeof response.body === "object"
            ? JSON.stringify(response.body)
            : response.body,
        ]),
      arrayBuffer: async () => {
        const text =
          typeof response.body === "object"
            ? JSON.stringify(response.body)
            : response.body;
        return new TextEncoder().encode(text).buffer;
      },
      clone: () => mockResponse,
    };

    return mockResponse;
  }

  /**
   * Mock HTTP request function
   */
  mockHttpRequest(options, callback) {
    const url = `${options.protocol || "http:"}//${options.host}${
      options.path || "/"
    }`;
    const method = options.method || "GET";

    const response = this.httpResponses.get(url) || {
      status: 404,
      statusText: "Not Found",
      headers: {},
      body: "Not Found",
    };

    const mockRequest = {
      write: vi.fn(),
      end: vi.fn((data) => {
        if (data) {
          this.requestHistory.push({
            url,
            method,
            headers: options.headers || {},
            body: data,
          });
        }

        const mockResponse = {
          statusCode: response.status,
          statusMessage: response.statusText,
          headers: response.headers,
          on: vi.fn((event, handler) => {
            if (event === "data") {
              const body =
                typeof response.body === "object"
                  ? JSON.stringify(response.body)
                  : response.body;
              setTimeout(() => handler(Buffer.from(body)), response.delay || 0);
            } else if (event === "end") {
              setTimeout(() => handler(), (response.delay || 0) + 10);
            }
          }),
        };

        if (callback) {
          setTimeout(() => callback(mockResponse), response.delay || 0);
        }
      }),
      on: vi.fn(),
      abort: vi.fn(),
    };

    return mockRequest;
  }

  /**
   * Mock HTTP GET function
   */
  mockHttpGet(url, options, callback) {
    if (typeof options === "function") {
      callback = options;
      options = {};
    }

    return this.mockHttpRequest({ ...options, method: "GET", url }, callback);
  }

  /**
   * Setup common external service mocks
   */
  setupExternalServices() {
    this.setResponses({
      // GitHub API
      "https://api.github.com/repos/test/repo": {
        status: 200,
        body: { name: "repo", full_name: "test/repo" },
      },

      // NPM Registry
      "https://registry.npmjs.org/@kgen/cli": {
        status: 200,
        body: { name: "@kgen/cli", version: "1.0.0" },
      },

      // Template Registry
      "https://templates.kgen.dev/api/templates": {
        status: 200,
        body: { templates: [] },
      },

      // Ontology Services
      "https://ontology.kgen.dev/api/validate": {
        status: 200,
        body: { valid: true, errors: [] },
      },
    });
  }

  /**
   * Setup failing service responses for error testing
   */
  setupFailingServices() {
    this.setResponses({
      "https://api.github.com/repos/test/nonexistent": {
        status: 404,
        statusText: "Not Found",
        body: { message: "Not Found" },
      },

      "https://registry.npmjs.org/@kgen/nonexistent": {
        status: 404,
        statusText: "Not Found",
        body: { error: "Package not found" },
      },

      "https://templates.kgen.dev/api/templates/broken": {
        status: 500,
        statusText: "Internal Server Error",
        body: { error: "Internal server error" },
      },
    });
  }

  /**
   * Simulate network timeout
   */
  setupTimeouts(urls, timeout = 30000) {
    urls.forEach((url) => {
      this.setResponse(url, {
        status: 408,
        statusText: "Request Timeout",
        body: { error: "Request timeout" },
        delay: timeout,
      });
    });
  }

  /**
   * Simulate rate limiting
   */
  setupRateLimit(url, limit = 5) {
    let requestCount = 0;

    const originalMockFetch = this.mockFetch.bind(this);
    this.mockFetch = async (requestUrl, options = {}) => {
      if (requestUrl === url) {
        requestCount++;
        if (requestCount > limit) {
          const response = {
            status: 429,
            statusText: "Too Many Requests",
            headers: { "retry-after": "60" },
            body: { error: "Rate limit exceeded" },
          };
          this.httpResponses.set(url, response);
        }
      }

      return originalMockFetch(requestUrl, options);
    };
  }
}











