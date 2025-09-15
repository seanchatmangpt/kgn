import { describe, it, expect, beforeEach } from 'vitest';
import {
  parseFrontmatter,
  buildStore,
  validateShacl,
  runSelect,
  renderReport
} from '../src/mini-engine.js';

describe('Mini-Engine Unit Tests', () => {

  describe('parseFrontmatter', () => {
    it('should parse valid YAML frontmatter', () => {
      const markdown = `---
title: Test Report
version: "1.0.0"
metadata:
  author: Test Author
  date: 2025-01-01
---

# Report Content

This is the body content.`;

      const result = parseFrontmatter(markdown);

      expect(result.frontmatter).toEqual({
        title: 'Test Report',
        version: '1.0.0',
        metadata: {
          author: 'Test Author',
          date: '2025-01-01'
        }
      });
      expect(result.body).toContain('# Report Content');
      expect(result.body).toContain('This is the body content.');
    });

    it('should handle complex nested YAML structures', () => {
      const markdown = `---
apiVersion: v1
kind: Report
spec:
  templates:
    - name: financial
      params:
        currency: USD
        precision: 2
  queries:
    - id: q1
      sparql: SELECT * WHERE {}
arrays:
  - item1
  - item2
---

Body content`;

      const result = parseFrontmatter(markdown);

      expect(result.frontmatter.spec.templates[0].params.currency).toBe('USD');
      expect(result.frontmatter.arrays).toHaveLength(2);
    });

    it('should throw error when frontmatter is missing', () => {
      const markdown = `# No Frontmatter
Just content`;

      expect(() => parseFrontmatter(markdown)).toThrow('front matter required');
    });

    it('should handle empty frontmatter with body', () => {
      const markdown = `---
---

Body content only`;

      const result = parseFrontmatter(markdown);
      expect(result.frontmatter).toEqual({});
      expect(result.body).toContain('Body content only');
    });

    it('should handle special characters in frontmatter', () => {
      const markdown = `---
title: "Report: Q4 2025"
description: "Consolidated report with 'quotes' and special chars: $, %, &"
unicode: "测试 🚀 données"
---

Content`;

      const result = parseFrontmatter(markdown);
      expect(result.frontmatter.title).toBe('Report: Q4 2025');
      expect(result.frontmatter.unicode).toBe('测试 🚀 données');
    });
  });

  describe('buildStore', () => {
    it('should build RDF store from single Turtle file', () => {
      const ttl = `
@prefix ex: <http://example.org/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

ex:Subject1 rdfs:label "Test Subject" .
ex:Subject1 ex:hasValue 42 .
`;

      const store = buildStore([ttl], 'http://example.org/');

      // Store should contain the quads
      const quads = [...store];
      expect(quads.length).toBeGreaterThan(0);
      expect(quads.some(q =>
        q.subject.value === 'http://example.org/Subject1' &&
        q.predicate.value === 'http://www.w3.org/2000/01/rdf-schema#label'
      )).toBe(true);
    });

    it('should merge multiple Turtle files', () => {
      const ontology = `
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix ex: <http://example.org/> .

ex:MyOntology a owl:Ontology .
ex:Class1 a owl:Class .
`;

      const data = `
@prefix ex: <http://example.org/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .

ex:Instance1 a ex:Class1 .
ex:Instance2 a ex:Class1 .
`;

      const store = buildStore([ontology, data], 'http://example.org/');
      const quads = [...store];

      // Should contain both ontology and instance data
      expect(quads.some(q => q.object.value === 'http://www.w3.org/2002/07/owl#Ontology')).toBe(true);
      expect(quads.some(q => q.subject.value === 'http://example.org/Instance1')).toBe(true);
    });

    it('should handle blank nodes correctly', () => {
      const ttl = `
@prefix ex: <http://example.org/> .

[] a ex:Transaction ;
   ex:amount 100 ;
   ex:currency "USD" .

[] a ex:Transaction ;
   ex:amount 200 ;
   ex:currency "EUR" .
`;

      const store = buildStore([ttl], 'http://example.org/');
      const quads = [...store];

      // Should have blank nodes
      const blankNodeQuads = quads.filter(q => q.subject.termType === 'BlankNode');
      expect(blankNodeQuads.length).toBeGreaterThan(0);

      // Should have transaction data
      const transactionQuads = quads.filter(q =>
        q.object.value === 'http://example.org/Transaction'
      );
      expect(transactionQuads).toHaveLength(2);
    });

    it('should respect custom base IRI', () => {
      const ttl = `
@prefix : <#> .

:LocalResource :hasProperty "value" .
`;

      const customBase = 'https://custom.base/path/';
      const store = buildStore([ttl], customBase);
      const quads = [...store];

      expect(quads.some(q =>
        q.subject.value === 'https://custom.base/path/#LocalResource'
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
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:PersonShape a sh:NodeShape ;
  sh:targetClass ex:Person ;
  sh:property [
    sh:path ex:name ;
    sh:minCount 1
  ] ;
  sh:property [
    sh:path ex:age ;
    sh:minCount 1 ;
    sh:maxCount 1
  ] .
`;

      const store = buildStore([data], 'http://example.org/');
      const result = await validateShacl(store, shapes);

      expect(result.conforms).toBe(false);
      expect(result.results).toBeDefined();
    });

    it('should validate complex financial data constraints', async () => {
      const data = `
@prefix fin: <http://example.org/finance#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

[] a fin:Transaction ;
   fin:amount "1000.50"^^xsd:decimal ;
   fin:currency "USD" ;
   fin:date "2025-01-15"^^xsd:date ;
   fin:category fin:Revenue .
`;

      const shapes = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix fin: <http://example.org/finance#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

fin:TransactionShape a sh:NodeShape ;
  sh:targetClass fin:Transaction ;
  sh:property [
    sh:path fin:amount ;
    sh:datatype xsd:decimal ;
    sh:minCount 1 ;
    sh:minInclusive 0
  ] ;
  sh:property [
    sh:path fin:currency ;
    sh:in ("USD" "EUR" "GBP") ;
    sh:minCount 1
  ] ;
  sh:property [
    sh:path fin:date ;
    sh:datatype xsd:date ;
    sh:minCount 1
  ] .
`;

      const store = buildStore([data], 'http://example.org/');
      const result = await validateShacl(store, shapes);

      expect(result.conforms).toBe(true);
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
ORDER BY ?price
`;

      const store = buildStore([data], 'http://example.org/');
      const results = await runSelect(store, sparql);

      expect(results).toHaveLength(3);
      expect(results[0].price).toBe(100);
      expect(results[1].price).toBe(150);
      expect(results[2].price).toBe(200);
    });

    it('should handle aggregation queries', async () => {
      const data = `
@prefix ex: <http://example.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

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

    it('should handle FILTER conditions', async () => {
      const data = `
@prefix ex: <http://example.org/> .

ex:Product1 ex:price 50 ; ex:category "electronics" .
ex:Product2 ex:price 150 ; ex:category "electronics" .
ex:Product3 ex:price 75 ; ex:category "books" .
ex:Product4 ex:price 200 ; ex:category "electronics" .
`;

      const sparql = `
PREFIX ex: <http://example.org/>

SELECT ?product ?price
WHERE {
  ?product ex:price ?price ;
           ex:category "electronics" .
  FILTER(?price > 100)
}
`;

      const store = buildStore([data], 'http://example.org/');
      const results = await runSelect(store, sparql);

      expect(results).toHaveLength(2);
      expect(results.every(r => r.price > 100)).toBe(true);
    });

    it('should handle OPTIONAL patterns', async () => {
      const data = `
@prefix ex: <http://example.org/> .

ex:Person1 ex:name "Alice" ; ex:email "alice@example.com" .
ex:Person2 ex:name "Bob" .
ex:Person3 ex:name "Charlie" ; ex:email "charlie@example.com" .
`;

      const sparql = `
PREFIX ex: <http://example.org/>

SELECT ?name ?email
WHERE {
  ?person ex:name ?name .
  OPTIONAL { ?person ex:email ?email }
}
`;

      const store = buildStore([data], 'http://example.org/');
      const results = await runSelect(store, sparql);

      expect(results).toHaveLength(3);

      const bob = results.find(r => r.name === 'Bob');
      expect(bob.email).toBeNull();

      const alice = results.find(r => r.name === 'Alice');
      expect(alice.email).toBe('alice@example.com');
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
  ex:double "3.14159"^^xsd:double ;
  ex:string "plain string" ;
  ex:date "2025-01-15"^^xsd:date .
`;

      const sparql = `
PREFIX ex: <http://example.org/>

SELECT ?boolTrue ?boolFalse ?integer ?decimal ?double ?string ?date
WHERE {
  ex:TestData
    ex:boolTrue ?boolTrue ;
    ex:boolFalse ?boolFalse ;
    ex:integer ?integer ;
    ex:decimal ?decimal ;
    ex:double ?double ;
    ex:string ?string ;
    ex:date ?date .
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
      expect(row.double).toBe(3.14159);
      expect(row.string).toBe('plain string');
      expect(row.date).toBe('2025-01-15');
    });
  });

  describe('renderReport - Integration Tests', () => {
    it('should render simple report with frontmatter and query results', async () => {
      const templateMd = `---
title: Simple Report
author: Test Author
---

# {{ title }}

By {{ author }}

{% for item in queries.items %}
- {{ item.name }}: {{ item.value }}
{% endfor %}
`;

      const dataTtl = `
@prefix ex: <http://example.org/> .

ex:Item1 ex:name "First" ; ex:value 100 .
ex:Item2 ex:name "Second" ; ex:value 200 .
`;

      const shapesTtl = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
# Empty shapes - everything validates
`;

      const sparql = `
PREFIX ex: <http://example.org/>

SELECT ?name ?value
WHERE {
  ?item ex:name ?name ;
        ex:value ?value .
}
ORDER BY ?name
`;

      const result = await renderReport({
        templateMd,
        dataTtls: [dataTtl],
        shapesTtl,
        sparql,
        baseIRI: 'http://example.org/'
      });

      expect(result).toContain('# Simple Report');
      expect(result).toContain('By Test Author');
      expect(result).toContain('- First: 100');
      expect(result).toContain('- Second: 200');
    });

    it('should handle complex financial report scenario', async () => {
      const templateMd = `---
company: Acme Corp
period: Q1 2025
currency: USD
---

# Financial Report - {{ company }}

Period: {{ period }}

## Revenue Summary

Total Revenue: {{ queries.financials[0].totalRevenue }} {{ currency }}
Total Expenses: {{ queries.financials[0].totalExpenses }} {{ currency }}
Net Income: {{ queries.financials[0].netIncome }} {{ currency }}

{% if queries.financials[0].netIncome > 0 %}
Status: PROFITABLE ✓
{% else %}
Status: LOSS ✗
{% endif %}
`;

      const dataTtl = `
@prefix fin: <http://example.org/finance#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

[] a fin:Transaction ; fin:type fin:Revenue ; fin:amount "50000"^^xsd:decimal .
[] a fin:Transaction ; fin:type fin:Revenue ; fin:amount "75000"^^xsd:decimal .
[] a fin:Transaction ; fin:type fin:Expense ; fin:amount "30000"^^xsd:decimal .
[] a fin:Transaction ; fin:type fin:Expense ; fin:amount "25000"^^xsd:decimal .
`;

      const shapesTtl = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix fin: <http://example.org/finance#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

fin:TransactionShape a sh:NodeShape ;
  sh:targetClass fin:Transaction ;
  sh:property [
    sh:path fin:amount ;
    sh:datatype xsd:decimal ;
    sh:minCount 1
  ] .
`;

      const sparql = `
PREFIX fin: <http://example.org/finance#>

SELECT
  ?totalRevenue
  ?totalExpenses
  (?totalRevenue - ?totalExpenses AS ?netIncome)
WHERE {
  {
    SELECT (SUM(?amt) AS ?totalRevenue) WHERE {
      ?t a fin:Transaction ;
         fin:type fin:Revenue ;
         fin:amount ?amt .
    }
  }
  {
    SELECT (SUM(?amt) AS ?totalExpenses) WHERE {
      ?t a fin:Transaction ;
         fin:type fin:Expense ;
         fin:amount ?amt .
    }
  }
}
`;

      const result = await renderReport({
        templateMd,
        dataTtls: [dataTtl],
        shapesTtl,
        sparql,
        baseIRI: 'http://example.org/'
      });

      expect(result).toContain('Financial Report - Acme Corp');
      expect(result).toContain('Period: Q1 2025');
      expect(result).toContain('Total Revenue: 125000 USD');
      expect(result).toContain('Total Expenses: 55000 USD');
      expect(result).toContain('Net Income: 70000 USD');
      expect(result).toContain('Status: PROFITABLE ✓');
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

    it('should handle multi-currency conversion scenario', async () => {
      const templateMd = `---
title: Multi-Currency Report
fxRate: 1.10
---

# \{{ title }}

## Currency Conversion (EUR to USD @ \{{ fxRate }})

{% for row in queries.financials %}
- \{{ row.description }}: €\{{ row.amountEUR }} = $\{{ row.amountUSD }}
{% endfor %}

Total USD: $\{{ queries.financials[0].totalUSD }}
`;

      const dataTtl = `
@prefix fin: <http://example.org/finance#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

[] fin:description "Sale 1" ; fin:amount "1000"^^xsd:decimal ; fin:currency "EUR" .
[] fin:description "Sale 2" ; fin:amount "2000"^^xsd:decimal ; fin:currency "EUR" .
`;

      const shapesTtl = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
# Minimal validation
`;

      const sparql = `
PREFIX fin: <http://example.org/finance#>

SELECT
  ?description
  ?amount AS ?amountEUR
  (?amount * 1.10 AS ?amountUSD)
  (SUM(?amount * 1.10) AS ?totalUSD)
WHERE {
  ?transaction fin:description ?description ;
               fin:amount ?amount ;
               fin:currency "EUR" .
}
GROUP BY ?description ?amount
ORDER BY ?description
`;

      const result = await renderReport({
        templateMd,
        dataTtls: [dataTtl],
        shapesTtl,
        sparql,
        baseIRI: 'http://example.org/'
      });

      expect(result).toContain('Multi-Currency Report');
      expect(result).toContain('EUR to USD @ 1.10');
      expect(result).toContain('Sale 1: €1000 = $1100');
      expect(result).toContain('Sale 2: €2000 = $2200');
    });

    it('should handle missing optional query results gracefully', async () => {
      const templateMd = `---
title: Report with Optional Data
---

# {{ title }}

Revenue: {{ queries.financials[0].revenue or 'No data' }}
Profit: {{ queries.financials[0].profit or 'No data' }}
Bonus: {{ queries.financials[0].bonus or 'Not applicable' }}
`;

      const dataTtl = `
@prefix fin: <http://example.org/finance#> .

fin:Report fin:revenue 50000 ; fin:profit 10000 .
# Note: bonus field is missing
`;

      const shapesTtl = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
# Empty shapes
`;

      const sparql = `
PREFIX fin: <http://example.org/finance#>

SELECT ?revenue ?profit ?bonus
WHERE {
  fin:Report fin:revenue ?revenue ;
             fin:profit ?profit .
  OPTIONAL { fin:Report fin:bonus ?bonus }
}
`;

      const result = await renderReport({
        templateMd,
        dataTtls: [dataTtl],
        shapesTtl,
        sparql,
        baseIRI: 'http://example.org/'
      });

      expect(result).toContain('Revenue: 50000');
      expect(result).toContain('Profit: 10000');
      expect(result).toContain('Bonus: Not applicable');
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle empty data gracefully', async () => {
      const templateMd = `---
title: Empty Report
---

# {{ title }}

Items found: {{ queries.financials | length }}
`;

      const dataTtl = `
@prefix ex: <http://example.org/> .
# No actual data
`;

      const shapesTtl = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
# No shapes
`;

      const sparql = `
SELECT ?item WHERE { ?item a <http://example.org/NonExistent> }
`;

      const result = await renderReport({
        templateMd,
        dataTtls: [dataTtl],
        shapesTtl,
        sparql,
        baseIRI: 'http://example.org/'
      });

      expect(result).toContain('Items found: 0');
    });

    it('should handle very large numbers correctly', async () => {
      const templateMd = `---
title: Large Numbers
---

Value: {{ queries.financials[0].largeValue }}
`;

      const dataTtl = `
@prefix ex: <http://example.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:Data ex:value "999999999999.99"^^xsd:decimal .
`;

      const shapesTtl = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
`;

      const sparql = `
PREFIX ex: <http://example.org/>
SELECT ?value AS ?largeValue
WHERE { ex:Data ex:value ?value }
`;

      const result = await renderReport({
        templateMd,
        dataTtls: [dataTtl],
        shapesTtl,
        sparql,
        baseIRI: 'http://example.org/'
      });

      expect(result).toContain('Value: 999999999999.99');
    });

    it('should handle special characters in templates', async () => {
      const templateMd = `---
title: "Special & Characters"
note: "Use of $, %, &, and 'quotes'"
---

# {{ title }}

Note: {{ note }}

{# This is a comment that should not appear #}

Literal: {% raw %}{{ this stays as is }}{% endraw %}
`;

      const dataTtl = `@prefix ex: <http://example.org/> .`;
      const shapesTtl = `@prefix sh: <http://www.w3.org/ns/shacl#> .`;
      const sparql = `SELECT * WHERE { ?s ?p ?o } LIMIT 0`;

      const result = await renderReport({
        templateMd,
        dataTtls: [dataTtl],
        shapesTtl,
        sparql,
        baseIRI: 'http://example.org/'
      });

      expect(result).toContain('Special & Characters');
      expect(result).toContain("Use of $, %, &, and 'quotes'");
      expect(result).not.toContain('This is a comment');
      expect(result).toContain('{{ this stays as is }}');
    });
  });

  describe('Real-world Financial Reporting Scenarios', () => {
    it('should generate quarterly earnings report with YoY comparison', async () => {
      const templateMd = `---
company: TechCorp Inc.
quarter: Q4 2025
previousQuarter: Q4 2024
---

# Earnings Report - {{ company }}

## {{ quarter }} Results

| Metric | {{ quarter }} | {{ previousQuarter }} | YoY Change |
|--------|--------------|-------------------|------------|
{% for metric in queries.financials %}
| \{{ metric.name }} | $\{{ metric.current | round(2) }}M | $\{{ metric.previous | round(2) }}M | \{{ metric.change | round(1) }}% |
{% endfor %}

{% if queries.financials[0].change > 0 %}
**Performance:** ✅ Growth achieved
{% else %}
**Performance:** ⚠️ Revenue declined
{% endif %}
`;

      const dataTtl = `
@prefix fin: <http://example.org/finance#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

# Q4 2025 data
[] fin:period "Q4-2025" ; fin:metric "Revenue" ; fin:amount "125000000"^^xsd:decimal .
[] fin:period "Q4-2025" ; fin:metric "Operating Income" ; fin:amount "35000000"^^xsd:decimal .
[] fin:period "Q4-2025" ; fin:metric "Net Income" ; fin:amount "28000000"^^xsd:decimal .

# Q4 2024 data
[] fin:period "Q4-2024" ; fin:metric "Revenue" ; fin:amount "115000000"^^xsd:decimal .
[] fin:period "Q4-2024" ; fin:metric "Operating Income" ; fin:amount "32000000"^^xsd:decimal .
[] fin:period "Q4-2024" ; fin:metric "Net Income" ; fin:amount "25000000"^^xsd:decimal .
`;

      const shapesTtl = `@prefix sh: <http://www.w3.org/ns/shacl#> .`;

      const sparql = `
PREFIX fin: <http://example.org/finance#>

SELECT
  ?name
  (?current / 1000000 AS ?current)
  (?previous / 1000000 AS ?previous)
  (((?current - ?previous) / ?previous * 100) AS ?change)
WHERE {
  ?t1 fin:period "Q4-2025" ;
      fin:metric ?name ;
      fin:amount ?current .

  ?t2 fin:period "Q4-2024" ;
      fin:metric ?name ;
      fin:amount ?previous .
}
ORDER BY ?name
`;

      const result = await renderReport({
        templateMd,
        dataTtls: [dataTtl],
        shapesTtl,
        sparql,
        baseIRI: 'http://example.org/'
      });

      expect(result).toContain('Earnings Report - TechCorp Inc.');
      expect(result).toContain('Q4 2025 Results');
      expect(result).toContain('Revenue');
      expect(result).toContain('✅ Growth achieved');
    });

    it('should handle complex consolidation with eliminations', async () => {
      const templateMd = `---
title: Consolidated Financial Statement
entities:
  - name: Parent Co
  - name: Subsidiary A
  - name: Subsidiary B
---

# {{ title }}

## Consolidation Summary

{% set totals = queries.financials[0] %}

| Line Item | Combined | Eliminations | Consolidated |
|-----------|----------|--------------|--------------|
| Revenue | $\{{ totals.combinedRevenue }} | $(\{{ totals.eliminations }}) | $\{{ totals.consolidatedRevenue }} |
| Expenses | $\{{ totals.combinedExpenses }} | $(\{{ totals.elimExpenses }}) | $\{{ totals.consolidatedExpenses }} |
| **Net Income** | **$\{{ totals.combinedNet }}** | **$(\{{ totals.elimNet }})** | **$\{{ totals.consolidatedNet }}** |

Elimination Rate: {{ (totals.eliminations / totals.combinedRevenue * 100) | round(1) }}%
`;

      const dataTtl = `
@prefix fin: <http://example.org/finance#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

# Parent revenue
[] fin:entity "Parent" ; fin:type "Revenue" ; fin:amount "500000"^^xsd:decimal ; fin:intercompany false .
# Subsidiary A revenue
[] fin:entity "SubA" ; fin:type "Revenue" ; fin:amount "300000"^^xsd:decimal ; fin:intercompany false .
# Subsidiary B revenue
[] fin:entity "SubB" ; fin:type "Revenue" ; fin:amount "200000"^^xsd:decimal ; fin:intercompany false .
# Intercompany revenue (to eliminate)
[] fin:entity "Parent" ; fin:type "Revenue" ; fin:amount "50000"^^xsd:decimal ; fin:intercompany true .

# Expenses
[] fin:entity "Parent" ; fin:type "Expense" ; fin:amount "400000"^^xsd:decimal ; fin:intercompany false .
[] fin:entity "SubA" ; fin:type "Expense" ; fin:amount "250000"^^xsd:decimal ; fin:intercompany false .
[] fin:entity "SubB" ; fin:type "Expense" ; fin:amount "150000"^^xsd:decimal ; fin:intercompany false .
[] fin:entity "SubA" ; fin:type "Expense" ; fin:amount "50000"^^xsd:decimal ; fin:intercompany true .
`;

      const shapesTtl = `@prefix sh: <http://www.w3.org/ns/shacl#> .`;

      const sparql = `
PREFIX fin: <http://example.org/finance#>

SELECT
  (SUM(?revAll) AS ?combinedRevenue)
  (SUM(?revElim) AS ?eliminations)
  (SUM(?revAll) - SUM(?revElim) AS ?consolidatedRevenue)
  (SUM(?expAll) AS ?combinedExpenses)
  (SUM(?expElim) AS ?elimExpenses)
  (SUM(?expAll) - SUM(?expElim) AS ?consolidatedExpenses)
  ((SUM(?revAll) - SUM(?expAll)) AS ?combinedNet)
  ((SUM(?revElim) - SUM(?expElim)) AS ?elimNet)
  ((SUM(?revAll) - SUM(?revElim)) - (SUM(?expAll) - SUM(?expElim)) AS ?consolidatedNet)
WHERE {
  OPTIONAL {
    ?t1 fin:type "Revenue" ; fin:amount ?revAll .
  }
  OPTIONAL {
    ?t2 fin:type "Revenue" ; fin:intercompany true ; fin:amount ?revElim .
  }
  OPTIONAL {
    ?t3 fin:type "Expense" ; fin:amount ?expAll .
  }
  OPTIONAL {
    ?t4 fin:type "Expense" ; fin:intercompany true ; fin:amount ?expElim .
  }
}
`;

      const result = await renderReport({
        templateMd,
        dataTtls: [dataTtl],
        shapesTtl,
        sparql,
        baseIRI: 'http://example.org/'
      });

      expect(result).toContain('Consolidated Financial Statement');
      expect(result).toContain('Consolidation Summary');
      expect(result).toContain('Revenue');
      expect(result).toContain('1050000');
      expect(result).toContain('1000000');
      expect(result).toContain('Elimination Rate: 4.8%');
    });
  });
});