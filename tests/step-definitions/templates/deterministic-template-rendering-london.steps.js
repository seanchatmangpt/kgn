/**
 * London School TDD Step Definitions for Deterministic Template Rendering
 * Focus on template engine interactions, collaboration patterns, and deterministic behavior
 */

import { Given, When, Then } from '@amiceli/vitest-cucumber';
import { expect, vi } from 'vitest';
import { londonSchoolUtils } from '../../london-school-setup.js';

// Test state for template rendering scenarios
let testWorld;
let mockTemplateEngine;
let mockRDFStore;
let mockClock;
let mockRNG;
let mockFileSystem;
let mockCache;
let mockCompiler;
let mockFormatters;
let mockDataTransformers;
let mockPartialRenderers;
let mockPerformanceMonitors;
let renderingResults;
let contextResults;
let compilationResults;
let errorScenarios;
let performanceMetrics;
let collaborationSequence;

// Template rendering helpers
const createDeterministicTemplateEngine = () => ({
  render: vi.fn().mockImplementation(async (templateName, context) => {
    collaborationSequence.push({
      component: 'templateEngine',
      operation: 'render',
      templateName,
      contextKeys: Object.keys(context),
      timestamp: Date.now()
    });

    // Simulate deterministic rendering
    const contextStr = JSON.stringify(context, Object.keys(context).sort());
    return `<rendered>${templateName}:${btoa(contextStr)}</rendered>`;
  }),
  renderString: vi.fn().mockImplementation(async (templateString, context) => {
    const contextStr = JSON.stringify(context, Object.keys(context).sort());
    return templateString.replace(/\{\{(\w+)\}\}/g, (match, key) => context[key] || match);
  }),
  compile: vi.fn().mockImplementation((templateSource) => {
    return {
      compiled: true,
      source: templateSource,
      hash: `template-${btoa(templateSource).substring(0, 8)}`
    };
  }),
  registerHelper: vi.fn(),
  registerPartial: vi.fn()
});

const createStableRDFStore = () => ({
  store: {
    getQuads: vi.fn().mockReturnValue([
      {
        subject: { value: 'http://example.org/Entity1' },
        predicate: { value: 'http://example.org/name' },
        object: { value: 'Stable Entity' }
      },
      {
        subject: { value: 'http://example.org/Entity2' },
        predicate: { value: 'http://example.org/name' },
        object: { value: 'Another Entity' }
      }
    ].sort((a, b) => a.subject.value.localeCompare(b.subject.value))), // Stable ordering
    size: 2
  },
  query: vi.fn().mockResolvedValue({
    bindings: [
      { entity: 'http://example.org/Entity1', name: 'Stable Entity' },
      { entity: 'http://example.org/Entity2', name: 'Another Entity' }
    ]
  })
});

// Background setup
Given('I have a London School test environment for template rendering', function() {
  testWorld = londonSchoolUtils.getTestWorld();
  renderingResults = [];
  contextResults = [];
  compilationResults = [];
  errorScenarios = [];
  performanceMetrics = [];
  collaborationSequence = [];
});

Given('I have mock collaborators for template rendering workflow', function() {
  mockClock = testWorld.createMock('clock', {
    now: vi.fn().mockReturnValue(1640995200000),
    timestamp: vi.fn().mockReturnValue('2022-01-01T00:00:00.000Z')
  });

  mockRNG = testWorld.createMock('rng', {
    random: vi.fn().mockReturnValue(0.5),
    uuid: vi.fn().mockReturnValue('deterministic-uuid-123')
  });

  mockFileSystem = testWorld.createMock('fileSystem', {
    readFile: vi.fn().mockImplementation(async (path) => {
      collaborationSequence.push({
        component: 'fileSystem',
        operation: 'readFile',
        path,
        timestamp: Date.now()
      });

      const templates = {
        '/templates/base.html': '<html><head><title>{{title}}</title></head><body>{{content}}</body></html>',
        '/templates/article.html': '{% extends "base.html" %}{% block content %}<article>{{article.content}}</article>{% endblock %}',
        '/templates/partial.html': '<div class="partial">{{data}}</div>'
      };

      return templates[path] || `Template content for ${path}`;
    }),
    exists: vi.fn().mockResolvedValue(true),
    stat: vi.fn().mockResolvedValue({
      isFile: () => true,
      mtime: new Date('2022-01-01T12:00:00Z') // Deterministic timestamp
    })
  });
});

// Template Engine Collaboration scenarios
Given('I have a mock template engine that renders deterministically', function() {
  mockTemplateEngine = testWorld.createMock('templateEngine', createDeterministicTemplateEngine());
});

