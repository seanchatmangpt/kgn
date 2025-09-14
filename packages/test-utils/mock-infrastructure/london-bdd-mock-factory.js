/**
 * London BDD Mock Factory for KGEN Migration
 *
 * Creates comprehensive mocks for all external dependencies following London BDD principles:
 * - Mock everything external
 * - Behavior verification over state inspection
 * - Deterministic test doubles
 * - Complete isolation from real systems
 */

import { jest } from '@jest/globals';

export class LondonBDDMockFactory {
  constructor(options = {}) {
    this.deterministicEnv = options.deterministicEnv || this._createDeterministicEnvironment();
    this.interactionTracker = options.interactionTracker || this._createInteractionTracker();
    this.mockRegistry = new Map();
    this.behaviorExpectations = [];
  }

  // === DETERMINISTIC ENVIRONMENT ===

  _createDeterministicEnvironment() {
    return {
      fixedTime: '2024-01-01T00:00:00.000Z',
      randomSeed: 0.42,
      uuidCounter: 0,
      hashCounter: 0,
      processId: 12345,
      nodeVersion: '18.0.0'
    };
  }

  createDeterministicProviders() {
    const env = this.deterministicEnv;

    return {
      time: {
        now: jest.fn(() => new Date(env.fixedTime)),
        timestamp: jest.fn(() => Date.parse(env.fixedTime)),
        iso: jest.fn(() => env.fixedTime),
        format: jest.fn((format) => this._mockDateFormat(env.fixedTime, format))
      },

      random: {
        random: jest.fn(() => env.randomSeed),
        uuid: jest.fn(() => `deterministic-uuid-${env.uuidCounter++}`),
        seed: jest.fn((value) => { env.randomSeed = value; }),
        int: jest.fn((min, max) => Math.floor(min + (env.randomSeed * (max - min))))
      },

      hash: {
        hash: jest.fn((content, algorithm = 'sha256') =>
          `${algorithm}-${content.length}-deterministic`
        ),
        md5: jest.fn((content) => `md5-${content.length}-deterministic`),
        sha256: jest.fn((content) => `sha256-${content.length}-deterministic`),
        sha512: jest.fn((content) => `sha512-${content.length}-deterministic`)
      },

      process: {
        env: jest.fn(() => ({ NODE_ENV: 'test', KGEN_MODE: 'deterministic' })),
        pid: jest.fn(() => env.processId),
        version: jest.fn(() => env.nodeVersion),
        platform: jest.fn(() => 'linux'),
        cwd: jest.fn(() => '/mock/project/root')
      }
    };
  }

  // === TEMPLATE ENGINE MOCKS ===

  createTemplateEngineMock() {
    const mock = {
      render: jest.fn(),
      parseTemplate: jest.fn(),
      addFilter: jest.fn(),
      setGlobal: jest.fn(),
      configure: jest.fn(),

      // London BDD behavior tracking
      _interactions: [],
      _expectations: [],

      expectRender: jest.fn((template, data, expectedOutput) => {
        mock._expectations.push({ method: 'render', args: [template, data], result: expectedOutput });
        mock.render.mockReturnValueOnce(expectedOutput);
      }),

      expectFilterRegistration: jest.fn((filterName, implementation) => {
        mock._expectations.push({ method: 'addFilter', args: [filterName, implementation] });
        mock.addFilter.mockImplementationOnce((name, impl) => {
          if (name === filterName) {
            mock._registeredFilters = mock._registeredFilters || {};
            mock._registeredFilters[name] = impl;
          }
        });
      })
    };

    // Wrap methods to track interactions
    this._wrapMethodsForBehaviorTracking(mock, [
      'render', 'parseTemplate', 'addFilter', 'setGlobal', 'configure'
    ]);

    this.mockRegistry.set('templateEngine', mock);
    return mock;
  }

