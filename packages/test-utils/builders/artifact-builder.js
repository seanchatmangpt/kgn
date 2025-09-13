/**
 * Artifact Builder
 * 
 * Builder for creating artifact test data
 */

import { createHash } from 'crypto';

export class ArtifactBuilder {
  constructor() {
    this.reset();
  }

  reset() {
    this.data = {
      path: "generated/test.txt",
      content: "Test content",
      mimeType: "text/plain",
      encoding: "utf-8",
      size: 12,
      hash: null,
      generated: new Date().toISOString(),
      source: {
        template: "_templates/test.njk",
        knowledgeGraph: "knowledge/test.ttl",
        context: {}
      }
    };
    this.computeHash();
    return this;
  }

  withPath(path) {
    this.data.path = path;
    this.inferMimeType();
    return this;
  }

  withContent(content) {
    this.data.content = content;
    this.data.size = Buffer.byteLength(content, this.data.encoding);
    this.computeHash();
    return this;
  }

  withMimeType(mimeType) {
    this.data.mimeType = mimeType;
    return this;
  }

  withEncoding(encoding) {
    this.data.encoding = encoding;
    this.data.size = Buffer.byteLength(this.data.content, encoding);
    return this;
  }

  withSource(template, knowledgeGraph = null, context = {}) {
    this.data.source = {
      template,
      knowledgeGraph,
      context
    };
    return this;
  }

  withProvenance(activity, agent, generatedBy = null) {
    this.data.provenance = {
      activity,
      agent,
      generatedBy,
      generatedAt: new Date().toISOString()
    };
    return this;
  }

  withMetadata(metadata) {
    this.data.metadata = { ...this.data.metadata, ...metadata };
    return this;
  }

  // Preset artifact types
  asTextFile() {
    return this
      .withPath("generated/text-file.txt")
      .withContent("This is a test text file.\nIt has multiple lines.")
      .withMimeType("text/plain");
  }

  asMarkdownFile() {
    return this
      .withPath("docs/readme.md")
      .withContent(`# Test Project\n\nThis is a test markdown file.\n\n## Features\n\n- Feature 1\n- Feature 2\n- Feature 3`)
      .withMimeType("text/markdown")
      .withSource("_templates/docs/readme.njk", "knowledge/project.ttl");
  }

  asJavaScriptFile() {
    return this
      .withPath("src/index.js")
      .withContent(`export default function main() {\n  console.log('Hello, KGEN!');\n  return 'success';\n}\n\nmain();`)
      .withMimeType("application/javascript")
      .withSource("_templates/js/module.njk");
  }

  asJSONFile() {
    return this
      .withPath("package.json")
      .withContent(`{\n  "name": "test-package",\n  "version": "1.0.0",\n  "type": "module"\n}`)
      .withMimeType("application/json")
      .withSource("_templates/package/package.njk");
  }

  asConfigFile() {
    return this
      .withPath("kgen.config.json")
      .withContent(`{\n  "name": "test-project",\n  "knowledgeGraphs": ["knowledge/test.ttl"],\n  "templates": ["_templates/**/*.njk"]\n}`)
      .withMimeType("application/json");
  }

  asBinaryAsset() {
    // Simple base64 encoded 1x1 transparent PNG
    const pngData = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==";
    return this
      .withPath("assets/logo.png")
      .withContent(pngData)
      .withMimeType("image/png")
      .withEncoding("base64");
  }

  asHtmlFile() {
    return this
      .withPath("docs/index.html")
      .withContent(`<!DOCTYPE html>\n<html>\n<head>\n  <title>Test Page</title>\n</head>\n<body>\n  <h1>Hello, KGEN!</h1>\n</body>\n</html>`)
      .withMimeType("text/html")
      .withSource("_templates/html/page.njk");
  }

  asTypeScriptFile() {
    return this
      .withPath("src/types.ts")
      .withContent(`export interface TestInterface {\n  id: string;\n  name: string;\n  optional?: boolean;\n}\n\nexport type TestType = 'a' | 'b' | 'c';`)
      .withMimeType("application/typescript")
      .withSource("_templates/ts/interface.njk");
  }