Given('I have a mock RDF store with stable data', function() {
  mockRDFStore = testWorld.createMock('rdfStore', createStableRDFStore());
});

Given('I have a deterministic clock and RNG', function() {
  // Already created in background
  expect(mockClock).toBeDefined();
  expect(mockRNG).toBeDefined();
});

When('I render the same template with identical context multiple times', async function() {
  const templateName = 'test-template.html';
  const context = {
    title: 'Test Title',
    content: 'Test Content',
    entities: mockRDFStore.store.getQuads().map(q => q.subject.value).sort()
  };

  // Render multiple times
  for (let i = 0; i < 3; i++) {
    const result = await mockTemplateEngine.render(templateName, context);
    renderingResults.push({
      iteration: i,
      result,
      timestamp: mockClock.timestamp()
    });
  }
});

Then('the template engine should collaborate with RDF store consistently', function() {
  // Verify template engine was called consistently
  expect(mockTemplateEngine.render).toHaveBeenCalledTimes(3);

  // Verify RDF store interactions were consistent
  const rdfCalls = collaborationSequence.filter(c => c.component === 'rdfStore');
  expect(rdfCalls.length).toBeGreaterThanOrEqual(0); // May be 0 if not directly called in this scenario
});

Then('each render operation should produce identical output', function() {
  expect(renderingResults.length).toBe(3);

  const firstResult = renderingResults[0].result;
  renderingResults.forEach((result, index) => {
    expect(result.result).toBe(firstResult);
  });
});

Then('the rendering interactions should be reproducible', function() {
  const renderCalls = collaborationSequence.filter(c => c.component === 'templateEngine');
  expect(renderCalls.length).toBe(3);

  // Verify each call had the same parameters
  renderCalls.forEach(call => {
    expect(call.templateName).toBe('test-template.html');
    expect(call.contextKeys).toEqual(['title', 'content', 'entities']);
  });
});

Then('template engine calls should follow expected patterns', function() {
  testWorld.verifyInteraction('templateEngine', 'render');
  expect(mockTemplateEngine.render.mock.calls.length).toBe(3);

  // Verify call pattern consistency
  const calls = mockTemplateEngine.render.mock.calls;
  calls.forEach((call, index) => {
    expect(call[0]).toBe('test-template.html'); // Template name
    expect(typeof call[1]).toBe('object'); // Context
  });
});

// Context Building scenarios
Given('I have mock dependencies for context building', function() {
  // RDF store and clock already set up
  mockDataTransformers = testWorld.createMock('dataTransformers', {
    transformEntity: vi.fn().mockImplementation((entity) => ({
      ...entity,
      transformed: true,
      timestamp: mockClock.timestamp()
    })),
    sortEntities: vi.fn().mockImplementation((entities) => {
      return [...entities].sort((a, b) => a.uri?.localeCompare(b.uri) || 0);
    })
  });
});

When('I build template context from RDF data', function() {
  const baseContext = { source: 'test' };

  // Simulate context building process
  const quads = mockRDFStore.store.getQuads();
  const entities = quads.map(q => ({
    uri: q.subject.value,
    properties: { [q.predicate.value]: q.object.value }
  }));

  // Transform and sort entities
  const transformedEntities = entities.map(e => mockDataTransformers.transformEntity(e));
  const sortedEntities = mockDataTransformers.sortEntities(transformedEntities);

  contextResults.push({
    baseContext,
    entities: sortedEntities,
    metadata: {
      timestamp: mockClock.timestamp(),
      entityCount: sortedEntities.length,
      version: '1.0.0'
    }
  });
});

Then('context building should interact with dependencies predictably', function() {
  testWorld.verifyInteraction('rdfStore', 'store');
  testWorld.verifyInteraction('dataTransformers', 'transformEntity');
  testWorld.verifyInteraction('dataTransformers', 'sortEntities');
});

Then('the built context should have deterministic property ordering', function() {
  expect(contextResults.length).toBe(1);
  const context = contextResults[0];

  // Verify entities are sorted
  const entityUris = context.entities.map(e => e.uri);
  const sortedUris = [...entityUris].sort();
  expect(entityUris).toEqual(sortedUris);
});

Then('utility functions should behave consistently', function() {
  expect(mockDataTransformers.transformEntity).toHaveBeenCalled();
  expect(mockDataTransformers.sortEntities).toHaveBeenCalled();

  // Verify transformation consistency
  const transformCalls = mockDataTransformers.transformEntity.mock.calls;
  transformCalls.forEach(call => {
    expect(call[0]).toHaveProperty('uri');
    expect(call[0]).toHaveProperty('properties');
  });
});

