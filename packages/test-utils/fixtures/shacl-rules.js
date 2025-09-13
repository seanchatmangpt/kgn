/**
 * SHACL Rules Test Fixtures
 * 
 * Standardized SHACL shape fixtures for testing validation functionality
 */

export const SHACL_SHAPES = {
  basicProject: `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix kgen: <http://example.org/kgen#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

kgen:ProjectShape
  a sh:NodeShape ;
  sh:targetClass kgen:Project ;
  sh:property [
    sh:path dct:title ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:message "Project must have exactly one title" ;
  ] ;
  sh:property [
    sh:path dct:description ;
    sh:datatype xsd:string ;
    sh:maxCount 1 ;
    sh:message "Project can have at most one description" ;
  ] ;
  sh:property [
    sh:path kgen:hasArtifact ;
    sh:class kgen:Artifact ;
    sh:message "Project artifacts must be of type kgen:Artifact" ;
  ] .
`,

  cliCommand: `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix cli: <http://example.org/kgen/cli#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

cli:CommandShape
  a sh:NodeShape ;
  sh:targetClass cli:Command ;
  sh:property [
    sh:path dct:title ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:pattern "^[a-z][a-z0-9-]*$" ;
    sh:message "Command title must be lowercase with hyphens" ;
  ] ;
  sh:property [
    sh:path dct:description ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:minLength 10 ;
    sh:message "Command must have a description of at least 10 characters" ;
  ] .

cli:ArgumentShape
  a sh:NodeShape ;
  sh:targetClass cli:Argument ;
  sh:property [
    sh:path dct:title ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:pattern "^[a-zA-Z][a-zA-Z0-9]*$" ;
    sh:message "Argument name must be camelCase" ;
  ] ;
  sh:property [
    sh:path cli:type ;
    sh:in ("string" "number" "boolean" "array") ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:message "Argument must have a valid type" ;
  ] .
`,

  artifact: `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix kgen: <http://example.org/kgen#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

kgen:ArtifactShape
  a sh:NodeShape ;
  sh:targetClass kgen:Artifact ;
  sh:property [
    sh:path kgen:outputPath ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:pattern "^[^/].*" ; # Cannot start with /
    sh:message "Output path must be relative" ;
  ] ;
  sh:property [
    sh:path dct:title ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:message "Artifact must have a title" ;
  ] .

kgen:TemplateShape
  a sh:NodeShape ;
  sh:targetClass kgen:Template ;
  sh:property [
    sh:path kgen:templatePath ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:pattern "^_templates/.*\\.njk$" ;
    sh:message "Template path must be in _templates/ and end with .njk" ;
  ] ;
  sh:property [
    sh:path kgen:generatesArtifact ;
    sh:class kgen:Artifact ;
    sh:minCount 1 ;
    sh:message "Template must generate at least one artifact" ;
  ] .
`,

  strict: `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix kgen: <http://example.org/kgen#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix prov: <http://www.w3.org/ns/prov#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

# Strict validation with provenance requirements
kgen:StrictProjectShape
  a sh:NodeShape ;
  sh:targetClass kgen:Project ;
  sh:property [
    sh:path dct:title ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:minLength 3 ;
    sh:maxLength 100 ;
    sh:pattern "^[A-Z].*" ;
    sh:message "Project title must start with capital letter and be 3-100 chars" ;
  ] ;
  sh:property [
    sh:path dct:description ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:minLength 20 ;
    sh:maxLength 500 ;
    sh:message "Project description is required (20-500 chars)" ;
  ] ;
  sh:property [
    sh:path prov:wasGeneratedBy ;
    sh:class prov:Activity ;
    sh:minCount 1 ;
    sh:message "Project must have provenance information" ;
  ] .

kgen:StrictArtifactShape
  a sh:NodeShape ;
  sh:targetClass kgen:Artifact ;
  sh:property [
    sh:path kgen:outputPath ;
    sh:datatype xsd:string ;
    sh:pattern "^(src/|docs/|generated/|test/).*" ;
    sh:message "Artifacts must be in allowed directories" ;
  ] ;
  sh:property [
    sh:path kgen:checksum ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:pattern "^[a-f0-9]{64}$" ;
    sh:message "Artifact must have SHA-256 checksum" ;
  ] .
`
};

export const INVALID_GRAPHS = {
  missingTitle: {
    "@context": {
      "kgen": "http://example.org/kgen#",
      "dct": "http://purl.org/dc/terms/"
    },
    "@graph": [
      {
        "@id": "kgen:TestProject",
        "@type": "kgen:Project",
        "dct:description": "Project without title"
      }
    ]
  },

  invalidCommandName: {
    "@context": {
      "cli": "http://example.org/kgen/cli#",
      "dct": "http://purl.org/dc/terms/"
    },
    "@graph": [
      {
        "@id": "cli:InvalidCommand",
        "@type": "cli:Command",
        "dct:title": "Invalid-Name_123", // Should be lowercase with hyphens only
        "dct:description": "Invalid command name format"
      }
    ]
  },

  absolutePath: {
    "@context": {
      "kgen": "http://example.org/kgen#",
      "dct": "http://purl.org/dc/terms/"
    },
    "@graph": [
      {
        "@id": "kgen:BadArtifact",
        "@type": "kgen:Artifact",
        "dct:title": "Bad Artifact",
        "kgen:outputPath": "/absolute/path/file.txt" // Should be relative
      }
    ]
  }
};