  createFilterMock(filterName, implementation) {
    const mock = jest.fn(implementation || ((input) => `mocked-${filterName}-${input}`));

    mock.filterName = filterName;
    mock.callHistory = [];
    mock._expectations = [];

    mock.expectCall = jest.fn((input, ...args) => {
      const expectation = { input, args, timestamp: Date.now() };
      mock._expectations.push(expectation);
      return mock;
    });

    mock.withResult = jest.fn((result) => {
      const lastExpectation = mock._expectations[mock._expectations.length - 1];
      if (lastExpectation) {
        lastExpectation.expectedResult = result;
        mock.mockReturnValueOnce(result);
      }
      return mock;
    });

    // Track all calls for behavior verification
    const originalImpl = mock.getMockImplementation();
    mock.mockImplementation((...args) => {
      mock.callHistory.push({
        args: [...args],
        timestamp: Date.now(),
        stackTrace: new Error().stack
      });
      return originalImpl ? originalImpl(...args) : `mocked-${filterName}-result`;
    });

    this.mockRegistry.set(`filter-${filterName}`, mock);
    return mock;
  }

  // === FILE SYSTEM MOCKS ===

  createFilesystemMock() {
    const files = new Map();
    const directories = new Set();

    const mock = {
      // Core file operations
      readFile: jest.fn((path, options) => {
        this._recordInteraction('filesystem', 'readFile', [path, options]);
        if (files.has(path)) {
          return Promise.resolve(files.get(path));
        }
        throw new Error(`ENOENT: no such file or directory, open '${path}'`);
      }),

      writeFile: jest.fn((path, content, options) => {
        this._recordInteraction('filesystem', 'writeFile', [path, content, options]);
        files.set(path, content);
        return Promise.resolve();
      }),

      exists: jest.fn((path) => {
        this._recordInteraction('filesystem', 'exists', [path]);
        return Promise.resolve(files.has(path) || directories.has(path));
      }),

      stat: jest.fn((path) => {
        this._recordInteraction('filesystem', 'stat', [path]);
        if (files.has(path)) {
          return Promise.resolve({
            isFile: () => true,
            isDirectory: () => false,
            size: files.get(path).length,
            mtime: new Date(this.deterministicEnv.fixedTime),
            ctime: new Date(this.deterministicEnv.fixedTime)
          });
        }
        if (directories.has(path)) {
          return Promise.resolve({
            isFile: () => false,
            isDirectory: () => true,
            size: 0,
            mtime: new Date(this.deterministicEnv.fixedTime),
            ctime: new Date(this.deterministicEnv.fixedTime)
          });
        }
        throw new Error(`ENOENT: no such file or directory, stat '${path}'`);
      }),

      mkdir: jest.fn((path, options) => {
        this._recordInteraction('filesystem', 'mkdir', [path, options]);
        directories.add(path);
        return Promise.resolve();
      }),

      readdir: jest.fn((path) => {
        this._recordInteraction('filesystem', 'readdir', [path]);
        const entries = [];
        for (const filePath of files.keys()) {
          if (filePath.startsWith(path + '/')) {
            const relativePath = filePath.substring(path.length + 1);
            if (!relativePath.includes('/')) {
              entries.push(relativePath);
            }
          }
        }
        return Promise.resolve(entries);
      }),

      // Test utilities
      _setFile: (path, content) => files.set(path, content),
      _getFile: (path) => files.get(path),
      _setDirectory: (path) => directories.add(path),
      _files: files,
      _directories: directories,
      _clear: () => { files.clear(); directories.clear(); },

      // Behavior verification
      expectFileRead: jest.fn((path, expectedContent) => {
        mock.readFile.mockImplementationOnce((readPath) => {
          if (readPath === path) {
            return Promise.resolve(expectedContent);
          }
          return mock.readFile.getMockImplementation()(readPath);
        });
      }),

      expectFileWrite: jest.fn((path, content) => {
        mock.writeFile.mockImplementationOnce((writePath, writeContent) => {
          expect(writePath).toBe(path);
          expect(writeContent).toBe(content);
          return Promise.resolve();
        });
      })
    };

    this.mockRegistry.set('filesystem', mock);
    return mock;
  }

  // === RDF/SPARQL MOCKS ===