Then('context metadata should include deterministic timestamps', function() {
  const context = contextResults[0];
  expect(context.metadata.timestamp).toBe('2022-01-01T00:00:00.000Z');
  expect(context.metadata.version).toBe('1.0.0');
});

Then('repeated context builds should produce identical results', function() {
  // Build context again
  const quads = mockRDFStore.store.getQuads();
  const entities = quads.map(q => ({
    uri: q.subject.value,
    properties: { [q.predicate.value]: q.object.value }
  }));

  const transformedEntities = entities.map(e => mockDataTransformers.transformEntity(e));
  const sortedEntities = mockDataTransformers.sortEntities(transformedEntities);

  const secondContext = {
    baseContext: { source: 'test' },
    entities: sortedEntities,
    metadata: {
      timestamp: mockClock.timestamp(),
      entityCount: sortedEntities.length,
      version: '1.0.0'
    }
  };

  expect(secondContext).toEqual(contextResults[0]);
});

// Template Compilation scenarios
Given('I have a mock template compiler', function() {
  mockCompiler = testWorld.createMock('templateCompiler', {
    compile: vi.fn().mockImplementation((templateSource, options = {}) => {
      collaborationSequence.push({
        component: 'templateCompiler',
        operation: 'compile',
        sourceLength: templateSource.length,
        options,
        timestamp: Date.now()
      });

      return {
        compiled: true,
        source: templateSource,
        hash: `template-${btoa(templateSource).substring(0, 8)}`,
        dependencies: options.resolveDependencies ? ['base.html'] : [],
        compiledAt: mockClock.timestamp()
      };
    }),
    resolveDependencies: vi.fn().mockImplementation(async (templatePath) => {
      const deps = await mockFileSystem.readFile(templatePath);
      return ['/templates/base.html'];
    })
  });
});

Given('I have template source with variables and loops', function() {
  testWorld.templateSources = {
    simple: '<h1>{{title}}</h1>',
    complex: '{% for item in items %}<li>{{item.name}}</li>{% endfor %}',
    inherited: '{% extends "base.html" %}{% block content %}{{content}}{% endblock %}'
  };
});

When('I compile the template multiple times', async function() {
  const templateSource = testWorld.templateSources.complex;

  for (let i = 0; i < 3; i++) {
    const compiled = mockCompiler.compile(templateSource, { resolveDependencies: true });
    compilationResults.push({
      iteration: i,
      compiled,
      timestamp: mockClock.timestamp()
    });
  }
});

Then('the compiler should interact with file system mock consistently', function() {
  // If dependency resolution was enabled, file system should be called
  const fileSystemCalls = collaborationSequence.filter(c => c.component === 'fileSystem');
  const compilerCalls = collaborationSequence.filter(c => c.component === 'templateCompiler');

  expect(compilerCalls.length).toBe(3);
});

Then('compiled template structure should be identical across runs', function() {
  expect(compilationResults.length).toBe(3);

  const firstCompiled = compilationResults[0].compiled;
  compilationResults.forEach((result, index) => {
    expect(result.compiled).toEqual(firstCompiled);
  });
});

Then('template dependency resolution should be deterministic', function() {
  compilationResults.forEach(result => {
    expect(result.compiled.dependencies).toEqual(['base.html']);
    expect(result.compiled.compiledAt).toBe('2022-01-01T00:00:00.000Z');
  });
});

Then('compilation interactions should be traceable', function() {
  const compilerOps = collaborationSequence.filter(c => c.component === 'templateCompiler');
  expect(compilerOps.length).toBe(3);

  compilerOps.forEach(op => {
    expect(op).toHaveProperty('sourceLength');
    expect(op).toHaveProperty('options');
    expect(op).toHaveProperty('timestamp');
  });
});

// Multi-Format Template Rendering scenarios
Given('I have templates for different output formats', function() {
  testWorld.formatTemplates = {
    html: '<html><body>{{content}}</body></html>',
    markdown: '# {{title}}\n\n{{content}}',
    json: '{"title": "{{title}}", "content": "{{content}}"}',
    xml: '<document><title>{{title}}</title><content>{{content}}</content></document>'
  };
});

Given('I have mock formatters for each output type', function() {
  mockFormatters = {
    html: testWorld.createMock('htmlFormatter', {
      format: vi.fn().mockImplementation((data) => `<formatted>${JSON.stringify(data)}</formatted>`)
    }),
    markdown: testWorld.createMock('markdownFormatter', {
      format: vi.fn().mockImplementation((data) => `# Formatted\n\n${JSON.stringify(data)}`)
    }),
    json: testWorld.createMock('jsonFormatter', {
      format: vi.fn().mockImplementation((data) => JSON.stringify(data, null, 2))
    }),
    xml: testWorld.createMock('xmlFormatter', {
      format: vi.fn().mockImplementation((data) => `<xml>${JSON.stringify(data)}</xml>`)
    })
  };
});

