/** @type {import('./packages/kgen-core/src/types').KgenConfig} */
export default {
  // Core configuration
  version: '1.0.0',
  
  // Git-first settings
  gitIntegration: true,
  commitTemplates: true,
  
  // Engine settings
  deterministic: true,
  reproducible: true,
  
  // Template directories
  templateDirs: ['templates', '.kgen/templates'],
  
  // Output settings
  outputDir: 'generated',
  
  // Ontology settings
  ontologyDir: 'ontologies',
  shaclValidation: true
};