  createRDFStoreMock() {
    const triples = [];
    const prefixes = new Map([
      ['kgen', 'http://kgen.dev/ontology#'],
      ['rdfs', 'http://www.w3.org/2000/01/rdf-schema#'],
      ['rdf', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'],
      ['xsd', 'http://www.w3.org/2001/XMLSchema#']
    ]);

    const mock = {
      add: jest.fn((triple) => {
        this._recordInteraction('rdfStore', 'add', [triple]);
        triples.push({
          subject: triple.subject,
          predicate: triple.predicate,
          object: triple.object,
          timestamp: this.deterministicEnv.fixedTime
        });
        return mock;
      }),

      query: jest.fn((sparql) => {
        this._recordInteraction('rdfStore', 'query', [sparql]);
        return this._processMockSPARQLQuery(sparql, triples);
      }),

      serialize: jest.fn((format = 'turtle') => {
        this._recordInteraction('rdfStore', 'serialize', [format]);
        return this._serializeMockTriples(triples, format);
      }),

      size: jest.fn(() => triples.length),

      match: jest.fn((subject, predicate, object) => {
        this._recordInteraction('rdfStore', 'match', [subject, predicate, object]);
        return triples.filter(triple =>
          (!subject || triple.subject === subject) &&
          (!predicate || triple.predicate === predicate) &&
          (!object || triple.object === object)
        );
      }),

      // Namespace operations
      addPrefix: jest.fn((prefix, namespace) => {
        prefixes.set(prefix, namespace);
      }),

      expandQName: jest.fn((qname) => {
        const [prefix, local] = qname.split(':');
        const namespace = prefixes.get(prefix);
        return namespace ? `${namespace}${local}` : qname;
      }),

      // Test utilities
      _triples: triples,
      _prefixes: prefixes,
      _clear: () => { triples.length = 0; },
      _addTestTriple: (s, p, o) => triples.push({ subject: s, predicate: p, object: o }),

      // Behavior verification
      expectTripleAddition: jest.fn((subject, predicate, object) => {
        mock.add.mockImplementationOnce((triple) => {
          expect(triple.subject).toBe(subject);
          expect(triple.predicate).toBe(predicate);
          expect(triple.object).toBe(object);
          return mock;
        });
      }),

      expectSPARQLQuery: jest.fn((expectedSparql, mockResults) => {
        mock.query.mockImplementationOnce((sparql) => {
          expect(sparql).toBe(expectedSparql);
          return mockResults;
        });
      })
    };

    this.mockRegistry.set('rdfStore', mock);
    return mock;
  }

  // === CAS/ATTESTATION MOCKS ===

  createCASSMock() {
    const storage = new Map();
    const attestations = new Map();

    const mock = {
      store: jest.fn((content) => {
        this._recordInteraction('cas', 'store', [content]);
        const hash = this.deterministicEnv.hashCounter++;
        const address = `sha256-${hash}-deterministic`;
        storage.set(address, {
          content,
          address,
          timestamp: this.deterministicEnv.fixedTime,
          size: JSON.stringify(content).length
        });
        return Promise.resolve(address);
      }),

      retrieve: jest.fn((address) => {
        this._recordInteraction('cas', 'retrieve', [address]);
        const item = storage.get(address);
        if (!item) {
          throw new Error(`Content not found: ${address}`);
        }
        return Promise.resolve(item.content);
      }),

      verify: jest.fn((address, content) => {
        this._recordInteraction('cas', 'verify', [address, content]);
        const expectedAddress = this.deterministicEnv.hash.hash(JSON.stringify(content));
        return Promise.resolve(address === expectedAddress);
      }),

      attest: jest.fn((address, metadata) => {
        this._recordInteraction('cas', 'attest', [address, metadata]);
        const attestationId = `attestation-${this.deterministicEnv.uuidCounter++}`;
        const attestation = {
          id: attestationId,
          contentAddress: address,
          metadata,
          timestamp: this.deterministicEnv.fixedTime,
          signature: `mock-signature-${attestationId}`,
          publicKey: 'mock-public-key',
          algorithm: 'RS256'
        };
        attestations.set(attestationId, attestation);
        return Promise.resolve(attestation);
      }),

      validateAttestation: jest.fn((attestationId) => {
        this._recordInteraction('cas', 'validateAttestation', [attestationId]);
        const attestation = attestations.get(attestationId);
        return Promise.resolve(!!attestation);
      }),

      // Test utilities
      _storage: storage,
      _attestations: attestations,
      _clear: () => { storage.clear(); attestations.clear(); },

      // Behavior verification
      expectStore: jest.fn((content, expectedAddress) => {
        mock.store.mockImplementationOnce((storeContent) => {
          expect(storeContent).toEqual(content);
          return Promise.resolve(expectedAddress);
        });
      }),

      expectAttestation: jest.fn((address, metadata, expectedId) => {
        mock.attest.mockImplementationOnce((attestAddress, attestMetadata) => {
          expect(attestAddress).toBe(address);
          expect(attestMetadata).toEqual(metadata);
          return Promise.resolve({ id: expectedId });
        });
      })
    };

    this.mockRegistry.set('cas', mock);
    return mock;
  }

  // === NETWORK MOCKS ===

  createNetworkMock() {
    const responses = new Map();
    const requestLog = [];

    const mock = {
      get: jest.fn((url, options) => {
        this._recordInteraction('network', 'get', [url, options]);
        requestLog.push({ method: 'GET', url, options, timestamp: Date.now() });

        if (responses.has(url)) {
          return Promise.resolve(responses.get(url));
        }
        return Promise.reject(new Error(`No mock response configured for: ${url}`));
      }),

      post: jest.fn((url, data, options) => {
        this._recordInteraction('network', 'post', [url, data, options]);
        requestLog.push({ method: 'POST', url, data, options, timestamp: Date.now() });

        const key = `POST:${url}`;
        if (responses.has(key)) {
          return Promise.resolve(responses.get(key));
        }
        return Promise.reject(new Error(`No mock response configured for: ${key}`));
      }),

      // Test utilities
      _setResponse: (method, url, response) => {
        const key = method === 'GET' ? url : `${method}:${url}`;
        responses.set(key, response);
      },

      _getRequests: () => [...requestLog],
      _clearRequests: () => { requestLog.length = 0; },
      _clearResponses: () => { responses.clear(); },

      // Behavior verification
      expectGet: jest.fn((url, expectedResponse) => {
        mock._setResponse('GET', url, expectedResponse);
        return mock;
      }),

      expectPost: jest.fn((url, expectedData, response) => {
        mock.post.mockImplementationOnce((postUrl, postData, options) => {
          expect(postUrl).toBe(url);
          expect(postData).toEqual(expectedData);
          return Promise.resolve(response);
        });
        return mock;
      })
    };

    this.mockRegistry.set('network', mock);
    return mock;
  }

  // === BEHAVIOR VERIFICATION UTILITIES ===

  _wrapMethodsForBehaviorTracking(mock, methodNames) {
    methodNames.forEach(methodName => {
      const originalMethod = mock[methodName];
      mock[methodName] = jest.fn((...args) => {
        mock._interactions.push({
          method: methodName,
          args: [...args],
          timestamp: Date.now(),
          stackTrace: new Error().stack
        });

        if (originalMethod && originalMethod.getMockImplementation) {
          const impl = originalMethod.getMockImplementation();
          return impl ? impl(...args) : undefined;
        }
        return originalMethod ? originalMethod(...args) : undefined;
      });
    });
  }

  _recordInteraction(component, method, args) {
    this.interactionTracker.recordInteraction(component, method, args, null);
  }

  _createInteractionTracker() {
    return {
      interactions: [],
      recordInteraction: (component, method, args, result) => {
        this.interactionTracker.interactions.push({
          component,
          method,
          args: [...args],
          result,
          timestamp: Date.now()
        });
      },
      verify: () => true,
      getInteractions: () => [...this.interactionTracker.interactions],
      clear: () => { this.interactionTracker.interactions.length = 0; }
    };
  }

  // === MOCK SPARQL PROCESSING ===

  _processMockSPARQLQuery(sparql, triples) {
    // Simple mock SPARQL processor for deterministic testing
    const query = sparql.toLowerCase();

    if (query.includes('select')) {
      return {
        results: {
          bindings: triples.slice(0, 10).map((triple, index) => ({
            subject: { type: 'uri', value: triple.subject },
            predicate: { type: 'uri', value: triple.predicate },
            object: { type: 'literal', value: triple.object },
            _mockIndex: index
          }))
        }
      };
    }

    if (query.includes('construct')) {
      return {
        triples: triples.slice(0, 5)
      };
    }

    if (query.includes('ask')) {
      return { boolean: triples.length > 0 };
    }

    return { results: { bindings: [] } };
  }

  _serializeMockTriples(triples, format) {
    switch (format.toLowerCase()) {
      case 'turtle':
        return triples.map(t => `${t.subject} ${t.predicate} ${t.object} .`).join('\n');
      case 'json-ld':
        return JSON.stringify({ '@graph': triples });
      case 'rdf-xml':
        return `<?xml version="1.0"?><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
          ${triples.map(t => `<rdf:Description rdf:about="${t.subject}"><rdf:value>${t.object}</rdf:value></rdf:Description>`).join('\n')}
        </rdf:RDF>`;
      default:
        return JSON.stringify(triples);
    }
  }

  _mockDateFormat(isoString, format) {
    // Simple mock date formatting
    const formatMap = {
      'YYYY-MM-DD': '2024-01-01',
      'MMM DD, YYYY': 'Jan 01, 2024',
      'DD/MM/YYYY': '01/01/2024',
      'YYYY-MM-DD HH:mm:ss': '2024-01-01 12:00:00'
    };
    return formatMap[format] || isoString;
  }

  // === FACTORY UTILITIES ===

  createCompleteMockEnvironment() {
    const providers = this.createDeterministicProviders();
    const templateEngine = this.createTemplateEngineMock();
    const filesystem = this.createFilesystemMock();
    const rdfStore = this.createRDFStoreMock();
    const cas = this.createCASSMock();
    const network = this.createNetworkMock();

    return {
      providers,
      templateEngine,
      filesystem,
      rdfStore,
      cas,
      network,
      interactionTracker: this.interactionTracker,
      mockRegistry: this.mockRegistry
    };
  }

  reset() {
    this.deterministicEnv.uuidCounter = 0;
    this.deterministicEnv.hashCounter = 0;
    this.interactionTracker.clear();
    this.behaviorExpectations.length = 0;

    // Reset all registered mocks
    for (const [name, mock] of this.mockRegistry) {
      if (mock._clear) {
        mock._clear();
      }
      if (mock.mockClear) {
        mock.mockClear();
      }
    }
  }

  verifyAllExpectations() {
    const unmetExpectations = [];

    for (const [name, mock] of this.mockRegistry) {
      if (mock._expectations && mock._expectations.length > 0) {
        // Verify each expectation was met
        for (const expectation of mock._expectations) {
          const wasMetExpectation = this._checkExpectationWasMet(mock, expectation);
          if (!wasMetExpectation) {
            unmetExpectations.push({
              mock: name,
              expectation: expectation
            });
          }
        }
      }
    }

    if (unmetExpectations.length > 0) {
      throw new Error(`Unmet mock expectations: ${JSON.stringify(unmetExpectations, null, 2)}`);
    }

    return true;
  }

  _checkExpectationWasMet(mock, expectation) {
    // Check if the mock was called with the expected parameters
    if (mock[expectation.method] && mock[expectation.method].mock) {
      const calls = mock[expectation.method].mock.calls;
      return calls.some(call =>
        JSON.stringify(call) === JSON.stringify(expectation.args)
      );
    }
    return false;
  }

  generateInteractionReport() {
    const interactions = this.interactionTracker.getInteractions();

    return {
      totalInteractions: interactions.length,
      byComponent: this._groupInteractionsByComponent(interactions),
      timeline: interactions.map(i => ({
        component: i.component,
        method: i.method,
        timestamp: i.timestamp
      })),
      mockUsage: Array.from(this.mockRegistry.entries()).map(([name, mock]) => ({
        name,
        callCount: this._getMockCallCount(mock),
        expectations: mock._expectations?.length || 0
      }))
    };
  }

  _groupInteractionsByComponent(interactions) {
    return interactions.reduce((acc, interaction) => {
      acc[interaction.component] = (acc[interaction.component] || 0) + 1;
      return acc;
    }, {});
  }

  _getMockCallCount(mock) {
    let totalCalls = 0;
    for (const key in mock) {
      if (mock[key] && mock[key].mock && mock[key].mock.calls) {
        totalCalls += mock[key].mock.calls.length;
      }
    }
    return totalCalls;
  }
}

export default LondonBDDMockFactory;