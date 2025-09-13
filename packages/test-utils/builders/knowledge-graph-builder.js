/**
 * Knowledge Graph Builder
 * 
 * Builder for creating RDF/JSON-LD knowledge graphs
 */

export class KnowledgeGraphBuilder {
  constructor() {
    this.reset();
  }

  reset() {
    this.data = {
      "@context": {
        "rdfs": "http://www.w3.org/2000/01/rdf-schema#",
        "dct": "http://purl.org/dc/terms/",
        "kgen": "http://example.org/kgen#"
      },
      "@graph": []
    };
    return this;
  }

  withContext(context) {
    this.data["@context"] = { ...this.data["@context"], ...context };
    return this;
  }

  withNamespace(prefix, uri) {
    this.data["@context"][prefix] = uri;
    return this;
  }

  addNode(node) {
    this.data["@graph"].push(node);
    return this;
  }

  addProject(id, title, description) {
    return this.addNode({
      "@id": id,
      "@type": "kgen:Project",
      "dct:title": title,
      "dct:description": description
    });
  }

  addArtifact(id, title, outputPath, projectId = null) {
    const artifact = {
      "@id": id,
      "@type": "kgen:Artifact",
      "dct:title": title,
      "kgen:outputPath": outputPath
    };
    
    if (projectId) {
      // Add relationship to project
      const project = this.data["@graph"].find(node => node["@id"] === projectId);
      if (project) {
        project["kgen:hasArtifact"] = project["kgen:hasArtifact"] || [];
        if (Array.isArray(project["kgen:hasArtifact"])) {
          project["kgen:hasArtifact"].push({ "@id": id });
        } else {
          project["kgen:hasArtifact"] = [project["kgen:hasArtifact"], { "@id": id }];
        }
      }
    }
    
    return this.addNode(artifact);
  }

  addTemplate(id, title, templatePath, outputPath) {
    return this.addNode({
      "@id": id,
      "@type": "kgen:Template",
      "dct:title": title,
      "kgen:templatePath": templatePath,
      "kgen:outputPath": outputPath
    });
  }

  addCommand(id, name, description) {
    this.withNamespace("cli", "http://example.org/kgen/cli#");
    return this.addNode({
      "@id": id,
      "@type": "cli:Command",
      "dct:title": name,
      "dct:description": description
    });
  }

  addSubcommand(id, name, description, parentId = null) {
    this.withNamespace("cli", "http://example.org/kgen/cli#");
    
    const subcommand = {
      "@id": id,
      "@type": "cli:Subcommand",
      "dct:title": name,
      "dct:description": description
    };
    
    if (parentId) {
      const parent = this.data["@graph"].find(node => node["@id"] === parentId);
      if (parent) {
        parent["cli:hasSubcommand"] = parent["cli:hasSubcommand"] || [];
        if (Array.isArray(parent["cli:hasSubcommand"])) {
          parent["cli:hasSubcommand"].push({ "@id": id });
        } else {
          parent["cli:hasSubcommand"] = [parent["cli:hasSubcommand"], { "@id": id }];
        }
      }
    }
    
    return this.addNode(subcommand);
  }

  addArgument(id, name, type, description, required = false, commandId = null) {
    this.withNamespace("cli", "http://example.org/kgen/cli#");
    
    const argument = {
      "@id": id,
      "@type": "cli:Argument",
      "dct:title": name,
      "dct:description": description,
      "cli:type": type,
      "cli:required": required
    };
    
    if (commandId) {
      const command = this.data["@graph"].find(node => node["@id"] === commandId);
      if (command) {
        command["cli:hasArgument"] = command["cli:hasArgument"] || [];
        if (Array.isArray(command["cli:hasArgument"])) {
          command["cli:hasArgument"].push({ "@id": id });
        } else {
          command["cli:hasArgument"] = [command["cli:hasArgument"], { "@id": id }];
        }
      }
    }
    
    return this.addNode(argument);
  }

  addProvenance(activityId, agentId, entityId) {
    this.withNamespace("prov", "http://www.w3.org/ns/prov#");
    
    return this
      .addNode({
        "@id": activityId,
        "@type": "prov:Activity",
        "prov:startedAtTime": new Date().toISOString(),
        "prov:wasAssociatedWith": { "@id": agentId }
      })
      .addNode({
        "@id": agentId,
        "@type": "prov:SoftwareAgent",
        "rdfs:label": "KGEN"
      })
      .addNode({
        "@id": entityId,
        "@type": "prov:Entity",
        "prov:wasGeneratedBy": { "@id": activityId }
      });
  }

