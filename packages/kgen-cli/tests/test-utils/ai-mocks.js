/**
 * AI Testing Utilities
 * 
 * Mock providers and test helpers for deterministic AI testing
 * Based on AI SDK testing patterns
 */

import canonicalize from 'canonicalize';

/**
 * Create a mock LLM provider for testing
 * @param {object} responses - Mock response configuration
 * @returns {object} Mock language model
 */
export function createMockProvider(responses = {}) {
  const defaultResponses = {
    // Default transpilation response
    transpile: `@prefix ex: <http://example.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:record-001 a ex:DataRecord ;
  ex:field1 "value1" ;
  ex:field2 "42"^^xsd:integer ;
  ex:processed "2024-01-15"^^xsd:date .`,
    
    // Default mapping generation
    mapping: `CONSTRUCT {
  ?record a ex:DataRecord ;
    ex:field1 ?field1 ;
    ex:field2 ?field2 .
}
WHERE {
  BIND(URI(CONCAT("ex:record-", ?id)) AS ?record)
}`,
    
    // Default validation response
    validation: JSON.stringify({
      valid: true,
      violations: [],
      warnings: []
    }),
    
    ...responses
  };

  // Create a simple mock language model without external dependencies
  const mockModel = {
    model: 'qwen3-coder:30b',
    temperature: 0,
    generateText: async function({ prompt }) {
      // Determine response type based on prompt content
      let responseText = defaultResponses.transpile;

      if (prompt.includes('SPARQL') || prompt.includes('CONSTRUCT')) {
        responseText = defaultResponses.mapping;
      } else if (prompt.includes('validate') || prompt.includes('SHACL')) {
        responseText = defaultResponses.validation;
      } else if (prompt.includes('transpile') || prompt.includes('Turtle')) {
        responseText = defaultResponses.transpile;
      }

      // Support custom responses by prompt matching
      for (const [key, value] of Object.entries(responses)) {
        if (prompt.includes(key)) {
          responseText = value;
          break;
        }
      }

      return {
        text: responseText,
        usage: {
          promptTokens: 100,
          completionTokens: 50,
          totalTokens: 150
        },
        finishReason: 'stop'
      };
    },
    streamText: async function* ({ prompt }) {
      // Stream the response for testing streaming behavior
      const response = await this.generateText({ prompt });
      const chunks = response.text.match(/.{1,10}/g) || [];

      for (const chunk of chunks) {
        yield {
          type: 'text-delta',
          textDelta: chunk
        };
      }

      yield {
        type: 'finish',
        finishReason: 'stop',
        usage: response.usage
      };
    },
    // Simple callable interface
    __call: async function(prompt) {
      const result = await this.generateText({ prompt });
      return result.text;
    }
  };

  return mockModel;
}

/**
 * Create deterministic test data
 * @param {string} type - Data type (csv, json, excel)
 * @returns {object} Test data
 */
export function createTestData(type = 'json') {
  const baseData = [
    { id: '001', name: 'Alice', age: 30, department: 'Engineering' },
    { id: '002', name: 'Bob', age: 25, department: 'Sales' },
    { id: '003', name: 'Charlie', age: 35, department: 'Marketing' }
  ];
  
  switch (type) {
    case 'csv':
      return 'id,name,age,department\n' +
        baseData.map(r => `${r.id},${r.name},${r.age},${r.department}`).join('\n');
    
    case 'json':
      return canonicalize(baseData);
    
    case 'excel':
      // Return buffer representation for Excel
      return {
        sheets: {
          Sheet1: {
            headers: ['id', 'name', 'age', 'department'],
            rows: baseData
          }
        }
      };
    
    default:
      return baseData;
  }
}

/**
 * Create a mock Ollama provider specifically
 * @param {object} config - Configuration options
 * @returns {object} Mock Ollama provider
 */
export function createMockOllama(config = {}) {
  const {
    model = 'qwen3-coder:30b',
    temperature = 0,
    responses = {}
  } = config;
  
  return {
    // Mock the ollama function signature
    __call: (modelName, options = {}) => {
      if (modelName !== model) {
        throw new Error(`Model ${modelName} not available. Using ${model}`);
      }
      
      return createMockProvider(responses);
    },
    
    // Mock model availability check
    isAvailable: async () => true,
    
    // Mock model listing
    listModels: async () => [
      { name: model, size: '30B', modified: new Date().toISOString() }
    ],
    
    // Mock model pulling
    pullModel: async (modelName) => {
      if (modelName !== model) {
        throw new Error(`Cannot pull ${modelName}`);
      }
      return { success: true };
    }
  };
}

/**
 * Create mock ingestion manifest
 * @param {object} overrides - Override default values
 * @returns {object} Ingestion manifest
 */
export function createMockManifest(overrides = {}) {
  return {
    apiVersion: 'kpack/ingest-v1',
    name: 'test-ingestion',
    version: '1.0.0',
    description: 'Test ingestion pipeline',
    
    adapters: {
      csv: {
        delimiter: ',',
        headers: true,
        encoding: 'utf8'
      }
    },
    
    mapping: {
      ontology: './test-ontology.ttl',
      model: 'qwen3-coder:30b',
      temperature: 0,
      query: null // Will be generated
    },
    
    validation: {
      shapes: './test-shapes.shacl.ttl',
      severity: 'Violation',
      quarantine: true
    },
    
    pipeline: {
      stages: [
        { name: 'adapt', type: 'adapt' },
        { name: 'transpile', type: 'transpile' },
        { name: 'validate', type: 'validate' }
      ],
      deterministic: true,
      gitAnchor: false // Disabled for testing
    },
    
    output: {
      directory: './test-output',
      format: 'kpack',
      compress: false
    },
    
    ...overrides
  };
}

/**
 * Verify deterministic output
 * @param {string} output1 - First output
 * @param {string} output2 - Second output
 * @returns {boolean} True if outputs are identical
 */
export function verifyDeterministic(output1, output2) {
  // Canonicalize both outputs
  const canonical1 = typeof output1 === 'string' ? output1 : canonicalize(output1);
  const canonical2 = typeof output2 === 'string' ? output2 : canonicalize(output2);
  
  return canonical1 === canonical2;
}

/**
 * Create mock SHACL shapes for testing
 * @returns {string} SHACL shapes in Turtle format
 */
export function createMockShapes() {
  return `@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:DataRecordShape a sh:NodeShape ;
  sh:targetClass ex:DataRecord ;
  sh:property [
    sh:path ex:field1 ;
    sh:datatype xsd:string ;
    sh:minCount 1
  ] ;
  sh:property [
    sh:path ex:field2 ;
    sh:datatype xsd:integer ;
    sh:minInclusive 0
  ] .`;
}

/**
 * Create mock ontology for testing
 * @returns {string} Ontology in Turtle format
 */
export function createMockOntology() {
  return `@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix ex: <http://example.org/> .

ex:DataRecord a owl:Class ;
  rdfs:label "Data Record" ;
  rdfs:comment "A record of data from ingestion" .

ex:field1 a owl:DatatypeProperty ;
  rdfs:domain ex:DataRecord ;
  rdfs:range xsd:string .

ex:field2 a owl:DatatypeProperty ;
  rdfs:domain ex:DataRecord ;
  rdfs:range xsd:integer .`;
}

export default {
  createMockProvider,
  createMockOllama,
  createTestData,
  createMockManifest,
  verifyDeterministic,
  createMockShapes,
  createMockOntology
};