export const VALID_GRAPHS = {
  basicProject: {
    "@context": {
      "kgen": "http://example.org/kgen#",
      "dct": "http://purl.org/dc/terms/"
    },
    "@graph": [
      {
        "@id": "kgen:ValidProject",
        "@type": "kgen:Project",
        "dct:title": "Valid Test Project",
        "dct:description": "This is a valid project for testing",
        "kgen:hasArtifact": {
          "@id": "kgen:ValidArtifact"
        }
      },
      {
        "@id": "kgen:ValidArtifact",
        "@type": "kgen:Artifact",
        "dct:title": "Valid Artifact",
        "kgen:outputPath": "generated/valid.txt"
      }
    ]
  },

  cliCommand: {
    "@context": {
      "cli": "http://example.org/kgen/cli#",
      "dct": "http://purl.org/dc/terms/"
    },
    "@graph": [
      {
        "@id": "cli:ValidCommand",
        "@type": "cli:Command",
        "dct:title": "valid-command",
        "dct:description": "This is a valid command with proper naming"
      },
      {
        "@id": "cli:ValidArgument",
        "@type": "cli:Argument",
        "dct:title": "fileName",
        "cli:type": "string"
      }
    ]
  }
};

/**
 * Validation test scenarios
 */
export const VALIDATION_SCENARIOS = {
  basic: {
    shape: SHACL_SHAPES.basicProject,
    validGraph: VALID_GRAPHS.basicProject,
    invalidGraph: INVALID_GRAPHS.missingTitle,
    expectedErrors: 1
  },

  cli: {
    shape: SHACL_SHAPES.cliCommand,
    validGraph: VALID_GRAPHS.cliCommand,
    invalidGraph: INVALID_GRAPHS.invalidCommandName,
    expectedErrors: 1
  },

  strict: {
    shape: SHACL_SHAPES.strict,
    validGraph: VALID_GRAPHS.basicProject, // Will fail strict validation
    invalidGraph: INVALID_GRAPHS.missingTitle,
    expectedErrors: 2 // Missing description length + provenance
  }
};

/**
 * Generate SHACL validation test cases
 */
export function generateValidationTestCases(scenario) {
  return {
    valid: {
      description: `Should pass validation for ${scenario}`,
      shape: VALIDATION_SCENARIOS[scenario].shape,
      graph: VALIDATION_SCENARIOS[scenario].validGraph,
      expectValid: true
    },
    invalid: {
      description: `Should fail validation for ${scenario}`,
      shape: VALIDATION_SCENARIOS[scenario].shape,
      graph: VALIDATION_SCENARIOS[scenario].invalidGraph,
      expectValid: false,
      expectedErrorCount: VALIDATION_SCENARIOS[scenario].expectedErrors
    }
  };
}

/**
 * Create custom SHACL shape for testing
 */
export function createCustomShape(targetClass, properties) {
  const shapeId = `${targetClass}Shape`;
  let shape = `@prefix sh: <http://www.w3.org/ns/shacl#> .\n@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .\n\n${shapeId}\n  a sh:NodeShape ;\n  sh:targetClass ${targetClass} `;
  
  properties.forEach(prop => {
    shape += `;\n  sh:property [\n    sh:path ${prop.path} ;\n`;
    
    if (prop.datatype) shape += `    sh:datatype ${prop.datatype} ;\n`;
    if (prop.minCount) shape += `    sh:minCount ${prop.minCount} ;\n`;
    if (prop.maxCount) shape += `    sh:maxCount ${prop.maxCount} ;\n`;
    if (prop.pattern) shape += `    sh:pattern "${prop.pattern}" ;\n`;
    if (prop.message) shape += `    sh:message "${prop.message}" ;\n`;
    
    shape += `  ]`;
  });
  
  shape += ' .\n';
  return shape;
}

/**
 * Validate graph structure against shape
 */
export function validateGraphStructure(graph, shape) {
  // This is a simplified validation - in a real implementation,
  // you would use a proper SHACL validator
  const errors = [];
  
  if (!graph['@graph'] || !Array.isArray(graph['@graph'])) {
    errors.push('Graph must have @graph array');
    return { valid: false, errors };
  }
  
  // Basic structural validation
  for (const node of graph['@graph']) {
    if (!node['@id']) {
      errors.push('Node missing @id');
    }
    if (!node['@type']) {
      errors.push('Node missing @type');
    }
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}