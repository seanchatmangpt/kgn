/**
 * Project Builder
 *
 * Builder for creating test project structures and configurations.
 */

import { TestProject } from "../../worlds/TestWorld.js";
import { writeFile } from "../helpers/filesystem.js";
import { join } from "path";

export class ProjectBuilder {
  constructor() {
    this.options = {
      name: "test-project",
      description: "A test project for KGEN",
      version: "1.0.0",
      environment: "development",
      hasKnowledgeGraph: true,
      hasShaclRules: true,
      hasTemplates: true,
      hasConfig: true,
    };
  }

  /**
   * Set project name
   */
  withName(name) {
    this.options.name = name;
    return this;
  }

  /**
   * Set project description
   */
  withDescription(description) {
    this.options.description = description;
    return this;
  }

  /**
   * Set project version
   */
  withVersion(version) {
    this.options.version = version;
    return this;
  }

  /**
   * Set environment
   */
  withEnvironment(environment) {
    this.options.environment = environment;
    return this;
  }

  /**
   * Include knowledge graph
   */
  withKnowledgeGraph(include = true) {
    this.options.hasKnowledgeGraph = include;
    return this;
  }

  /**
   * Include SHACL rules
   */
  withShaclRules(include = true) {
    this.options.hasShaclRules = include;
    return this;
  }

  /**
   * Include templates
   */
  withTemplates(include = true) {
    this.options.hasTemplates = include;
    return this;
  }

  /**
   * Include configuration
   */
  withConfig(include = true) {
    this.options.hasConfig = include;
    return this;
  }

  /**
   * Create a minimal project (for testing basic functionality)
   */
  minimal() {
    this.options.hasShaclRules = false;
    this.options.hasTemplates = false;
    this.options.hasConfig = false;
    return this;
  }

  /**
   * Create a complex project (for testing advanced features)
   */
  complex() {
    this.options.hasKnowledgeGraph = true;
    this.options.hasShaclRules = true;
    this.options.hasTemplates = true;
    this.options.hasConfig = true;
    return this;
  }

  /**
   * Create a production-ready project
   */
  production() {
    this.options.environment = "production";
    this.options.version = "1.0.0";
    return this;
  }

  /**
   * Build the project structure
   */
  async build(basePath) {
    const projectPath = join(basePath, this.options.name);

    // Create basic project structure
    const project = {
      name: this.options.name,
      path: projectPath,
      configPath: join(projectPath, "kgen.config.js"),
      knowledgeGraphPath: join(projectPath, "knowledge", "project-data.ttl"),
      shaclRulesPath: join(projectPath, "rules", "project-gates.ttl"),
      templatesPath: join(projectPath, "_templates"),
    };

    // Write configuration file
    if (this.options.hasConfig) {
      const config = this.generateConfig();
      await writeFile(project.configPath, config);
    }

    // Write knowledge graph
    if (this.options.hasKnowledgeGraph) {
      const knowledgeGraph = this.generateKnowledgeGraph();
      await writeFile(project.knowledgeGraphPath, knowledgeGraph);
    }

    // Write SHACL rules
    if (this.options.hasShaclRules) {
      const shaclRules = this.generateShaclRules();
      await writeFile(project.shaclRulesPath, shaclRules);
    }

    // Create templates directory and basic templates
    if (this.options.hasTemplates) {
      await this.createTemplates(project.templatesPath);
    }

    return project;
  }

  /**
   * Generate KGEN configuration
   */
  generateConfig() {
    return `export default {
  project: {
    name: '${this.options.name}',
    version: '${this.options.version}',
    description: '${this.options.description}',
    environment: '${this.options.environment}'
  },

  knowledge: {
    graphs: ['knowledge/project-data.ttl'],
    ${
      this.options.hasShaclRules
        ? `validation: {
      shacl: 'rules/project-gates.ttl'
    }`
        : ""
    }
  },

  templates: {
    directory: '_templates',
    globals: {
      projectName: '${this.options.name}',
      version: '${this.options.version}',
      environment: '${this.options.environment}'
    }
  },

  output: {
    directory: 'generated',
    clean: true
  },

  attestation: {
    enabled: ${this.options.environment === "production"},
    algorithm: 'sha256'
  }
}`;
  }

  /**
   * Generate knowledge graph
   */
  generateKnowledgeGraph() {
    const isProduction = this.options.environment === "production";

    return `@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

kgen:${this.options.name.replace(/-/g, "")} a kgen:Project ;
    dct:title "${this.options.name}" ;
    dct:description "${this.options.description}" ;
    dct:created "${new Date().toISOString()}" ;
    kgen:version "${this.options.version}" ;
    kgen:environment "${this.options.environment}" ;
    ${isProduction ? "kgen:isProduction true ;" : ""}
    kgen:status "active" .`;
  }

  /**
   * Generate SHACL rules
   */
  generateShaclRules() {
    return `@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

kgen:ProjectShape
  a sh:NodeShape ;
  sh:targetClass kgen:Project ;
  sh:property [
    sh:path dct:title ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:minLength 1 ;
    sh:maxLength 100 ;
    sh:message "Project must have a title between 1 and 100 characters" ;
  ] ;
  sh:property [
    sh:path kgen:version ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:pattern "^\\\\d+\\\\.\\\\d+\\\\.\\\\d+$" ;
    sh:message "Project version must follow semantic versioning" ;
  ] .`;
  }

  /**
   * Create basic templates
   */
  async createTemplates(templatesPath) {
    // Component template
    const componentTemplate = `---
output: "src/components/{{ name }}.js"
---
/**
 * {{ description }}
 * Generated by KGEN
 */
export class {{ name }} {
  constructor() {
    // Initialize {{ name }}
  }
}`;

    // README template
    const readmeTemplate = `---
output: "README.md"
---
# {{ projectName }}

{{ description }}

## Installation

\`\`\`bash
npm install {{ projectName }}
\`\`\`

## Usage

\`\`\`javascript
const {{ projectName }} = require('{{ projectName }}');
\`\`\``;

    await writeFile(
      join(templatesPath, "code", "component.njk"),
      componentTemplate
    );
    await writeFile(join(templatesPath, "docs", "readme.njk"), readmeTemplate);
  }
}


