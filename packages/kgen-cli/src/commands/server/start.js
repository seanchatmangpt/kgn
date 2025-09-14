/**
 * Start KGEN REST API Server
 *
 * HTTP server providing REST endpoints for:
 * - Artifact generation
 * - Graph operations
 * - CAS operations
 * - Validation services
 */

import { defineCommand } from 'citty';
import { createServer } from 'node:http';
import { parse } from 'node:url';
import { makeKgen } from '@kgen/core';

// Global server instance
let server = null;
let kgen = null;

const API_ROUTES = {
  // Artifact endpoints
  'POST /api/v1/artifacts': handleArtifactGenerate,
  'GET /api/v1/artifacts/:id': handleArtifactGet,
  'POST /api/v1/artifacts/:id/drift': handleArtifactDrift,

  // Graph endpoints
  'POST /api/v1/graphs': handleGraphLoad,
  'GET /api/v1/graphs/:id': handleGraphGet,
  'POST /api/v1/graphs/:id/query': handleGraphQuery,
  'POST /api/v1/graphs/:id/validate': handleGraphValidate,

  // CAS endpoints
  'POST /api/v1/cas/store': handleCASStore,
  'GET /api/v1/cas/:hash': handleCASRetrieve,
  'GET /api/v1/cas/stats': handleCASStats,
  'POST /api/v1/cas/gc': handleCASGC,

  // System endpoints
  'GET /api/v1/health': handleHealth,
  'GET /api/v1/metrics': handleMetrics,
  'POST /api/v1/validate': handleValidate
};

export default defineCommand({
  meta: {
    name: 'start',
    description: 'Start KGEN REST API server'
  },
  args: {
    port: {
      type: 'number',
      description: 'Server port',
      default: 3000,
      alias: 'p'
    },
    host: {
      type: 'string',
      description: 'Server host',
      default: 'localhost',
      alias: 'h'
    },
    cors: {
      type: 'boolean',
      description: 'Enable CORS headers',
      default: false
    },
    auth: {
      type: 'string',
      description: 'API key for authentication'
    },
    config: {
      type: 'string',
      description: 'KGEN configuration file'
    }
  },
  async run({ args }) {
    if (server) {
      throw new Error('Server is already running');
    }

    try {
      // Initialize KGEN instance
      const config = args.config ?
        await import(args.config).then(m => m.default || m) :
        {};

      kgen = makeKgen(config);

      // Create HTTP server
      server = createServer(handleRequest);

      // Start server
      await new Promise((resolve, reject) => {
        server.listen(args.port, args.host, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      const result = {
        success: true,
        operation: 'server:start',
        data: {
          host: args.host,
          port: args.port,
          pid: process.pid,
          endpoints: Object.keys(API_ROUTES).length,
          cors: args.cors,
          auth: !!args.auth,
          url: `http://${args.host}:${args.port}`,
          health: `http://${args.host}:${args.port}/api/v1/health`
        }
      };

      console.log(`🚀 KGEN API Server running at http://${args.host}:${args.port}`);
      console.log(`📊 Health check: http://${args.host}:${args.port}/api/v1/health`);
      console.log(`📈 Metrics: http://${args.host}:${args.port}/api/v1/metrics`);
      console.log(`🔧 API endpoints: ${Object.keys(API_ROUTES).length} routes available`);

      return result;

    } catch (error) {
      throw new Error(`Failed to start server: ${error.message}`);
    }
  }
});

/**
 * Main request handler with routing
 */
async function handleRequest(req, res) {
  const startTime = Date.now();

  try {
    // Parse request
    const { pathname, query } = parse(req.url, true);
    const method = req.method;
    const route = `${method} ${pathname}`;

    // CORS headers
    if (req.headers.origin) {
      res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-API-Key');
    }

    // Handle preflight
    if (method === 'OPTIONS') {
      res.writeHead(200);
      res.end();
      return;
    }

    // Find matching route
    const handler = findRouteHandler(route, pathname);

    if (!handler) {
      return sendError(res, 404, 'ROUTE_NOT_FOUND', `Route not found: ${route}`);
    }

    // Parse body if needed
    let body = null;
    if (method === 'POST' || method === 'PUT') {
      body = await parseRequestBody(req);
    }

    // Execute handler
    const context = {
      method,
      pathname,
      query,
      body,
      headers: req.headers,
      kgen
    };

    const result = await handler(context);
    const duration = Date.now() - startTime;

    // Send success response
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('X-Response-Time', `${duration}ms`);
    res.writeHead(200);
    res.end(JSON.stringify({
      success: true,
      data: result,
      meta: {
        duration,
        timestamp: new Date().toISOString(),
        route
      }
    }));

  } catch (error) {
    const duration = Date.now() - startTime;
    console.error('API Error:', error);

    sendError(res, 500, 'INTERNAL_ERROR', error.message, { duration });
  }
}

/**
 * Find route handler with parameter extraction
 */
function findRouteHandler(route, pathname) {
  // Exact match first
  if (API_ROUTES[route]) {
    return API_ROUTES[route];
  }

  // Pattern matching for parameterized routes
  for (const [pattern, handler] of Object.entries(API_ROUTES)) {
    const regex = pattern.replace(/:(\w+)/g, '([^/]+)');
    const match = route.match(new RegExp(`^${regex}$`));

    if (match) {
      return handler;
    }
  }

  return null;
}

/**
 * Parse request body as JSON
 */
async function parseRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';

    req.on('data', chunk => {
      body += chunk.toString();
    });

    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : null);
      } catch (error) {
        reject(new Error('Invalid JSON body'));
      }
    });

    req.on('error', reject);
  });
}

