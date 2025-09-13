/**
 * Artifact Test Fixtures
 * 
 * Standardized artifact fixtures for testing generation and validation
 */

import { createHash } from 'crypto';

export const SAMPLE_ARTIFACTS = {
  basicFile: {
    path: "generated/hello.txt",
    content: "Hello World!",
    mimeType: "text/plain",
    encoding: "utf-8",
    size: 12,
    hash: "a591a6d40bf420404a011733cfb7b190d62c65bf0bcda32b57b277d9ad9f146e",
    generated: "2024-01-01T00:00:00.000Z",
    source: {
      template: "_templates/basic/hello.njk",
      knowledgeGraph: "knowledge/project.ttl",
      context: { name: "World" }
    }
  },

  markdownDoc: {
    path: "docs/api.md",
    content: `# API Documentation\n\nThis is a generated API documentation.\n\n## Commands\n\n### generate\n\nGenerate artifacts from knowledge graphs.\n`,
    mimeType: "text/markdown",
    encoding: "utf-8",
    size: 120,
    hash: "b2ca678b4c936de2f2fad8e8d5b2f7f3e4a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5",
    generated: "2024-01-01T00:00:00.000Z",
    source: {
      template: "_templates/docs/api.njk",
      knowledgeGraph: "ontologies/cli.ttl"
    }
  },

  jsonConfig: {
    path: "package.json",
    content: `{\n  "name": "@kgen/test",\n  "version": "1.0.0",\n  "type": "module"\n}`,
    mimeType: "application/json",
    encoding: "utf-8",
    size: 68,
    hash: "c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6a7b8c9d0e1f2g3h4",
    generated: "2024-01-01T00:00:00.000Z",
    source: {
      template: "_templates/package/package.njk",
      knowledgeGraph: "knowledge/package.ttl"
    }
  },

  javascriptModule: {
    path: "src/commands/generate.js",
    content: `import { defineCommand } from 'citty';\n\nexport default defineCommand({\n  meta: {\n    name: 'generate',\n    description: 'Generate artifacts'\n  },\n  run: async () => {\n    console.log('Generating artifacts...');\n  }\n});`,
    mimeType: "application/javascript",
    encoding: "utf-8",
    size: 234,
    hash: "d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6a7b8c9d0e1f2g3h4i5",
    generated: "2024-01-01T00:00:00.000Z",
    source: {
      template: "_templates/cli/command.njk",
      knowledgeGraph: "ontologies/cli.ttl"
    }
  },

  binaryAsset: {
    path: "assets/logo.png",
    content: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==",
    mimeType: "image/png",
    encoding: "base64",
    size: 68,
    hash: "e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6a7b8c9d0e1f2g3h4i5j6",
    generated: "2024-01-01T00:00:00.000Z",
    source: {
      template: null, // Copied asset
      originalPath: "assets/src/logo.png"
    }
  }
};

export const ARTIFACT_COLLECTIONS = {
  simpleProject: [
    SAMPLE_ARTIFACTS.basicFile,
    SAMPLE_ARTIFACTS.jsonConfig
  ],

  documentationProject: [
    SAMPLE_ARTIFACTS.markdownDoc,
    SAMPLE_ARTIFACTS.jsonConfig
  ],

  cliProject: [
    SAMPLE_ARTIFACTS.javascriptModule,
    SAMPLE_ARTIFACTS.markdownDoc,
    SAMPLE_ARTIFACTS.jsonConfig
  ],

  fullProject: [
    SAMPLE_ARTIFACTS.basicFile,
    SAMPLE_ARTIFACTS.markdownDoc,
    SAMPLE_ARTIFACTS.jsonConfig,
    SAMPLE_ARTIFACTS.javascriptModule,
    SAMPLE_ARTIFACTS.binaryAsset
  ]
};

export const ARTIFACT_VALIDATION_RULES = {
  required: ['path', 'content', 'hash', 'generated'],
  optional: ['mimeType', 'encoding', 'size', 'source'],
  pathRules: {
    noAbsolute: /^\//, // Should not start with /
    noParentDir: /\.\./, // Should not contain ..
    validExtensions: /\.(txt|md|js|json|html|css|png|jpg|gif|svg)$/i
  },
  contentRules: {
    maxSize: 1024 * 1024 * 10, // 10MB
    encoding: ['utf-8', 'base64', 'ascii']
  }
};

