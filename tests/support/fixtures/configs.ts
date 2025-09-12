/**
 * Configuration Test Fixtures
 * 
 * Provides sample KGEN configuration files for testing
 * configuration loading and validation.
 */

/**
 * Basic KGEN configuration
 */
export const BASIC_KGEN_CONFIG = `
export default {
  // Project metadata
  project: {
    name: 'test-project',
    version: '1.0.0',
    description: 'A test project for KGEN'
  },

  // Knowledge graph sources
  knowledge: {
    graphs: [
      'knowledge/project-data.ttl',
      'knowledge/components.ttl'
    ],
    validation: {
      shacl: 'rules/project-gates.ttl'
    }
  },

  // Template configuration
  templates: {
    directory: '_templates',
    globals: {
      projectName: 'test-project',
      author: 'Test Author',
      license: 'MIT'
    },
    filters: {
      slug: (str) => str.toLowerCase().replace(/\s+/g, '-'),
      capitalize: (str) => str.charAt(0).toUpperCase() + str.slice(1)
    }
  },

  // Output configuration
  output: {
    directory: 'generated',
    clean: true,
    preserveTimestamps: false
  },

  // Attestation configuration
  attestation: {
    enabled: true,
    algorithm: 'sha256',
    includeProvenance: true
  }
}`

/**
 * Complex KGEN configuration with all features
 */
export const COMPLEX_KGEN_CONFIG = `
export default {
  project: {
    name: 'complex-project',
    version: '2.1.0',
    description: 'A complex project demonstrating all KGEN features',
    homepage: 'https://example.com/complex-project',
    repository: 'https://github.com/example/complex-project',
    license: 'MIT',
    author: {
      name: 'Project Team',
      email: 'team@example.com'
    }
  },

  knowledge: {
    graphs: [
      'knowledge/**/*.ttl',
      'ontologies/**/*.owl'
    ],
    validation: {
      shacl: [
        'rules/project-gates.ttl',
        'rules/business-rules.ttl',
        'rules/security-constraints.ttl'
      ],
      strict: true,
      failOnWarnings: false
    },
    reasoning: {
      enabled: true,
      reasoner: 'pellet',
      rules: ['rules/inference-rules.n3']
    }
  },

  templates: {
    directory: '_templates',
    paths: [
      '_templates',
      'node_modules/@kgen/templates'
    ],
    globals: {
      projectName: 'complex-project',
      version: '2.1.0',
      author: 'Project Team',
      license: 'MIT',
      currentYear: new Date().getFullYear(),
      buildDate: new Date().toISOString()
    },
    filters: {
      slug: (str) => str.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      camelCase: (str) => str.replace(/-([a-z])/g, (g) => g[1].toUpperCase()),
      pascalCase: (str) => str.replace(/(?:^|-)([a-z])/g, (g) => g.slice(-1).toUpperCase()),
      kebabCase: (str) => str.replace(/[A-Z]/g, (g) => '-' + g.toLowerCase()),
      snakeCase: (str) => str.replace(/[A-Z]/g, (g) => '_' + g.toLowerCase())
    },
    extensions: [
      '.njk',
      '.hbs',
      '.mustache'
    ]
  },

  output: {
    directory: 'generated',
    clean: true,
    preserveTimestamps: true,
    overwrite: true,
    patterns: {
      ignore: ['**/*.tmp', '**/node_modules/**'],
      include: ['**/*']
    },
    postProcessing: {
      prettier: {
        enabled: true,
        config: '.prettierrc'
      },
      eslint: {
        enabled: true,
        fix: true
      }
    }
  },

  attestation: {
    enabled: true,
    algorithm: 'sha256',
    includeProvenance: true,
    includeMetadata: true,
    signatureFormat: 'jose',
    keyPath: 'keys/private.pem',
    outputFormat: 'json'
  },

  cache: {
    enabled: true,
    directory: '.kgen/cache',
    ttl: 3600000, // 1 hour
    strategies: {
      templates: 'memory',
      graphs: 'disk',
      artifacts: 'hybrid'
    }
  },

  plugins: [
    '@kgen/plugin-office',
    '@kgen/plugin-latex',
    '@kgen/plugin-database',
    {
      name: '@kgen/plugin-custom',
      options: {
        customOption: 'value'
      }
    }
  ],

  hooks: {
    beforeGeneration: [
      'scripts/pre-generate.js'
    ],
    afterGeneration: [
      'scripts/post-generate.js',
      'scripts/deploy.js'
    ],
    onError: [
      'scripts/error-handler.js'
    ]
  },

  environments: {
    development: {
      output: {
        directory: 'dev-generated'
      },
      attestation: {
        enabled: false
      }
    },
    production: {
      output: {
        clean: false,
        preserveTimestamps: true
      },
      attestation: {
        enabled: true,
        strict: true
      }
    }
  }
}`