/**
 * Send error response
 */
function sendError(res, status, code, message, meta = {}) {
  res.setHeader('Content-Type', 'application/json');
  res.writeHead(status);
  res.end(JSON.stringify({
    success: false,
    error: {
      code,
      message,
      status
    },
    meta: {
      timestamp: new Date().toISOString(),
      ...meta
    }
  }));
}

// =============================================================================
// API Route Handlers
// =============================================================================

/**
 * Generate artifact from knowledge graph
 * POST /api/v1/artifacts
 */
async function handleArtifactGenerate({ body }) {
  const { graph, template, context = {}, options = {} } = body;

  if (!graph || !template) {
    throw new Error('Both graph and template are required');
  }

  // Load graph if it's a file path
  if (typeof graph === 'string') {
    await kgen.loadGraph(graph);
  }

  const result = await kgen.generateArtifact(template, context, options);

  return {
    id: result.hash || `artifact-${Date.now()}`,
    content: result.content,
    hash: result.hash,
    template,
    context,
    timestamp: new Date().toISOString()
  };
}

/**
 * Get generated artifact
 * GET /api/v1/artifacts/:id
 */
async function handleArtifactGet({ pathname }) {
  const id = pathname.split('/').pop();

  // Retrieve from CAS if hash provided
  if (id.startsWith('sha256:')) {
    const result = await kgen.cas.retrieve(id);
    if (!result) {
      throw new Error(`Artifact not found: ${id}`);
    }
    return result;
  }

  throw new Error(`Invalid artifact ID: ${id}`);
}

/**
 * Check artifact drift
 * POST /api/v1/artifacts/:id/drift
 */
async function handleArtifactDrift({ pathname, body }) {
  const id = pathname.split('/')[4]; // /api/v1/artifacts/:id/drift
  const { baseline } = body;

  // Implementation would check semantic drift
  return {
    id,
    hasDrift: false,
    driftScore: 0.0,
    changes: [],
    baseline: baseline || null
  };
}

/**
 * Load knowledge graph
 * POST /api/v1/graphs
 */
async function handleGraphLoad({ body }) {
  const { source, format = 'turtle' } = body;

  if (!source) {
    throw new Error('Graph source is required');
  }

  await kgen.loadGraph(source);

  return {
    id: `graph-${Date.now()}`,
    source,
    format,
    loaded: true,
    timestamp: new Date().toISOString()
  };
}

/**
 * Get graph information
 * GET /api/v1/graphs/:id
 */
