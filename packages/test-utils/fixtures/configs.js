/**
 * Configuration Test Fixtures
 * 
 * Standardized configuration fixtures for testing KGEN configuration loading and validation
 */

export const SAMPLE_CONFIGS = {
  basic: {
    name: "test-project",
    version: "1.0.0",
    description: "Basic test configuration",
    knowledgeGraphs: [
      "knowledge/project.ttl"
    ],
    templates: [
      "_templates/**/*.njk"
    ],
    output: "generated/"
  },

  advanced: {
    name: "advanced-project",
    version: "2.0.0",
    description: "Advanced test configuration with multiple features",
    knowledgeGraphs: [
      "ontologies/core.ttl",
      "ontologies/extensions.ttl",
      "knowledge/project.ttl"
    ],
    templates: [
      "_templates/core/**/*.njk",
      "_templates/docs/**/*.njk"
    ],
    output: "generated/",
    validation: {
      enabled: true,
      shaclShapes: [
        "ontologies/shacl/core-shapes.ttl",
        "ontologies/shacl/project-shapes.ttl"
      ]
    },
    provenance: {
      enabled: true,
      format: "json-ld",
      outputPath: "provenance/"
    },
    plugins: [
      "@kgen/plugin-markdown",
      "@kgen/plugin-typescript"
    ]
  },

  cli: {
    name: "kgen-cli",
    version: "1.0.0",
    description: "CLI application configuration",
    knowledgeGraphs: [
      "ontologies/cli.ttl"
    ],
    templates: [
      "_templates/cli/**/*.njk"
    ],
    output: "src/commands/",
    context: {
      packageName: "@kgen/cli",
      author: "KGEN Team",
      license: "MIT"
    }
  },

  minimal: {
    knowledgeGraphs: ["knowledge.ttl"],
    templates: ["templates/"]
  },

  withWorkflows: {
    name: "workflow-project",
    version: "1.0.0",
    knowledgeGraphs: ["knowledge/workflows.ttl"],
    templates: ["_templates/**/*.njk"],
    workflows: [
      {
        name: "build",
        steps: [
          { type: "validate", config: { strict: true } },
          { type: "generate", config: { clean: true } },
          { type: "test", config: { coverage: true } }
        ]
      },
      {
        name: "deploy",
        steps: [
          { type: "build" },
          { type: "package", config: { format: "zip" } },
          { type: "upload", config: { target: "production" } }
        ]
      }
    ]
  }
};

export const KGEN_CONFIG_SCHEMAS = {
  basic: {
    name: { type: "string", required: true },
    version: { type: "string", required: true },
    knowledgeGraphs: { type: "array", required: true },
    templates: { type: "array", required: true }
  },

  full: {
    name: { type: "string", required: true },
    version: { type: "string", required: true },
    description: { type: "string", required: false },
    knowledgeGraphs: { type: "array", required: true },
    templates: { type: "array", required: true },
    output: { type: "string", required: false, default: "generated/" },
    validation: {
      type: "object",
      required: false,
      properties: {
        enabled: { type: "boolean", default: false },
        shaclShapes: { type: "array", required: false }
      }
    },
    provenance: {
      type: "object",
      required: false,
      properties: {
        enabled: { type: "boolean", default: false },
        format: { type: "string", enum: ["json-ld", "turtle"], default: "json-ld" },
        outputPath: { type: "string", default: "provenance/" }
      }
    },
    context: { type: "object", required: false },
    plugins: { type: "array", required: false },
    workflows: { type: "array", required: false }
  }
};

export const INVALID_CONFIGS = {
  missingRequired: {
    name: "test"
    // Missing knowledgeGraphs and templates
  },

  invalidTypes: {
    name: 123, // Should be string
    version: "1.0.0",
    knowledgeGraphs: "not-an-array", // Should be array
    templates: ["_templates/**/*.njk"]
  },

  emptyArrays: {
    name: "test",
    version: "1.0.0",
    knowledgeGraphs: [], // Empty array
    templates: [] // Empty array
  },

  malformedPaths: {
    name: "test",
    version: "1.0.0",
    knowledgeGraphs: [
      "../../../etc/passwd", // Security risk
      "knowledge/\x00null.ttl" // Null bytes
    ],
    templates: ["_templates/**/*.njk"]
  }
};

/**
 * Generate configuration variations for testing
 */
export function generateConfigVariations(baseConfig, variations) {
  return variations.map(variation => ({
    ...baseConfig,
    ...variation
  }));
}

/**
 * Validate configuration against schema
 */
export function validateConfig(config, schema = KGEN_CONFIG_SCHEMAS.basic) {
  const errors = [];
  
  for (const [key, rules] of Object.entries(schema)) {
    if (rules.required && !(key in config)) {
      errors.push(`Missing required field: ${key}`);
      continue;
    }
    
    if (key in config) {
      const value = config[key];
      
      if (rules.type === "string" && typeof value !== "string") {
        errors.push(`Field ${key} must be a string`);
      } else if (rules.type === "array" && !Array.isArray(value)) {
        errors.push(`Field ${key} must be an array`);
      } else if (rules.type === "object" && (typeof value !== "object" || Array.isArray(value))) {
        errors.push(`Field ${key} must be an object`);
      } else if (rules.type === "boolean" && typeof value !== "boolean") {
        errors.push(`Field ${key} must be a boolean`);
      }
      
      if (rules.enum && !rules.enum.includes(value)) {
        errors.push(`Field ${key} must be one of: ${rules.enum.join(", ")}`);
      }
      
      if (rules.type === "array" && Array.isArray(value) && value.length === 0) {
        errors.push(`Field ${key} cannot be an empty array`);
      }
    }
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Generate test configuration with sensible defaults
 */
export function createTestConfig(overrides = {}) {
  return {
    ...SAMPLE_CONFIGS.basic,
    ...overrides,
    name: overrides.name || `test-${Math.random().toString(36).substr(2, 8)}`
  };
}

/**
 * Create configuration for specific test scenarios
 */
export const TEST_SCENARIOS = {
  emptyProject: () => createTestConfig({
    knowledgeGraphs: ["empty.ttl"],
    templates: ["_templates/empty.njk"]
  }),
  
  largeProject: () => createTestConfig({
    knowledgeGraphs: Array.from({ length: 10 }, (_, i) => `knowledge/graph-${i}.ttl`),
    templates: Array.from({ length: 20 }, (_, i) => `_templates/template-${i}.njk`)
  }),
  
  complexValidation: () => createTestConfig({
    validation: {
      enabled: true,
      shaclShapes: ["shapes/strict.ttl", "shapes/business-rules.ttl"]
    },
    provenance: {
      enabled: true,
      format: "turtle"
    }
  })
};