/**
 * Minimal KGEN configuration
 */
export const MINIMAL_KGEN_CONFIG = `
export default {
  knowledge: {
    graphs: ['knowledge/data.ttl']
  },
  templates: {
    directory: '_templates'
  }
}`

/**
 * KGEN configuration with environment overrides
 */
export const ENV_OVERRIDE_CONFIG = `
export default {
  project: {
    name: 'env-project',
    version: '1.0.0'
  },

  knowledge: {
    graphs: ['knowledge/base.ttl']
  },

  templates: {
    directory: '_templates',
    globals: {
      environment: process.env.NODE_ENV || 'development'
    }
  },

  output: {
    directory: 'generated'
  },

  environments: {
    development: {
      knowledge: {
        graphs: [
          'knowledge/base.ttl',
          'knowledge/dev-data.ttl'
        ]
      },
      templates: {
        globals: {
          debug: true,
          apiUrl: 'http://localhost:3000'
        }
      }
    },
    
    test: {
      knowledge: {
        graphs: [
          'knowledge/base.ttl',
          'knowledge/test-data.ttl'
        ]
      },
      templates: {
        globals: {
          debug: false,
          apiUrl: 'http://test.example.com'
        }
      }
    },
    
    production: {
      knowledge: {
        validation: {
          strict: true,
          failOnWarnings: true
        }
      },
      templates: {
        globals: {
          debug: false,
          apiUrl: 'https://api.example.com'
        }
      },
      attestation: {
        enabled: true,
        strict: true
      }
    }
  }
}`

/**
 * Invalid KGEN configuration (for error testing)
 */
export const INVALID_KGEN_CONFIG = `
export default {
  // Missing required fields
  templates: {
    // Missing directory
  },
  
  knowledge: {
    // Invalid graph paths
    graphs: []
  },
  
  // Invalid syntax
  invalidField: function() {
    throw new Error('This will break');
  }
}`

/**
 * Package.json fixture
 */
export const PACKAGE_JSON = `{
  "name": "test-project",
  "version": "1.0.0",
  "description": "A test project for KGEN",
  "main": "src/index.js",
  "scripts": {
    "build": "kgen artifact generate",
    "test": "npm run build && jest",
    "lint": "eslint src/",
    "validate": "kgen validate graph"
  },
  "dependencies": {
    "@kgen/core": "^1.0.0"
  },
  "devDependencies": {
    "@kgen/cli": "^1.0.0",
    "jest": "^29.0.0",
    "eslint": "^8.0.0"
  },
  "kgen": {
    "config": "kgen.config.js"
  }
}`

/**
 * TypeScript configuration
 */
export const TSCONFIG_JSON = `{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": [
    "src/**/*"
  ],
  "exclude": [
    "node_modules",
    "dist",
    "generated"
  ]
}`

/**
 * ESLint configuration
 */
export const ESLINTRC_JSON = `{
  "extends": [
    "eslint:recommended",
    "@typescript-eslint/recommended"
  ],
  "parser": "@typescript-eslint/parser",
  "plugins": ["@typescript-eslint"],
  "root": true,
  "env": {
    "node": true,
    "es2020": true
  },
  "rules": {
    "no-console": "warn",
    "no-unused-vars": "error",
    "@typescript-eslint/no-explicit-any": "warn"
  },
  "ignorePatterns": [
    "dist/",
    "generated/",
    "node_modules/"
  ]
}`

/**
 * Generate configuration variations
 */
export function generateConfigVariations(baseConfig: string, variations: Array<{
  projectName?: string
  version?: string
  outputDir?: string
  attestation?: boolean
  environment?: string
}>): string[] {
  return variations.map(variation => {
    let result = baseConfig
    
    if (variation.projectName) {
      result = result.replace(/name:\s*['"][^'"]*['"]/, `name: '${variation.projectName}'`)
    }
    
    if (variation.version) {
      result = result.replace(/version:\s*['"][^'"]*['"]/, `version: '${variation.version}'`)
    }
    
    if (variation.outputDir) {
      result = result.replace(/directory:\s*['"][^'"]*['"]/, `directory: '${variation.outputDir}'`)
    }
    
    if (variation.attestation !== undefined) {
      result = result.replace(/enabled:\s*(true|false)/, `enabled: ${variation.attestation}`)
    }
    
    return result
  })
}