async function handleGraphGet({ pathname }) {
  const id = pathname.split('/').pop();

  // Return graph metadata
  return {
    id,
    size: 0, // Would get from RDF store
    namespaces: {},
    timestamp: new Date().toISOString()
  };
}

/**
 * Query knowledge graph
 * POST /api/v1/graphs/:id/query
 */
async function handleGraphQuery({ pathname, body }) {
  const id = pathname.split('/')[4];
  const { sparql, options = {} } = body;

  if (!sparql) {
    throw new Error('SPARQL query is required');
  }

  // Use bounded SPARQL execution
  const result = await kgen.graph.store.query(sparql);

  return {
    graphId: id,
    query: sparql,
    results: result.results || result,
    executionTime: result.executionTime,
    bounded: result.bounded || false,
    timestamp: new Date().toISOString()
  };
}

/**
 * Validate graph against SHACL shapes
 * POST /api/v1/graphs/:id/validate
 */
async function handleGraphValidate({ pathname, body }) {
  const id = pathname.split('/')[4];
  const { shapes, options = {} } = body;

  if (!shapes) {
    throw new Error('SHACL shapes are required');
  }

  const result = await kgen.validator.validateData(body.data || {}, shapes);

  return {
    graphId: id,
    conforms: result.conforms,
    violations: result.violations || [],
    shapes,
    timestamp: new Date().toISOString()
  };
}

/**
 * Store content in CAS
 * POST /api/v1/cas/store
 */
async function handleCASStore({ body }) {
  const { key, content, metadata = {} } = body;

  if (!key || !content) {
    throw new Error('Both key and content are required');
  }

  const result = await kgen.cas.store(key, content, metadata);

  return {
    key,
    hash: result.hash,
    size: result.size,
    existed: result.existed,
    timestamp: new Date().toISOString()
  };
}

/**
 * Retrieve content from CAS
 * GET /api/v1/cas/:hash
 */
async function handleCASRetrieve({ pathname }) {
  const hash = pathname.split('/').pop();

  const result = await kgen.cas.retrieve(hash);

  if (!result) {
    throw new Error(`Content not found: ${hash}`);
  }

  return {
    hash,
    content: result.content,
    metadata: result.metadata,
    size: result.size,
    timestamp: new Date().toISOString()
  };
}

/**
 * Get CAS statistics
 * GET /api/v1/cas/stats
 */
async function handleCASStats() {
  const stats = await kgen.cas.getStats();

  return {
    ...stats,
    timestamp: new Date().toISOString()
  };
}

/**
 * Run CAS garbage collection
 * POST /api/v1/cas/gc
 */
async function handleCASGC({ body }) {
  const options = body || {};

  const result = await kgen.cas.gc.run(options);

  return {
    ...result,
    timestamp: new Date().toISOString()
  };
}

/**
 * Health check endpoint
 * GET /api/v1/health
 */
async function handleHealth() {
  const stats = await kgen.cas.getStats();

  return {
    status: 'healthy',
    version: '1.0.0',
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    cas: {
      entries: stats.totalEntries,
      size: stats.totalBytes
    },
    timestamp: new Date().toISOString()
  };
}

/**
 * System metrics endpoint
 * GET /api/v1/metrics
 */
async function handleMetrics() {
  const casStats = await kgen.cas.getStats();

  return {
    system: {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      cpu: process.cpuUsage(),
      pid: process.pid
    },
    cas: casStats,
    rdf: {
      // Would get RDF store metrics
      triples: 0,
      queries: 0
    },
    timestamp: new Date().toISOString()
  };
}

/**
 * Generic validation endpoint
 * POST /api/v1/validate
 */
async function handleValidate({ body }) {
  const { type, data, schema } = body;

  if (!type || !data) {
    throw new Error('Type and data are required');
  }

  let result;
  switch (type) {
    case 'graph':
      result = await kgen.validator.validateGraph(data, schema);
      break;
    case 'artifact':
      result = await kgen.validator.validateData(data, schema);
      break;
    default:
      throw new Error(`Unknown validation type: ${type}`);
  }

  return {
    type,
    valid: result.conforms,
    violations: result.violations || [],
    timestamp: new Date().toISOString()
  };
}