/**
 * Generate artifact hash from content
 */
export function generateArtifactHash(content, algorithm = 'sha256') {
  return createHash(algorithm).update(content, 'utf-8').digest('hex');
}

/**
 * Create artifact with computed properties
 */
export function createArtifact(path, content, options = {}) {
  const artifact = {
    path,
    content,
    hash: generateArtifactHash(content),
    generated: new Date().toISOString(),
    size: Buffer.byteLength(content, options.encoding || 'utf-8'),
    ...options
  };
  
  // Infer MIME type from extension if not provided
  if (!artifact.mimeType) {
    const ext = path.split('.').pop()?.toLowerCase();
    const mimeTypes = {
      txt: 'text/plain',
      md: 'text/markdown',
      js: 'application/javascript',
      json: 'application/json',
      html: 'text/html',
      css: 'text/css',
      png: 'image/png',
      jpg: 'image/jpeg',
      gif: 'image/gif',
      svg: 'image/svg+xml'
    };
    artifact.mimeType = mimeTypes[ext] || 'application/octet-stream';
  }
  
  return artifact;
}

/**
 * Validate artifact structure
 */
export function validateArtifact(artifact) {
  const errors = [];
  
  // Check required fields
  for (const field of ARTIFACT_VALIDATION_RULES.required) {
    if (!artifact[field]) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  
  // Validate path
  if (artifact.path) {
    if (ARTIFACT_VALIDATION_RULES.pathRules.noAbsolute.test(artifact.path)) {
      errors.push('Path should not be absolute');
    }
    if (ARTIFACT_VALIDATION_RULES.pathRules.noParentDir.test(artifact.path)) {
      errors.push('Path should not contain parent directory references');
    }
  }
  
  // Validate content size
  if (artifact.content && artifact.content.length > ARTIFACT_VALIDATION_RULES.contentRules.maxSize) {
    errors.push('Content exceeds maximum size limit');
  }
  
  // Validate hash
  if (artifact.content && artifact.hash) {
    const expectedHash = generateArtifactHash(artifact.content);
    if (artifact.hash !== expectedHash) {
      errors.push('Hash does not match content');
    }
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Generate artifact variations for testing
 */
export function generateArtifactVariations(baseArtifact, variations) {
  return variations.map(variation => {
    const artifact = { ...baseArtifact, ...variation };
    
    // Recompute hash if content changed
    if (variation.content && variation.content !== baseArtifact.content) {
      artifact.hash = generateArtifactHash(variation.content);
      artifact.size = Buffer.byteLength(variation.content, artifact.encoding || 'utf-8');
    }
    
    // Update generated timestamp
    artifact.generated = new Date().toISOString();
    
    return artifact;
  });
}

/**
 * Create artifact collection with dependencies
 */
export function createArtifactCollection(name, artifacts) {
  return {
    name,
    artifacts,
    created: new Date().toISOString(),
    totalSize: artifacts.reduce((total, artifact) => total + (artifact.size || 0), 0),
    fileCount: artifacts.length,
    hash: generateArtifactHash(JSON.stringify(artifacts.map(a => a.hash).sort()))
  };
}

/**
 * Compare two artifacts for differences
 */
export function compareArtifacts(artifact1, artifact2) {
  const differences = [];
  
  if (artifact1.hash !== artifact2.hash) {
    differences.push('content');
  }
  if (artifact1.size !== artifact2.size) {
    differences.push('size');
  }
  if (artifact1.mimeType !== artifact2.mimeType) {
    differences.push('mimeType');
  }
  
  return {
    identical: differences.length === 0,
    differences
  };
}

/**
 * Create test artifacts for specific scenarios
 */
export const TEST_SCENARIOS = {
  emptyFile: () => createArtifact('empty.txt', ''),
  largeFile: () => createArtifact('large.txt', 'x'.repeat(1000)),
  unicodeContent: () => createArtifact('unicode.txt', '🚀 KGEN Test File 测试文件 🌟'),
  invalidPath: () => ({ ...SAMPLE_ARTIFACTS.basicFile, path: '../../../etc/passwd' }),
  corruptedHash: () => ({ ...SAMPLE_ARTIFACTS.basicFile, hash: 'invalid-hash' })
};