  // Preset graphs
  asBasicProject() {
    return this
      .addProject("kgen:BasicProject", "Basic Project", "A basic KGEN project")
      .addArtifact("kgen:BasicArtifact", "Basic Artifact", "generated/basic.txt", "kgen:BasicProject");
  }

  asCliProject() {
    return this
      .withNamespace("cli", "http://example.org/kgen/cli#")
      .addCommand("cli:GenerateCommand", "generate", "Generate artifacts from knowledge graphs")
      .addArgument("cli:GraphArgument", "graph", "string", "Path to knowledge graph file", true, "cli:GenerateCommand")
      .addSubcommand("cli:ValidateSubcommand", "validate", "Validate knowledge graphs", "cli:GenerateCommand");
  }

  asDocumentationProject() {
    return this
      .addProject("kgen:DocsProject", "Documentation Project", "Generate documentation")
      .addTemplate("kgen:ReadmeTemplate", "README Template", "_templates/docs/readme.njk", "README.md")
      .addTemplate("kgen:ApiTemplate", "API Template", "_templates/docs/api.njk", "docs/api.md")
      .addArtifact("kgen:ReadmeArtifact", "README File", "README.md", "kgen:DocsProject")
      .addArtifact("kgen:ApiArtifact", "API Documentation", "docs/api.md", "kgen:DocsProject");
  }

  asComplexProject() {
    return this
      .withNamespace("prov", "http://www.w3.org/ns/prov#")
      .asBasicProject()
      .addTemplate("kgen:MainTemplate", "Main Template", "_templates/main.njk", "src/main.js")
      .addArtifact("kgen:MainArtifact", "Main File", "src/main.js", "kgen:BasicProject")
      .addProvenance("kgen:GenerationActivity", "kgen:KgenAgent", "kgen:MainArtifact");
  }

  // Utility methods
  findNode(id) {
    return this.data["@graph"].find(node => node["@id"] === id);
  }

  updateNode(id, updates) {
    const node = this.findNode(id);
    if (node) {
      Object.assign(node, updates);
    }
    return this;
  }

  removeNode(id) {
    this.data["@graph"] = this.data["@graph"].filter(node => node["@id"] !== id);
    return this;
  }

  getNodesByType(type) {
    return this.data["@graph"].filter(node => node["@type"] === type);
  }

  // Build methods
  build() {
    return JSON.parse(JSON.stringify(this.data));
  }

  buildAsTurtle() {
    // Simple conversion to Turtle format
    // In a real implementation, you'd use a proper JSON-LD to Turtle converter
    let turtle = '';
    
    // Add prefixes
    for (const [prefix, uri] of Object.entries(this.data['@context'])) {
      turtle += `@prefix ${prefix}: <${uri}> .\n`;
    }
    turtle += '\n';
    
    // Add triples
    for (const node of this.data['@graph']) {
      turtle += `${node['@id']} a ${node['@type']} ;\n`;
      
      for (const [key, value] of Object.entries(node)) {
        if (key !== '@id' && key !== '@type') {
          if (typeof value === 'string') {
            turtle += `  ${key} "${value}" ;\n`;
          } else if (value['@id']) {
            turtle += `  ${key} ${value['@id']} ;\n`;
          }
        }
      }
      
      turtle = turtle.slice(0, -2) + ' .\n\n'; // Remove last semicolon and add period
    }
    
    return turtle;
  }

  buildMany(count) {
    const graphs = [];
    for (let i = 0; i < count; i++) {
      const graph = this.build();
      // Update IDs to make them unique
      graph['@graph'].forEach(node => {
        if (node['@id']) {
          node['@id'] = node['@id'].replace(/([^:]+)$/, `$1-${i}`);
        }
      });
      graphs.push(graph);
    }
    return graphs;
  }

  // Validation
  validate() {
    const errors = [];
    
    if (!this.data['@context']) {
      errors.push('Missing @context');
    }
    
    if (!this.data['@graph'] || !Array.isArray(this.data['@graph'])) {
      errors.push('Missing or invalid @graph');
    }
    
    for (const node of this.data['@graph']) {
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

  buildValid() {
    const validation = this.validate();
    if (!validation.valid) {
      throw new Error(`Invalid knowledge graph: ${validation.errors.join(', ')}`);
    }
    return this.build();
  }
}

// Convenience factory function
export function createKnowledgeGraph() {
  return new KnowledgeGraphBuilder();
}