/**
 * SHACL Rules Test Fixtures
 * 
 * Provides sample SHACL rules for testing knowledge graph validation
 * and constraint checking in KGEN.
 */

/**
 * Basic project validation rules
 */
export const PROJECT_GATES_SHACL = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

# Project shape - ensures all projects have required properties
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
    sh:path dct:description ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:minLength 10 ;
    sh:maxLength 500 ;
    sh:message "Project must have a description between 10 and 500 characters" ;
  ] ;
  sh:property [
    sh:path kgen:version ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:pattern "^\\d+\\.\\d+\\.\\d+$" ;
    sh:message "Project version must follow semantic versioning (e.g., 1.0.0)" ;
  ] ;
  sh:property [
    sh:path kgen:status ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:in ( "active" "deprecated" "archived" ) ;
    sh:message "Project status must be one of: active, deprecated, archived" ;
  ] .
`

/**
 * Component validation rules
 */
export const COMPONENT_VALIDATION_SHACL = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

# Component shape - validates component definitions
kgen:ComponentShape
  a sh:NodeShape ;
  sh:targetClass kgen:Component ;
  sh:property [
    sh:path dct:title ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:minLength 3 ;
    sh:maxLength 50 ;
    sh:message "Component must have a title between 3 and 50 characters" ;
  ] ;
  sh:property [
    sh:path dct:description ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:minLength 10 ;
    sh:maxLength 200 ;
    sh:message "Component description must be between 10 and 200 characters" ;
  ] ;
  sh:property [
    sh:path kgen:implements ;
    sh:minCount 1 ;
    sh:class kgen:Interface ;
    sh:message "Component must implement at least one interface" ;
  ] ;
  sh:property [
    sh:path kgen:dependsOn ;
    sh:class kgen:Component ;
    sh:message "Component dependencies must reference other components" ;
  ] .

# Interface shape - validates interface definitions  
kgen:InterfaceShape
  a sh:NodeShape ;
  sh:targetClass kgen:Interface ;
  sh:property [
    sh:path dct:title ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:pattern ".*Interface$" ;
    sh:message "Interface title must end with 'Interface'" ;
  ] ;
  sh:property [
    sh:path kgen:hasMethod ;
    sh:minCount 1 ;
    sh:class kgen:Method ;
    sh:message "Interface must define at least one method" ;
  ] .
`

/**
 * Security constraints
 */
export const SECURITY_CONSTRAINTS_SHACL = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

# Security validation rules
kgen:SecurityMethodShape
  a sh:NodeShape ;
  sh:targetClass kgen:Method ;
  sh:property [
    sh:path kgen:requiresAuth ;
    sh:minCount 1 ;
    sh:datatype xsd:boolean ;
    sh:message "All methods must specify authentication requirement" ;
  ] ;
  sh:property [
    sh:path kgen:httpMethod ;
    sh:in ( "GET" "POST" "PUT" "DELETE" "PATCH" ) ;
    sh:message "HTTP method must be one of: GET, POST, PUT, DELETE, PATCH" ;
  ] .

# Sensitive data validation
kgen:SensitiveDataShape
  a sh:NodeShape ;
  sh:targetClass kgen:Field ;
  sh:sparql [
    sh:message "Sensitive fields must be encrypted" ;
    sh:select """
      SELECT ?this WHERE {
        ?this a kgen:Field ;
              kgen:type ?type ;
              kgen:sensitive true .
        FILTER NOT EXISTS { ?this kgen:encrypted true }
        FILTER(?type IN ("password", "ssn", "creditCard"))
      }
    """ ;
  ] .

# API endpoint security
kgen:APIEndpointShape
  a sh:NodeShape ;
  sh:targetClass kgen:Endpoint ;
  sh:property [
    sh:path kgen:httpMethod ;
    sh:in ( "GET" "POST" "PUT" "DELETE" "PATCH" "HEAD" "OPTIONS" ) ;
    sh:message "Invalid HTTP method" ;
  ] ;
  sh:sparql [
    sh:message "Mutating endpoints must require authentication" ;
    sh:select """
      SELECT ?this WHERE {
        ?this a kgen:Endpoint ;
              kgen:httpMethod ?method .
        FILTER(?method IN ("POST", "PUT", "DELETE", "PATCH"))
        FILTER NOT EXISTS { ?this kgen:requiresAuth true }
      }
    """ ;
  ] .
`

/**
 * Business rules validation
 */
export const BUSINESS_RULES_SHACL = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

# User validation rules
kgen:UserShape
  a sh:NodeShape ;
  sh:targetClass kgen:User ;
  sh:property [
    sh:path kgen:username ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:minLength 3 ;
    sh:maxLength 20 ;
    sh:pattern "^[a-zA-Z0-9_]+$" ;
    sh:message "Username must be 3-20 characters, alphanumeric and underscore only" ;
  ] ;
  sh:property [
    sh:path kgen:email ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:pattern "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$" ;
    sh:message "Email must be a valid email address" ;
  ] ;
  sh:property [
    sh:path kgen:age ;
    sh:datatype xsd:integer ;
    sh:minInclusive 13 ;
    sh:maxInclusive 120 ;
    sh:message "User age must be between 13 and 120" ;
  ] .

# Project versioning rules
kgen:ProjectVersioningShape
  a sh:NodeShape ;
  sh:targetClass kgen:Project ;
  sh:sparql [
    sh:message "Active projects must have version 1.0.0 or higher" ;
    sh:select """
      SELECT ?this WHERE {
        ?this a kgen:Project ;
              kgen:status "active" ;
              kgen:version ?version .
        FILTER(
          !REGEX(?version, "^[1-9]\\d*\\.\\d+\\.\\d+$") &&
          !REGEX(?version, "^0\\.[1-9]\\d*\\.\\d+$") &&
          !REGEX(?version, "^0\\.0\\.[1-9]\\d*$")
        )
      }
    """ ;
  ] .

# Dependency cycle detection
kgen:DependencyCycleShape
  a sh:NodeShape ;
  sh:targetClass kgen:Component ;
  sh:sparql [
    sh:message "Components cannot have circular dependencies" ;
    sh:select """
      SELECT ?this WHERE {
        ?this a kgen:Component ;
              kgen:dependsOn+ ?this .
      }
    """ ;
  ] .
`