  asCSSFile() {
    return this
      .withPath("styles/main.css")
      .withContent(`body {\n  font-family: Arial, sans-serif;\n  margin: 0;\n  padding: 20px;\n}\n\nh1 {\n  color: #333;\n}`)
      .withMimeType("text/css")
      .withSource("_templates/css/main.njk");
  }

  // Utility methods
  computeHash() {
    this.data.hash = createHash('sha256')
      .update(this.data.content, this.data.encoding)
      .digest('hex');
    return this;
  }

  inferMimeType() {
    const ext = this.data.path.split('.').pop()?.toLowerCase();
    const mimeTypes = {
      txt: 'text/plain',
      md: 'text/markdown',
      js: 'application/javascript',
      ts: 'application/typescript',
      json: 'application/json',
      html: 'text/html',
      css: 'text/css',
      png: 'image/png',
      jpg: 'image/jpeg',
      gif: 'image/gif',
      svg: 'image/svg+xml',
      pdf: 'application/pdf',
      xml: 'application/xml'
    };
    
    if (ext && mimeTypes[ext]) {
      this.data.mimeType = mimeTypes[ext];
    }
    
    return this;
  }

  withRandomName() {
    const ext = this.data.path.split('.').pop();
    const randomName = Math.random().toString(36).substr(2, 8);
    this.data.path = `generated/${randomName}.${ext}`;
    return this;
  }

  withTimestamp() {
    this.data.generated = new Date().toISOString();
    return this;
  }

  // Validation and build methods
  build() {
    return JSON.parse(JSON.stringify(this.data));
  }

  buildMany(count) {
    const artifacts = [];
    for (let i = 0; i < count; i++) {
      const artifact = this.build();
      const ext = artifact.path.split('.').pop();
      const baseName = artifact.path.replace(/\.[^.]+$/, '');
      artifact.path = `${baseName}-${i}.${ext}`;
      artifacts.push(artifact);
    }
    return artifacts;
  }

  buildVariations(variations) {
    return variations.map(variation => {
      const builder = new ArtifactBuilder();
      Object.assign(builder.data, this.data, variation);
      if (variation.content) {
        builder.computeHash();
      }
      return builder.build();
    });
  }

  // Create corrupted artifact for testing error handling
  buildCorrupted() {
    const artifact = this.build();
    artifact.hash = 'invalid-hash-value';
    return artifact;
  }

  // Create artifact with missing properties
  buildIncomplete() {
    const artifact = this.build();
    delete artifact.hash;
    delete artifact.generated;
    return artifact;
  }

  // Validation
  validate() {
    const errors = [];
    
    if (!this.data.path) {
      errors.push('Artifact path is required');
    }
    
    if (!this.data.content) {
      errors.push('Artifact content is required');
    }
    
    if (!this.data.hash) {
      errors.push('Artifact hash is required');
    }
    
    if (!this.data.generated) {
      errors.push('Artifact generation timestamp is required');
    }
    
    // Validate path doesn't start with /
    if (this.data.path && this.data.path.startsWith('/')) {
      errors.push('Artifact path should be relative, not absolute');
    }
    
    // Validate path doesn't contain ..
    if (this.data.path && this.data.path.includes('..')) {
      errors.push('Artifact path should not contain parent directory references');
    }
    
    // Validate hash matches content
    if (this.data.content && this.data.hash) {
      const expectedHash = createHash('sha256')
        .update(this.data.content, this.data.encoding)
        .digest('hex');
      if (this.data.hash !== expectedHash) {
        errors.push('Artifact hash does not match content');
      }
    }
    
    return {
      valid: errors.length === 0,
      errors
    };
  }

  buildValid() {
    const validation = this.validate();
    if (!validation.valid) {
      throw new Error(`Invalid artifact: ${validation.errors.join(', ')}`);
    }
    return this.build();
  }
}

// Convenience factory function
export function createArtifact() {
  return new ArtifactBuilder();
}