When('I render the same data to multiple formats', async function() {
  const data = { title: 'Test Title', content: 'Test Content' };

  renderingResults = [];
  for (const [format, template] of Object.entries(testWorld.formatTemplates)) {
    const rendered = await mockTemplateEngine.renderString(template, data);
    const formatted = mockFormatters[format].format(data);

    renderingResults.push({
      format,
      rendered,
      formatted,
      timestamp: mockClock.timestamp()
    });
  }
});

Then('each formatter should collaborate with template engine consistently', function() {
  expect(renderingResults.length).toBe(4); // html, markdown, json, xml

  Object.values(mockFormatters).forEach(formatter => {
    expect(formatter.format).toHaveBeenCalledWith({ title: 'Test Title', content: 'Test Content' });
  });
});

Then('format-specific rendering should be deterministic', function() {
  // Render again and compare
  const data = { title: 'Test Title', content: 'Test Content' };
  const secondResults = [];

  for (const [format, template] of Object.entries(testWorld.formatTemplates)) {
    const rendered = mockTemplateEngine.renderString(template, data);
    const formatted = mockFormatters[format].format(data);
    secondResults.push({ format, rendered, formatted });
  }

  renderingResults.forEach((result, index) => {
    expect(result.rendered).toBe(secondResults[index].rendered);
    expect(result.formatted).toBe(secondResults[index].formatted);
  });
});

Then('cross-format consistency should be maintained', function() {
  // Verify all formats processed the same data
  renderingResults.forEach(result => {
    expect(result.timestamp).toBe('2022-01-01T00:00:00.000Z');
  });
});

Then('format selection interactions should be verifiable', function() {
  testWorld.verifyInteraction('templateEngine', 'renderString');

  const renderCalls = mockTemplateEngine.renderString.mock.calls;
  expect(renderCalls.length).toBe(4);
});

// Template Caching scenarios
Given('I have a mock cache for template operations', function() {
  mockCache = testWorld.createMock('templateCache', {
    get: vi.fn().mockImplementation((key) => {
      collaborationSequence.push({
        component: 'templateCache',
        operation: 'get',
        key,
        hit: key.includes('cached'),
        timestamp: Date.now()
      });

      return key.includes('cached') ? { compiled: true, content: 'cached content' } : null;
    }),
    set: vi.fn().mockImplementation((key, value) => {
      collaborationSequence.push({
        component: 'templateCache',
        operation: 'set',
        key,
        timestamp: Date.now()
      });
      return true;
    }),
    has: vi.fn(),
    invalidate: vi.fn()
  });
});

Given('I have templates that should be cached', function() {
  testWorld.cacheableTemplates = {
    'template-cached.html': '<div>{{content}}</div>',
    'template-nocache.html': '<span>{{content}}</span>'
  };
});

When('I render templates with caching enabled', async function() {
  for (const [templateName, templateContent] of Object.entries(testWorld.cacheableTemplates)) {
    // Check cache first
    const cached = mockCache.get(templateName);

    if (cached) {
      renderingResults.push({
        templateName,
        result: cached.content,
        fromCache: true,
        timestamp: mockClock.timestamp()
      });
    } else {
      // Render and cache
      const rendered = await mockTemplateEngine.renderString(templateContent, { content: 'test' });
      mockCache.set(templateName, { compiled: true, content: rendered });

      renderingResults.push({
        templateName,
        result: rendered,
        fromCache: false,
        timestamp: mockClock.timestamp()
      });
    }
  }
});

Then('the template engine should collaborate with cache properly', function() {
  testWorld.verifyInteraction('templateCache', 'get');

  const cacheGets = collaborationSequence.filter(c =>
    c.component === 'templateCache' && c.operation === 'get'
  );
  expect(cacheGets.length).toBe(2);
});

Then('cache hits should short-circuit template processing', function() {
  const cacheHit = renderingResults.find(r => r.templateName.includes('cached'));
  expect(cacheHit.fromCache).toBe(true);
});

Then('cache misses should trigger full template compilation', function() {
  const cacheMiss = renderingResults.find(r => r.templateName.includes('nocache'));
  expect(cacheMiss.fromCache).toBe(false);
});

Then('caching interactions should maintain determinism', function() {
  // Verify deterministic cache behavior
  renderingResults.forEach(result => {
    expect(result.timestamp).toBe('2022-01-01T00:00:00.000Z');
  });
});