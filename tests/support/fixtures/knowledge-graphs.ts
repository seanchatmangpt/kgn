/**
 * Knowledge Graph Test Fixtures
 * 
 * Provides sample knowledge graphs in RDF/Turtle format for testing
 * KGEN's knowledge graph processing capabilities.
 */

/**
 * Basic project knowledge graph
 */
export const BASIC_PROJECT_TTL = `
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

kgen:TestProject a kgen:Project ;
    dct:title "Test Project" ;
    dct:description "A test project for KGEN validation" ;
    dct:created "2024-01-01T00:00:00Z" ;
    kgen:version "1.0.0" ;
    kgen:status "active" .
`

/**
 * Project without required title (for SHACL validation testing)
 */
export const PROJECT_NO_TITLE_TTL = `
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

kgen:TestProject a kgen:Project ;
    dct:description "A test project without a title" ;
    dct:created "2024-01-01T00:00:00Z" ;
    kgen:version "1.0.0" ;
    kgen:status "active" .
`

/**
 * Complex project with components and dependencies
 */
export const COMPLEX_PROJECT_TTL = `
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

kgen:TestProject a kgen:Project ;
    dct:title "Complex Test Project" ;
    dct:description "A complex project with multiple components" ;
    dct:created "2024-01-01T00:00:00Z" ;
    kgen:version "2.0.0" ;
    kgen:status "active" ;
    kgen:hasComponent kgen:Component1, kgen:Component2, kgen:Component3 .

kgen:Component1 a kgen:Component ;
    dct:title "Authentication Component" ;
    dct:description "Handles user authentication" ;
    kgen:implements kgen:AuthInterface ;
    kgen:dependsOn kgen:Component2 .

kgen:Component2 a kgen:Component ;
    dct:title "Database Component" ;
    dct:description "Database access layer" ;
    kgen:implements kgen:DatabaseInterface .

kgen:Component3 a kgen:Component ;
    dct:title "API Component" ;
    dct:description "REST API endpoints" ;
    kgen:implements kgen:APIInterface ;
    kgen:dependsOn kgen:Component1, kgen:Component2 .

kgen:AuthInterface a kgen:Interface ;
    dct:title "Authentication Interface" ;
    kgen:hasMethod kgen:login, kgen:logout .

kgen:DatabaseInterface a kgen:Interface ;
    dct:title "Database Interface" ;
    kgen:hasMethod kgen:query, kgen:insert, kgen:update, kgen:delete .

kgen:APIInterface a kgen:Interface ;
    dct:title "API Interface" ;
    kgen:hasEndpoint kgen:GetUsers, kgen:CreateUser, kgen:UpdateUser .
`

/**
 * Office document metadata
 */
export const OFFICE_DOCUMENT_TTL = `
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

kgen:ProjectReport a kgen:Document ;
    dct:title "Project Status Report" ;
    dct:description "Quarterly status report for the project" ;
    dct:created "2024-01-01T00:00:00Z" ;
    dct:creator "Project Manager" ;
    kgen:format "docx" ;
    kgen:template "office/report" ;
    kgen:hasSection kgen:ExecutiveSummary, kgen:Progress, kgen:Risks, kgen:NextSteps .

kgen:ExecutiveSummary a kgen:Section ;
    dct:title "Executive Summary" ;
    kgen:order 1 ;
    kgen:content "The project is proceeding on schedule with all major milestones met." .

kgen:Progress a kgen:Section ;
    dct:title "Progress" ;
    kgen:order 2 ;
    kgen:hasSubsection kgen:Completed, kgen:InProgress .

kgen:Completed a kgen:Subsection ;
    dct:title "Completed Tasks" ;
    kgen:order 1 ;
    kgen:hasTask kgen:Task1, kgen:Task2 .

kgen:Task1 a kgen:Task ;
    dct:title "Setup Development Environment" ;
    kgen:status "completed" ;
    kgen:completedDate "2024-01-15T00:00:00Z" .
`

/**
 * LaTeX document structure
 */