/**
 * Template validation rules
 */
export const TEMPLATE_VALIDATION_SHACL = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

# Template shape validation
kgen:TemplateShape
  a sh:NodeShape ;
  sh:targetClass kgen:Template ;
  sh:property [
    sh:path dct:title ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:message "Template must have a title" ;
  ] ;
  sh:property [
    sh:path kgen:path ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:pattern "^_templates/.+\\.(njk|hbs|mustache)$" ;
    sh:message "Template path must be in _templates/ and have valid extension" ;
  ] ;
  sh:property [
    sh:path kgen:output ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:message "Template must specify output path" ;
  ] .

# Office template validation
kgen:OfficeTemplateShape
  a sh:NodeShape ;
  sh:targetClass kgen:OfficeTemplate ;
  sh:property [
    sh:path kgen:format ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:in ( "docx" "pptx" "xlsx" ) ;
    sh:message "Office template format must be docx, pptx, or xlsx" ;
  ] ;
  sh:property [
    sh:path kgen:output ;
    sh:pattern "\\.(docx|pptx|xlsx)$" ;
    sh:message "Office template output must match format extension" ;
  ] .

# LaTeX template validation  
kgen:LaTeXTemplateShape
  a sh:NodeShape ;
  sh:targetClass kgen:LaTeXTemplate ;
  sh:property [
    sh:path kgen:format ;
    sh:hasValue "latex" ;
    sh:message "LaTeX template must have format 'latex'" ;
  ] ;
  sh:property [
    sh:path kgen:output ;
    sh:pattern "\\.tex$" ;
    sh:message "LaTeX template output must have .tex extension" ;
  ] .
`

/**
 * Invalid SHACL (for error testing)
 */
export const INVALID_SHACL = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix kgen: <http://example.org/kgen#> .

# Invalid SHACL - missing required properties
kgen:InvalidShape
  a sh:NodeShape ;
  # Missing sh:targetClass
  sh:property [
    # Missing sh:path
    sh:minCount 1 ;
  ] .
`

/**
 * Strict validation rules (for production)
 */
export const STRICT_VALIDATION_SHACL = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

# Strict project validation for production
kgen:StrictProjectShape
  a sh:NodeShape ;
  sh:targetClass kgen:Project ;
  sh:closed true ;
  sh:ignoredProperties ( rdf:type ) ;
  sh:property [
    sh:path dct:title ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:minLength 3 ;
    sh:maxLength 50 ;
    sh:severity sh:Violation ;
  ] ;
  sh:property [
    sh:path dct:description ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:minLength 20 ;
    sh:maxLength 200 ;
    sh:severity sh:Violation ;
  ] ;
  sh:property [
    sh:path kgen:version ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:pattern "^[1-9]\\d*\\.\\d+\\.\\d+$" ;
    sh:severity sh:Violation ;
    sh:message "Production projects must have version 1.0.0 or higher" ;
  ] ;
  sh:property [
    sh:path dct:creator ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:string ;
    sh:severity sh:Violation ;
    sh:message "Production projects must specify creator" ;
  ] ;
  sh:property [
    sh:path dct:created ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:datatype xsd:dateTime ;
    sh:severity sh:Violation ;
  ] .
`

/**
 * Generate SHACL rule variations
 */
export function generateShaclVariations(baseShacl: string, variations: Array<{
  severity?: 'Violation' | 'Warning' | 'Info'
  minLength?: number
  maxLength?: number
  pattern?: string
  required?: boolean
}>): string[] {
  return variations.map(variation => {
    let result = baseShacl
    
    if (variation.severity) {
      result = result.replace(/sh:severity sh:\w+/g, `sh:severity sh:${variation.severity}`)
    }
    
    if (variation.minLength !== undefined) {
      result = result.replace(/sh:minLength \d+/g, `sh:minLength ${variation.minLength}`)
    }
    
    if (variation.maxLength !== undefined) {
      result = result.replace(/sh:maxLength \d+/g, `sh:maxLength ${variation.maxLength}`)
    }
    
    if (variation.pattern) {
      result = result.replace(/sh:pattern "[^"]*"/g, `sh:pattern "${variation.pattern}"`)
    }
    
    if (variation.required !== undefined) {
      const minCount = variation.required ? 1 : 0
      result = result.replace(/sh:minCount \d+/g, `sh:minCount ${minCount}`)
    }
    
    return result
  })
}