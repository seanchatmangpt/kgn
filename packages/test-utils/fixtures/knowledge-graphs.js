/**
 * Knowledge Graph Test Fixtures
 * 
 * Standardized RDF/Turtle fixtures for testing ontology-driven development
 */

export const SAMPLE_KNOWLEDGE_GRAPHS = {
  emptyGraph: {
    "@context": {
      "rdfs": "http://www.w3.org/2000/01/rdf-schema#",
      "owl": "http://www.w3.org/2002/07/owl#",
      "kgen": "http://example.org/kgen#"
    },
    "@graph": []
  },

  basicProject: {
    "@context": {
      "rdfs": "http://www.w3.org/2000/01/rdf-schema#",
      "dct": "http://purl.org/dc/terms/",
      "kgen": "http://example.org/kgen#"
    },
    "@graph": [
      {
        "@id": "kgen:TestProject",
        "@type": "kgen:Project",
        "dct:title": "Test Project",
        "dct:description": "A test project for KGEN",
        "kgen:hasArtifact": {
          "@id": "kgen:TestArtifact"
        }
      },
      {
        "@id": "kgen:TestArtifact",
        "@type": "kgen:Artifact",
        "dct:title": "Test Artifact",
        "kgen:outputPath": "generated/test.txt"
      }
    ]
  },

  cliProject: {
    "@context": {
      "rdfs": "http://www.w3.org/2000/01/rdf-schema#",
      "dct": "http://purl.org/dc/terms/",
      "kgen": "http://example.org/kgen#",
      "cli": "http://example.org/kgen/cli#"
    },
    "@graph": [
      {
        "@id": "cli:TestCommand",
        "@type": "cli:Command",
        "dct:title": "test",
        "dct:description": "Test command for KGEN CLI",
        "cli:hasSubcommand": [
          { "@id": "cli:TestRunSubcommand" },
          { "@id": "cli:TestValidateSubcommand" }
        ]
      },
      {
        "@id": "cli:TestRunSubcommand",
        "@type": "cli:Subcommand",
        "dct:title": "run",
        "dct:description": "Run test scenarios"
      },
      {
        "@id": "cli:TestValidateSubcommand",
        "@type": "cli:Subcommand",
        "dct:title": "validate",
        "dct:description": "Validate test configuration"
      }
    ]
  },

  complexProject: {
    "@context": {
      "rdfs": "http://www.w3.org/2000/01/rdf-schema#",
      "dct": "http://purl.org/dc/terms/",
      "kgen": "http://example.org/kgen#",
      "prov": "http://www.w3.org/ns/prov#"
    },
    "@graph": [
      {
        "@id": "kgen:ComplexProject",
        "@type": "kgen:Project",
        "dct:title": "Complex Test Project",
        "dct:description": "A complex project with multiple artifacts and dependencies",
        "kgen:hasTemplate": {
          "@id": "kgen:ComplexTemplate"
        },
        "kgen:hasArtifact": [
          { "@id": "kgen:DocumentArtifact" },
          { "@id": "kgen:CodeArtifact" }
        ]
      },
      {
        "@id": "kgen:ComplexTemplate",
        "@type": "kgen:Template",
        "dct:title": "Complex Template",
        "kgen:templatePath": "_templates/complex/main.njk",
        "kgen:generatesArtifact": [
          { "@id": "kgen:DocumentArtifact" },
          { "@id": "kgen:CodeArtifact" }
        ]
      },
      {
        "@id": "kgen:DocumentArtifact",
        "@type": "kgen:DocumentArtifact",
        "dct:title": "Documentation",
        "kgen:outputPath": "docs/api.md",
        "prov:wasDerivedFrom": {
          "@id": "kgen:ComplexTemplate"
        }
      },
      {
        "@id": "kgen:CodeArtifact",
        "@type": "kgen:CodeArtifact",
        "dct:title": "Generated Code",
        "kgen:outputPath": "src/generated.js",
        "prov:wasDerivedFrom": {
          "@id": "kgen:ComplexTemplate"
        }
      }
    ]
  }
};

export const TURTLE_FIXTURES = {
  basicProject: `
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

kgen:TestProject a kgen:Project ;
    dct:title "Test Project" ;
    dct:description "A test project for KGEN" ;
    kgen:hasArtifact kgen:TestArtifact .

kgen:TestArtifact a kgen:Artifact ;
    dct:title "Test Artifact" ;
    kgen:outputPath "generated/test.txt" .
`,

  cliCommand: `
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix cli: <http://example.org/kgen/cli#> .

cli:GenerateCommand a cli:Command ;
    dct:title "generate" ;
    dct:description "Generate artifacts from knowledge graphs" ;
    cli:hasArgument cli:GraphArgument ;
    cli:hasOption cli:OutputOption .

cli:GraphArgument a cli:Argument ;
    dct:title "graph" ;
    cli:required true ;
    cli:type "string" .

cli:OutputOption a cli:Option ;
    dct:title "output" ;
    cli:short "o" ;
    cli:type "string" ;
    cli:default "generated/" .
`
};

/**
 * Generate knowledge graph variations for testing
 */
export function generateKnowledgeGraphVariations(baseGraph, variations) {
  return variations.map(variation => {
    const graph = JSON.parse(JSON.stringify(baseGraph));
    
    // Apply variations to the graph
    if (variation.title) {
      graph['@graph'].forEach(item => {
        if (item['@type'] === 'kgen:Project') {
          item['dct:title'] = variation.title;
        }
      });
    }
    
    if (variation.additionalNodes) {
      graph['@graph'].push(...variation.additionalNodes);
    }
    
    return graph;
  });
}

/**
 * Validate knowledge graph structure
 */
export function validateKnowledgeGraphStructure(graph) {
  if (!graph['@context'] || !graph['@graph']) {
    return { valid: false, error: 'Invalid JSON-LD structure' };
  }
  
  if (!Array.isArray(graph['@graph'])) {
    return { valid: false, error: '@graph must be an array' };
  }
  
  for (const node of graph['@graph']) {
    if (!node['@id'] || !node['@type']) {
      return { valid: false, error: 'Each node must have @id and @type' };
    }
  }
  
  return { valid: true };
}