export const LATEX_DOCUMENT_TTL = `
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

kgen:AcademicPaper a kgen:Document ;
    dct:title "KGEN: Knowledge Graph Enhanced Code Generation" ;
    dct:description "Research paper on KGEN methodology" ;
    dct:creator "Research Team" ;
    kgen:format "latex" ;
    kgen:template "latex/academic-paper" ;
    kgen:documentClass "article" ;
    kgen:hasAuthor kgen:Author1, kgen:Author2 ;
    kgen:hasSection kgen:Abstract, kgen:Introduction, kgen:Methodology, kgen:Results, kgen:Conclusion .

kgen:Author1 a kgen:Author ;
    kgen:name "Dr. Jane Smith" ;
    kgen:affiliation "University of Technology" ;
    kgen:email "jane.smith@university.edu" .

kgen:Abstract a kgen:Section ;
    dct:title "Abstract" ;
    kgen:order 0 ;
    kgen:content "This paper presents KGEN, a novel approach to code generation using knowledge graphs." .

kgen:Introduction a kgen:Section ;
    dct:title "Introduction" ;
    kgen:order 1 ;
    kgen:content "Code generation has been a long-standing challenge in software engineering." .
`

/**
 * Code generation metadata
 */
export const CODE_GENERATION_TTL = `
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

kgen:UserService a kgen:Service ;
    dct:title "User Service" ;
    dct:description "Service for managing user operations" ;
    kgen:package "com.example.services" ;
    kgen:hasMethod kgen:CreateUser, kgen:GetUser, kgen:UpdateUser, kgen:DeleteUser .

kgen:CreateUser a kgen:Method ;
    dct:title "Create User" ;
    kgen:httpMethod "POST" ;
    kgen:path "/users" ;
    kgen:hasParameter kgen:UserData ;
    kgen:returns kgen:User .

kgen:UserData a kgen:DataType ;
    dct:title "User Data" ;
    kgen:hasField kgen:Username, kgen:Email, kgen:Password .

kgen:Username a kgen:Field ;
    dct:title "Username" ;
    kgen:type "string" ;
    kgen:required true ;
    kgen:minLength 3 ;
    kgen:maxLength 50 .

kgen:User a kgen:Entity ;
    dct:title "User" ;
    kgen:hasField kgen:Id, kgen:Username, kgen:Email, kgen:CreatedAt .

kgen:Id a kgen:Field ;
    dct:title "User ID" ;
    kgen:type "integer" ;
    kgen:primary true .
`

/**
 * Invalid knowledge graph (for error testing)
 */
export const INVALID_TTL = `
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .

This is not valid turtle syntax
kgen:TestProject missing predicate and object
`

/**
 * Knowledge graph with production flag
 */
export const PRODUCTION_PROJECT_TTL = `
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

kgen:ProductionProject a kgen:Project ;
    dct:title "Production Project" ;
    dct:description "A production-ready project" ;
    kgen:version "1.0.0" ;
    kgen:environment "production" ;
    kgen:isProduction true ;
    kgen:status "active" .
`

/**
 * Generate knowledge graph variations
 */
export function generateProjectVariations(baseProject: string, variations: Array<{
  title?: string
  description?: string
  version?: string
  status?: string
  environment?: string
}>): string[] {
  return variations.map(variation => {
    let result = baseProject
    
    if (variation.title) {
      result = result.replace(/dct:title "[^"]*"/, `dct:title "${variation.title}"`)
    }
    
    if (variation.description) {
      result = result.replace(/dct:description "[^"]*"/, `dct:description "${variation.description}"`)
    }
    
    if (variation.version) {
      result = result.replace(/kgen:version "[^"]*"/, `kgen:version "${variation.version}"`)
    }
    
    if (variation.status) {
      result = result.replace(/kgen:status "[^"]*"/, `kgen:status "${variation.status}"`)
    }
    
    if (variation.environment) {
      result = result.replace(/kgen:environment "[^"]*"/, `kgen:environment "${variation.environment}"`)
    }
    
    return result
  })
}