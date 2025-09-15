import { describe, it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseFrontmatter,
  buildStore,
  validateShacl,
  runSelect,
  renderReport
} from '../src/mini-engine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

describe('Mini-Engine Core Tests', () => {

  describe('parseFrontmatter', () => {
    it('should parse valid YAML frontmatter', () => {
      const markdown = `---
title: Test Report
version: "1.0.0"
metadata:
  author: Test Author
---

# Report Content

This is the body content.`;

      const result = parseFrontmatter(markdown);

      expect(result.frontmatter.title).toBe('Test Report');
      expect(result.frontmatter.version).toBe('1.0.0');
      expect(result.frontmatter.metadata.author).toBe('Test Author');
      expect(result.body).toContain('# Report Content');
      expect(result.body).toContain('This is the body content.');
    });

    it('should handle empty frontmatter with body', () => {
      const markdown = `---
---

Body content only`;

      const result = parseFrontmatter(markdown);
      expect(result.frontmatter).toEqual({});
      expect(result.body).toContain('Body content only');
    });
  });

  describe('buildStore', () => {
    it('should build RDF store from Turtle', () => {
      const ttl = `
@prefix ex: <http://example.org/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

ex:Subject1 rdfs:label "Test Subject" .
ex:Subject1 ex:hasValue 42 .
`;

      const store = buildStore([ttl], 'http://example.org/');
      const quads = [...store];

      expect(quads.length).toBeGreaterThan(0);
      expect(quads.some(q =>
        q.subject.value === 'http://example.org/Subject1' &&
        q.predicate.value === 'http://www.w3.org/2000/01/rdf-schema#label'
      )).toBe(true);
    });
  });

  describe('validateShacl', () => {
    it('should validate conforming data', async () => {
      const data = `
@prefix ex: <http://example.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:ValidPerson a ex:Person ;
  ex:name "John Doe" ;
  ex:age 30 .
`;

      const shapes = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:PersonShape a sh:NodeShape ;
  sh:targetClass ex:Person ;
  sh:property [
    sh:path ex:name ;
    sh:datatype xsd:string ;
    sh:minCount 1
  ] ;
  sh:property [
    sh:path ex:age ;
    sh:datatype xsd:integer ;
    sh:minCount 1
  ] .
`;

      const store = buildStore([data], 'http://example.org/');
      const result = await validateShacl(store, shapes);

      expect(result.conforms).toBe(true);
    });

    it('should detect SHACL violations', async () => {
      const data = `
@prefix ex: <http://example.org/> .

ex:InvalidPerson a ex:Person ;
  ex:name "John Doe" .
# Missing required age property
`;

      const shapes = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.org/> .

ex:PersonShape a sh:NodeShape ;
  sh:targetClass ex:Person ;
  sh:property [
    sh:path ex:name ;
    sh:minCount 1
  ] ;
  sh:property [
    sh:path ex:age ;
    sh:minCount 1
  ] .
`;

      const store = buildStore([data], 'http://example.org/');
      const result = await validateShacl(store, shapes);

      expect(result.conforms).toBe(false);
    });
  });

  describe('runSelect', () => {
    it('should execute basic SELECT query', async () => {
      const data = `
@prefix ex: <http://example.org/> .

ex:Item1 ex:price 100 .
ex:Item2 ex:price 200 .
ex:Item3 ex:price 150 .
`;

      const sparql = `
PREFIX ex: <http://example.org/>

SELECT ?item ?price
WHERE {
  ?item ex:price ?price .
}
`;

      const store = buildStore([data], 'http://example.org/');
      const results = await runSelect(store, sparql);

      expect(results).toHaveLength(3);
      expect(results.map(r => r.price)).toContain(100);
      expect(results.map(r => r.price)).toContain(150);
      expect(results.map(r => r.price)).toContain(200);
    });

    it('should handle aggregation queries', async () => {
      const data = `
@prefix ex: <http://example.org/> .

[] ex:type "sale" ; ex:amount 100 .
[] ex:type "sale" ; ex:amount 200 .
[] ex:type "sale" ; ex:amount 150 .
[] ex:type "expense" ; ex:amount 50 .
[] ex:type "expense" ; ex:amount 75 .
`;

      const sparql = `
PREFIX ex: <http://example.org/>

SELECT ?type (SUM(?amount) AS ?total) (COUNT(?amount) AS ?count)
WHERE {
  ?transaction ex:type ?type ;
               ex:amount ?amount .
}
GROUP BY ?type
`;

      const store = buildStore([data], 'http://example.org/');
      const results = await runSelect(store, sparql);

      expect(results).toHaveLength(2);

      const sales = results.find(r => r.type === 'sale');
      expect(sales.total).toBe(450);
      expect(sales.count).toBe(3);

      const expenses = results.find(r => r.type === 'expense');
      expect(expenses.total).toBe(125);
      expect(expenses.count).toBe(2);
    });

    it('should convert datatypes correctly', async () => {
      const data = `
@prefix ex: <http://example.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:TestData
  ex:boolTrue "true"^^xsd:boolean ;
  ex:boolFalse "false"^^xsd:boolean ;
  ex:integer "42"^^xsd:integer ;
  ex:decimal "123.45"^^xsd:decimal ;
  ex:string "plain string" .
`;

      const sparql = `
PREFIX ex: <http://example.org/>

SELECT ?boolTrue ?boolFalse ?integer ?decimal ?string
WHERE {
  ex:TestData
    ex:boolTrue ?boolTrue ;
    ex:boolFalse ?boolFalse ;
    ex:integer ?integer ;
    ex:decimal ?decimal ;
    ex:string ?string .
}
`;

      const store = buildStore([data], 'http://example.org/');
      const results = await runSelect(store, sparql);

      expect(results).toHaveLength(1);
      const row = results[0];

      expect(row.boolTrue).toBe(true);
      expect(row.boolFalse).toBe(false);
      expect(row.integer).toBe(42);
      expect(row.decimal).toBe(123.45);
      expect(row.string).toBe('plain string');
    });
  });

  describe('renderReport - Full Integration', () => {
    it('should render the actual financial report from assets', async () => {
      // Load actual assets
      const templateMd = await readFile(resolve(__dirname, '../assets/template.md'), 'utf8');
      const ontologyTtl = await readFile(resolve(__dirname, '../assets/ontology.ttl'), 'utf8');
      const factsTtl = await readFile(resolve(__dirname, '../assets/facts.ttl'), 'utf8');
      const shapesTtl = await readFile(resolve(__dirname, '../assets/shapes.ttl'), 'utf8');
      const sparql = await readFile(resolve(__dirname, '../assets/query.sparql'), 'utf8');

      const result = await renderReport({
        templateMd,
        dataTtls: [ontologyTtl, factsTtl],
        shapesTtl,
        sparql,
        baseIRI: 'https://kgen.dev/'
      });

      // Check key parts of the report
      expect(result).toContain('Consolidated Financial Report');
      expect(result).toContain('Global Widgets Inc.');
      expect(result).toContain('Q4 2025');

      // Check that calculations were performed
      expect(result).toContain('720000'); // Gross Revenue
      expect(result).toContain('670000'); // Consolidated Revenue
      expect(result).toContain('390000'); // Gross Profit
      expect(result).toContain('248000'); // Net Income
      expect(result).toContain('304800'); // EBITDA
      expect(result).toContain('PASS');   // Debt Covenant
    });

    it('should handle financial report with custom data', async () => {
      const templateMd = `---
company: Test Corp
period: Q1 2025
---

# Financial Report - {{ company }}

Period: {{ period }}

## Summary
{% if queries.financials and queries.financials[0] %}
Total Revenue: {{ queries.financials[0].totalRevenue }}
Total Expenses: {{ queries.financials[0].totalExpenses }}
Net Income: {{ queries.financials[0].netIncome }}
{% else %}
No financial data available.
{% endif %}
`;

      const dataTtl = `
@prefix fin: <https://kgen.dev/ontologies/finance#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

[] a fin:Transaction ; fin:type fin:Revenue ; fin:amount "100000"^^xsd:decimal .
[] a fin:Transaction ; fin:type fin:Expense ; fin:amount "60000"^^xsd:decimal .
`;

      const shapesTtl = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
# Minimal validation
`;

      const sparql = `
PREFIX fin: <https://kgen.dev/ontologies/finance#>

SELECT
  (COALESCE(SUM(?rev), 0) AS ?totalRevenue)
  (COALESCE(SUM(?exp), 0) AS ?totalExpenses)
  ((COALESCE(SUM(?rev), 0) - COALESCE(SUM(?exp), 0)) AS ?netIncome)
WHERE {
  OPTIONAL {
    ?t1 fin:type fin:Revenue ;
        fin:amount ?rev .
  }
  OPTIONAL {
    ?t2 fin:type fin:Expense ;
        fin:amount ?exp .
  }
}
`;

      const result = await renderReport({
        templateMd,
        dataTtls: [dataTtl],
        shapesTtl,
        sparql,
        baseIRI: 'https://kgen.dev/'
      });

      expect(result).toContain('Financial Report - Test Corp');
      expect(result).toContain('Period: Q1 2025');
      expect(result).toContain('Total Revenue: 100000');
      expect(result).toContain('Total Expenses: 60000');
      expect(result).toContain('Net Income: 40000');
    });

    it('should fail when SHACL validation fails', async () => {
      const templateMd = `---
title: Test
---
Content`;

      const dataTtl = `
@prefix ex: <http://example.org/> .

ex:Invalid a ex:Person .
# Missing required name
`;

      const shapesTtl = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.org/> .

ex:PersonShape a sh:NodeShape ;
  sh:targetClass ex:Person ;
  sh:property [
    sh:path ex:name ;
    sh:minCount 1
  ] .
`;

      const sparql = `SELECT * WHERE { ?s ?p ?o }`;

      await expect(renderReport({
        templateMd,
        dataTtls: [dataTtl],
        shapesTtl,
        sparql,
        baseIRI: 'http://example.org/'
      })).rejects.toThrow('SHACL failed');
    });
  });

  describe('Real-world Use Cases', () => {
    it('should handle multi-entity consolidation', async () => {
      const templateMd = `---
title: Group Consolidation
entities:
  - Parent
  - SubA
  - SubB
---

# {{ title }}

## Entity Performance
{% for row in queries.financials %}
- {{ row.entity }}: Revenue {{ row.revenue }}, Profit {{ row.profit }}
{% endfor %}

Total Group Revenue: {% set total = 0 %}{% for row in queries.financials %}{% set total = total + row.revenue %}{% endfor %}{{ total }}
`;

      const dataTtl = `
@prefix fin: <https://kgen.dev/ontologies/finance#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

[] fin:entity "Parent" ; fin:revenue "500000"^^xsd:decimal ; fin:expenses "400000"^^xsd:decimal .
[] fin:entity "SubA" ; fin:revenue "300000"^^xsd:decimal ; fin:expenses "250000"^^xsd:decimal .
[] fin:entity "SubB" ; fin:revenue "200000"^^xsd:decimal ; fin:expenses "150000"^^xsd:decimal .
`;

      const shapesTtl = `@prefix sh: <http://www.w3.org/ns/shacl#> .`;

      const sparql = `
PREFIX fin: <https://kgen.dev/ontologies/finance#>

SELECT ?entity ?revenue (?revenue - ?expenses AS ?profit)
WHERE {
  ?t fin:entity ?entity ;
     fin:revenue ?revenue ;
     fin:expenses ?expenses .
}
ORDER BY ?entity
`;

      const result = await renderReport({
        templateMd,
        dataTtls: [dataTtl],
        shapesTtl,
        sparql,
        baseIRI: 'https://kgen.dev/'
      });

      expect(result).toContain('Group Consolidation');
      expect(result).toContain('Parent: Revenue 500000, Profit 100000');
      expect(result).toContain('SubA: Revenue 300000, Profit 50000');
      expect(result).toContain('SubB: Revenue 200000, Profit 50000');
      expect(result).toContain('Total Group Revenue: 1000000');
    });

    it('should handle empty query results gracefully', async () => {
      const templateMd = `---
title: Empty Report
---

# {{ title }}

{% if queries.financials and queries.financials.length > 0 %}
Data found: {{ queries.financials.length }} records
{% else %}
No data available for this period.
{% endif %}
`;

      const dataTtl = `@prefix ex: <http://example.org/> .`;
      const shapesTtl = `@prefix sh: <http://www.w3.org/ns/shacl#> .`;
      const sparql = `
SELECT ?item WHERE {
  ?item a <http://example.org/NonExistent>
}`;

      const result = await renderReport({
        templateMd,
        dataTtls: [dataTtl],
        shapesTtl,
        sparql,
        baseIRI: 'http://example.org/'
      });

      expect(result).toContain('Empty Report');
      expect(result).toContain('No data available for this period.');
    });
  });
});