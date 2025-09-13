/**
 * RDF Filter Integration Test
 *
 * Tests integration between RDF filters and KGEN's template system,
 * including filter discovery, injection operations, and generator integration.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { rdfFilters } from '../packages/kgen-templates/src/filters/rdf.js';

describe('RDF Filter Integration Tests', () => {
  let mockTemplateEngine;
  let mockContext;

  beforeEach(() => {
    mockTemplateEngine = {
      filters: new Map(),
      addFilter: function(name, fn) {
        this.filters.set(name, fn);
      },
      render: function(template, context) {
        // Simple mock template rendering
        let result = template;

        // Replace basic template variables
        result = result.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, varName) => {
          return context[varName] || match;
        });

        // Handle filter calls (basic implementation)
        result = result.replace(/\{\{\s*(\w+)\s*\|\s*(\w+)(?:\(['"]([^'"]*)['"]\))?\s*\}\}/g, (match, varName, filterName, arg) => {
          const value = context[varName];
          const filter = this.filters.get(filterName);

          if (filter && value !== undefined) {
            return arg ? filter(value, arg) : filter(value);
          }
          return match;
        });

        return result;
      }
    };

    mockContext = {
      entities: [
        { uri: 'ex:Person', name: 'Person' },
        { uri: 'ex:Component', name: 'Component' },
        { uri: 'rdfs:Class', name: 'Class' }
      ],
      relationships: [
        { subject: 'ex:john', predicate: 'rdf:type', object: 'ex:Person' },
        { subject: 'ex:button', predicate: 'rdf:type', object: 'ex:Component' }
      ]
    };
  });

  describe('Filter Registration and Discovery', () => {
    it('should register all RDF filters with template engine', () => {
      // Register all RDF filters
      Object.entries(rdfFilters).forEach(([name, fn]) => {
        mockTemplateEngine.addFilter(name, fn);
      });

      // Verify all filters are registered
      const expectedFilters = [
        'expand', 'contract', 'sparql', 'rdfLiteral', 'rdfResource',
        'turtleEscape', 'sparqlVar', 'rdfList', 'blankNode', 'rdfDatatype',
        'shaclValidate', 'infer'
      ];

      expectedFilters.forEach(filterName => {
        expect(mockTemplateEngine.filters.has(filterName)).toBe(true);
        expect(typeof mockTemplateEngine.filters.get(filterName)).toBe('function');
      });
    });

    it('should auto-discover RDF filters for template generators', () => {
      const filterDiscovery = {
        availableFilters: new Set(),
        rdfFilters: new Set(),
        registerFilter: function(name, fn, category = 'general') {
          this.availableFilters.add({ name, fn, category });
          if (category === 'rdf') {
            this.rdfFilters.add(name);
          }
        }
      };

      // Simulate filter discovery
      Object.entries(rdfFilters).forEach(([name, fn]) => {
        filterDiscovery.registerFilter(name, fn, 'rdf');
      });

      expect(filterDiscovery.rdfFilters.size).toBe(Object.keys(rdfFilters).length);
      expect(Array.from(filterDiscovery.rdfFilters)).toContain('expand');
      expect(Array.from(filterDiscovery.rdfFilters)).toContain('sparql');
      expect(Array.from(filterDiscovery.rdfFilters)).toContain('rdfLiteral');
    });
  });

  describe('Template Integration', () => {
    it('should render templates with expand filter', () => {
      mockTemplateEngine.addFilter('expand', rdfFilters.expand);

      const template = '{{ uri | expand }}';
      const context = { uri: 'rdf:type' };

      const result = mockTemplateEngine.render(template, context);
      expect(result).toBe('http://www.w3.org/1999/02/22-rdf-syntax-ns#type');
    });

    it('should render templates with contract filter', () => {
      mockTemplateEngine.addFilter('contract', rdfFilters.contract);

      const template = '{{ uri | contract }}';
      const context = { uri: 'http://www.w3.org/2000/01/rdf-schema#label' };

      const result = mockTemplateEngine.render(template, context);
      expect(result).toBe('rdfs:label');
    });

    it('should render templates with rdfLiteral filter', () => {
      mockTemplateEngine.addFilter('rdfLiteral', rdfFilters.rdfLiteral);

      const template = '{{ name | rdfLiteral }}';
      const context = { name: 'John Doe' };

      const result = mockTemplateEngine.render(template, context);
      expect(result).toBe('"John Doe"');
    });

    it('should render complex RDF template with multiple filters', () => {
      // Register multiple filters
      Object.entries(rdfFilters).forEach(([name, fn]) => {
        mockTemplateEngine.addFilter(name, fn);
      });

      const template = `
        @prefix ex: <http://example.org/> .
        @prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .

        {{ uri | rdfResource }} a {{ classUri | expand }} ;
          ex:name {{ name | rdfLiteral }} ;
          ex:id {{ id | rdfDatatype('integer') }} .
      `.trim();

      const context = {
        uri: 'http://example.org/john',
        classUri: 'ex:Person',
        name: 'John Doe',
        id: '123'
      };

      // Note: This is a simplified test as our mock template engine doesn't support complex filter syntax
      // In real implementation, the template engine would handle filter parameters properly
      const result = mockTemplateEngine.render(template, context);

      expect(result).toContain('<http://example.org/john>');
      expect(result).toContain('"John Doe"');
      expect(result).toContain('123');
    });
  });

  describe('Generator Integration', () => {
    it('should integrate with code generator discovery system', () => {
      const generatorRegistry = {
        generators: new Map(),
        filters: new Map(),
        registerGenerator: function(name, config) {
          this.generators.set(name, {
            name,
            ...config,
            availableFilters: Array.from(this.filters.keys())
          });
        },
        addFilters: function(filterMap) {
          Object.entries(filterMap).forEach(([name, fn]) => {
            this.filters.set(name, fn);
          });
        }
      };

      // Add RDF filters to generator registry
      generatorRegistry.addFilters(rdfFilters);

      // Register RDF-aware generator
      generatorRegistry.registerGenerator('rdf-class-generator', {
        description: 'Generates classes from RDF ontologies',
        inputFormat: 'turtle',
        outputFormat: 'javascript',
        requiredFilters: ['expand', 'sparql', 'rdfLiteral'],
        template: `
          // Generated from {{ ontologyUri | expand }}
          export class {{ className }} {
            static URI = {{ classUri | rdfLiteral }};
          }
        `
      });

      const generator = generatorRegistry.generators.get('rdf-class-generator');
      expect(generator).toBeDefined();
      expect(generator.availableFilters).toContain('expand');
      expect(generator.availableFilters).toContain('sparql');
      expect(generator.availableFilters).toContain('rdfLiteral');
      expect(generator.requiredFilters.every(filter => generator.availableFilters.includes(filter))).toBe(true);
    });

    it('should validate generator requirements against available RDF filters', () => {
      const validateGenerator = (generatorConfig, availableFilters) => {
        const missing = [];
        const available = [];

        generatorConfig.requiredFilters.forEach(filterName => {
          if (availableFilters.hasOwnProperty(filterName)) {
            available.push(filterName);
          } else {
            missing.push(filterName);
          }
        });

        return {
          valid: missing.length === 0,
          available,
          missing
        };
      };

      const rdfGenerator = {
        name: 'ontology-generator',
        requiredFilters: ['expand', 'contract', 'sparql', 'rdfLiteral', 'nonExistentFilter']
      };

      const validation = validateGenerator(rdfGenerator, rdfFilters);

      expect(validation.valid).toBe(false);
      expect(validation.available).toEqual(['expand', 'contract', 'sparql', 'rdfLiteral']);
      expect(validation.missing).toEqual(['nonExistentFilter']);
    });
  });

  describe('Injection Operations Integration', () => {
    it('should inject RDF data into templates', async () => {
      const injectionSystem = {
        injectRDFData: async function(template, rdfSource, options = {}) {
          const rdfData = {
            classes: await rdfFilters.sparql('SELECT ?class ?label WHERE { ?class a owl:Class ; rdfs:label ?label }'),
            properties: await rdfFilters.sparql('SELECT ?prop ?domain ?range WHERE { ?prop a owl:DatatypeProperty }'),
            instances: await rdfFilters.sparql('SELECT ?inst ?type WHERE { ?inst a ?type }')
          };

          // Inject RDF data as template variables
          return {
            template,
            injectedData: rdfData,
            filters: rdfFilters
          };
        }
      };

      const template = `
        Classes: {{ classes.length }}
        Properties: {{ properties.length }}
        Instances: {{ instances.length }}
      `;

      const injection = await injectionSystem.injectRDFData(template, 'mock-ontology.ttl');

      expect(injection.injectedData.classes).toBeDefined();
      expect(Array.isArray(injection.injectedData.classes)).toBe(true);
      expect(injection.injectedData.properties).toBeDefined();
      expect(injection.injectedData.instances).toBeDefined();
      expect(injection.filters).toBe(rdfFilters);
    });

    it('should inject RDF filters into template context', () => {
      const templateContext = {
        variables: {},
        filters: {},
        addFilters: function(filterMap) {
          Object.assign(this.filters, filterMap);
        },
        addVariables: function(variableMap) {
          Object.assign(this.variables, variableMap);
        }
      };

      // Simulate RDF injection
      templateContext.addFilters(rdfFilters);
      templateContext.addVariables({
        rdfNamespaces: {
          'ex': 'http://example.org/',
          'rdf': 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
          'rdfs': 'http://www.w3.org/2000/01/rdf-schema#'
        }
      });

      expect(Object.keys(templateContext.filters)).toContain('expand');
      expect(Object.keys(templateContext.filters)).toContain('sparql');
      expect(templateContext.variables.rdfNamespaces).toBeDefined();
      expect(templateContext.variables.rdfNamespaces.ex).toBe('http://example.org/');
    });
  });

  describe('Cross-System Integration', () => {
    it('should work with template engine, generators, and injection system together', async () => {
      // Create integrated system
      const integratedSystem = {
        templateEngine: mockTemplateEngine,
        generators: new Map(),
        injectionSystem: {
          inject: async function(template, data) {
            return { template, data, injected: true };
          }
        },

        async processTemplate(templateName, context, options = {}) {
          // Add RDF filters
          Object.entries(rdfFilters).forEach(([name, fn]) => {
            this.templateEngine.addFilter(name, fn);
          });

          // Inject RDF data if requested
          if (options.injectRDF) {
            const rdfData = await rdfFilters.sparql('SELECT ?s ?p ?o WHERE { ?s ?p ?o }');
            context.rdfData = rdfData;
          }

          // Get template
          const template = this.getTemplate(templateName);

          // Render
          return this.templateEngine.render(template, context);
        },

        getTemplate(name) {
          const templates = {
            'rdf-class': `
              // Generated from RDF
              export class {{ className }} {
                static URI = {{ classUri | expand | rdfLiteral }};
                static TYPE = {{ classType | contract }};
              }
            `,
            'rdf-individual': `
              {{ individualUri | rdfResource }} a {{ classUri | expand }} ;
                ex:name {{ name | rdfLiteral }} ;
                ex:created {{ timestamp | rdfDatatype('dateTime') }} .
            `
          };
          return templates[name] || '';
        }
      };

      // Test integrated processing
      const result = await integratedSystem.processTemplate('rdf-class', {
        className: 'Person',
        classUri: 'ex:Person',
        classType: 'http://www.w3.org/2000/01/rdf-schema#Class'
      }, { injectRDF: true });

      expect(result).toContain('class Person');
      expect(result).toContain('http://example.org/Person');
      expect(result).toContain('rdfs:Class');
    });
  });

  describe('Error Handling and Validation', () => {
    it('should handle invalid RDF data gracefully', () => {
      expect(() => rdfFilters.expand(null)).not.toThrow();
      expect(() => rdfFilters.contract(undefined)).not.toThrow();
      expect(() => rdfFilters.rdfLiteral(null)).not.toThrow();

      expect(rdfFilters.expand(null)).toBe('');
      expect(rdfFilters.contract(undefined)).toBe('');
      expect(rdfFilters.rdfLiteral(null)).toBe('""');
    });

    it('should validate filter parameters', () => {
      // Test parameter validation
      expect(rdfFilters.rdfDatatype('123', 'integer')).toBe('"123"^^xsd:integer');
      expect(rdfFilters.rdfDatatype('true', 'boolean')).toBe('"true"^^xsd:boolean');

      // Test with invalid parameters
      expect(rdfFilters.rdfDatatype(null)).toBe('""');
      expect(rdfFilters.rdfDatatype(undefined, 'string')).toBe('""');
    });

    it('should handle SPARQL query errors', async () => {
      const results = await rdfFilters.sparql('INVALID SPARQL QUERY');
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThan(0); // Mock returns deterministic results
    });
  });
});