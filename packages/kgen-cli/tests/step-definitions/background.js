import { Given } from '@amiceli/vitest-cucumber';
import { testUtils } from './common.js';

/**
 * Background step definitions for KGEN test scenarios
 */

Given('a clean KGEN project directory named {string}', (projectName) => {
  // Reset any existing context
  testUtils.resetContext();
  
  // Create new clean project directory
  const projectDir = testUtils.createTestProject(projectName);
  
  // Verify the directory was created
  if (!testUtils.getWorkingDir()) {
    throw new Error(`Failed to create project directory: ${projectName}`);
  }
});

Given('the directory contains a {string} file', (fileName) => {
  const defaultConfigs = {
    'kgen.config.js': `export default {
  ontologies: ['./knowledge/**/*.ttl'],
  templates: './_templates',
  output: './generated',
  rules: './rules',
  cache: './.kgen/cache',
  audit: './.kgen/audit'
};`,
    'knowledge/project-data.ttl': `@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

<http://example.org/project/test> a kgen:Project ;
    rdfs:label "Test Project" ;
    dct:description "A test project for KGEN validation" ;
    kgen:hasComponent <http://example.org/component/test> .

<http://example.org/component/test> a kgen:Component ;
    rdfs:label "Test Component" ;
    dct:description "A test component" ;
    kgen:hasProperty "testProp" ;
    kgen:implementsInterface "TestInterface" .`,
    'rules/project-gates.ttl': `@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

kgen:ProjectShape a sh:NodeShape ;
    sh:targetClass kgen:Project ;
    sh:property [
        sh:path dct:title ;
        sh:minCount 1 ;
        sh:message "All projects must have a title" ;
    ] ;
    sh:property [
        sh:path rdfs:label ;
        sh:minCount 1 ;
        sh:message "All projects must have a label" ;
    ] .`
  };

  // Use default content if available, otherwise create empty file
  const content = defaultConfigs[fileName] || '';
  testUtils.createFile(fileName, content);
});

Given('the directory contains a knowledge graph file at {string}', (filePath) => {
  // This step is typically covered by the generic file creation above
  // But we can ensure the knowledge graph is properly formatted
  if (!testUtils.fileExists(filePath)) {
    const knowledgeGraphContent = `@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

<http://example.org/project/test> a kgen:Project ;
    rdfs:label "Test Project" ;
    dct:title "Test Project Title" ;
    dct:description "A test project for KGEN validation" ;
    kgen:version "1.0.0" ;
    kgen:hasComponent <http://example.org/component/test> .

<http://example.org/component/test> a kgen:Component ;
    rdfs:label "Test Component" ;
    dct:description "A test component" ;
    kgen:hasProperty "testProp" ;
    kgen:implementsInterface "TestInterface" ;
    kgen:hasMethod "testMethod" .`;

    testUtils.createFile(filePath, knowledgeGraphContent);
  }
});

Given('the directory contains a SHACL rules file at {string}', (filePath) => {
  if (!testUtils.fileExists(filePath)) {
    const shaclContent = `@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

kgen:ProjectShape a sh:NodeShape ;
    sh:targetClass kgen:Project ;
    sh:property [
        sh:path dct:title ;
        sh:minCount 1 ;
        sh:message "All projects must have a title" ;
    ] ;
    sh:property [
        sh:path rdfs:label ;
        sh:minCount 1 ;
        sh:message "All projects must have a label" ;
    ] ;
    sh:property [
        sh:path kgen:version ;
        sh:minCount 1 ;
        sh:datatype <http://www.w3.org/2001/XMLSchema#string> ;
        sh:message "All projects must have a version" ;
    ] .

kgen:ComponentShape a sh:NodeShape ;
    sh:targetClass kgen:Component ;
    sh:property [
        sh:path rdfs:label ;
        sh:minCount 1 ;
        sh:message "All components must have a label" ;
    ] ;
    sh:property [
        sh:path dct:description ;
        sh:minCount 1 ;
        sh:message "All components must have a description" ;
    ] .`;

    testUtils.createFile(filePath, shaclContent);
  }
});

Given('the directory contains a templates folder at {string}', (templatesPath) => {
  // Create the templates directory structure
  testUtils.createDirectories([
    templatesPath,
    `${templatesPath}/code`,
    `${templatesPath}/config`,
    `${templatesPath}/office`,
    `${templatesPath}/latex`
  ]);
  
  // Create some basic template files for testing
  const basicTemplates = {
    [`${templatesPath}/code/component.njk`]: `// Generated Component: {{ component.label }}
export class {{ component.name | pascalCase }} {
  constructor() {
    this.name = '{{ component.label }}';
    this.description = '{{ component.description }}';
  }
  
  {% for method in component.methods -%}
  {{ method.name }}() {
    // TODO: Implement {{ method.name }}
  }
  
  {% endfor -%}
}`,
    
    [`${templatesPath}/config/deployment.njk`]: `# Deployment Configuration for {{ project.label }}
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ project.name | kebabCase }}
  labels:
    app: {{ project.name | kebabCase }}
    version: "{{ project.version }}"
spec:
  replicas: 3
  selector:
    matchLabels:
      app: {{ project.name | kebabCase }}
  template:
    metadata:
      labels:
        app: {{ project.name | kebabCase }}
    spec:
      containers:
      - name: {{ project.name | kebabCase }}
        image: {{ project.name | kebabCase }}:{{ project.version }}
        ports:
        - containerPort: 8080`
  };
  
  // Create the template files
  Object.entries(basicTemplates).forEach(([path, content]) => {
    testUtils.createFile(path, content);
  });
});