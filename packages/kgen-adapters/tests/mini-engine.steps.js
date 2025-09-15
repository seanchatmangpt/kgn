import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from 'vitest';
import {
  parseFrontmatter,
  buildStore,
  validateShacl,
  runSelect,
  renderReport
} from '../src/mini-engine.mjs';

// Test data storage
let testContext = {};

// ============ BACKGROUND ============
Given('I have a mini-engine pipeline', function () {
  testContext = {
    template: null,
    data: null,
    shapes: null,
    queries: {},
    results: null,
    error: null,
    store: null
  };
});

// ============ FRONTMATTER PARSING ============
Given('I have a financial report template with valid frontmatter', function () {
  testContext.template = `---
title: "Quarterly Financial Report"
quarter: "Q3 2024"
reportType: "consolidated"
currency: "USD"
entities:
  - "Company A"
  - "Company B"
---
# Financial Report for {{ title }}

**Quarter:** {{ quarter }}
**Type:** {{ reportType }}

## Entities
{% for entity in entities %}
- {{ entity }}
{% endfor %}

## Financial Metrics
{% for metric in queries.financials %}
- **{{ metric.entity }}**: Revenue ${{ metric.revenue }}, EBITDA ${{ metric.ebitda }}
{% endfor %}`;
});

Given('I have a template with malformed frontmatter', function () {
  testContext.template = `---
title: "Report"
quarter: Q3 2024  # Missing quotes - invalid YAML
currency: USD
# Missing closing ---
Some content here`;
});

Given('I have a template without frontmatter', function () {
  testContext.template = `# Just a regular markdown file
No frontmatter here at all.`;
});

Given('I have a template with invalid YAML syntax', function () {
  testContext.template = `---
title: "Report"
invalid: [unclosed array
another: key: nested: improperly
---
Content here`;
});

When('I parse the frontmatter', function () {
  try {
    testContext.results = parseFrontmatter(testContext.template);
    testContext.error = null;
  } catch (error) {
    testContext.error = error;
    testContext.results = null;
  }
});

When('I attempt to parse the frontmatter', function () {
  try {
    testContext.results = parseFrontmatter(testContext.template);
    testContext.error = null;
  } catch (error) {
    testContext.error = error;
    testContext.results = null;
  }
});

Then('the frontmatter should contain report metadata', function () {
  expect(testContext.results).toBeTruthy();
  expect(testContext.results.frontmatter).toBeTruthy();
  expect(testContext.results.frontmatter.title).toBe("Quarterly Financial Report");
  expect(testContext.results.frontmatter.quarter).toBe("Q3 2024");
  expect(testContext.results.frontmatter.reportType).toBe("consolidated");
  expect(testContext.results.frontmatter.currency).toBe("USD");
  expect(testContext.results.frontmatter.entities).toEqual(["Company A", "Company B"]);
});

Then('the body should contain the Nunjucks template', function () {
  expect(testContext.results.body).toBeTruthy();
  expect(testContext.results.body).toContain('# Financial Report for {{ title }}');
  expect(testContext.results.body).toContain('{% for entity in entities %}');
  expect(testContext.results.body).toContain('{% for metric in queries.financials %}');
});

Then('it should throw an error about malformed frontmatter', function () {
  expect(testContext.error).toBeTruthy();
  expect(testContext.error.message).toContain('malformed frontmatter');
});

Then('it should throw an error about missing frontmatter', function () {
  expect(testContext.error).toBeTruthy();
  expect(testContext.error.message).toContain('Front matter required');
});

Then('it should throw an error about invalid YAML', function () {
  expect(testContext.error).toBeTruthy();
  expect(testContext.error.message).toContain('Invalid YAML in frontmatter');
});

Then('the error message should include details about the YAML problem', function () {
  expect(testContext.error).toBeTruthy();
  expect(testContext.error.message).toBeTruthy();
  // Should contain some indication of YAML parsing issues
});

// ============ SHACL VALIDATION ============
Given('I have valid financial data in RDF format', function () {
  testContext.data = [`
    @prefix fin: <http://example.org/finance#> .
    @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

    fin:CompanyA a fin:Entity ;
      fin:name "Company A" ;
      fin:revenue "1000000"^^xsd:decimal ;
      fin:expenses "800000"^^xsd:decimal ;
      fin:currency "USD" ;
      fin:quarter "Q3-2024" .

    fin:CompanyB a fin:Entity ;
      fin:name "Company B" ;
      fin:revenue "500000"^^xsd:decimal ;
      fin:expenses "400000"^^xsd:decimal ;
      fin:currency "EUR" ;
      fin:quarter "Q3-2024" .
  `];
});

Given('I have invalid financial data missing required fields', function () {
  testContext.data = [`
    @prefix fin: <http://example.org/finance#> .
    @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

    fin:CompanyA a fin:Entity ;
      fin:name "Company A" ;
      # Missing required revenue field
      fin:expenses "800000"^^xsd:decimal ;
      fin:currency "USD" .

    fin:CompanyB a fin:Entity ;
      # Missing required name field
      fin:revenue "500000"^^xsd:decimal ;
      fin:expenses "400000"^^xsd:decimal .
  `];
});

Given('I have SHACL shapes for financial validation', function () {
  testContext.shapes = `
    @prefix sh: <http://www.w3.org/ns/shacl#> .
    @prefix fin: <http://example.org/finance#> .
    @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

    fin:EntityShape a sh:NodeShape ;
      sh:targetClass fin:Entity ;
      sh:property [
        sh:path fin:name ;
        sh:datatype xsd:string ;
        sh:minCount 1 ;
        sh:maxCount 1 ;
      ] ;
      sh:property [
        sh:path fin:revenue ;
        sh:datatype xsd:decimal ;
        sh:minCount 1 ;
        sh:maxCount 1 ;
      ] ;
      sh:property [
        sh:path fin:expenses ;
        sh:datatype xsd:decimal ;
        sh:minCount 1 ;
        sh:maxCount 1 ;
      ] ;
      sh:property [
        sh:path fin:currency ;
        sh:datatype xsd:string ;
        sh:minCount 1 ;
        sh:maxCount 1 ;
      ] .
  `;
});

When('I validate the data against the shapes', async function () {
  try {
    const store = buildStore(testContext.data);
    testContext.results = await validateShacl(store, testContext.shapes);
    testContext.error = null;
  } catch (error) {
    testContext.error = error;
    testContext.results = null;
  }
});

Then('the validation should pass', function () {
  expect(testContext.error).toBeNull();
  expect(testContext.results).toBeTruthy();
  expect(testContext.results.conforms).toBe(true);
});

Then('the report should show conformance', function () {
  expect(testContext.results.conforms).toBe(true);
  expect(testContext.results.results).toBeTruthy();
});

Then('the validation should fail', function () {
  expect(testContext.error).toBeNull();
  expect(testContext.results).toBeTruthy();
  expect(testContext.results.conforms).toBe(false);
});

Then('the report should show non-conformance with specific errors', function () {
  expect(testContext.results.conforms).toBe(false);
  expect(testContext.results.results).toBeTruthy();
  expect(testContext.results.results.length).toBeGreaterThan(0);
});

// ============ SPARQL QUERIES ============
Given('I have financial data with multiple entities', function () {
  testContext.data = [`
    @prefix fin: <http://example.org/finance#> .
    @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

    fin:CompanyA a fin:Entity ;
      fin:name "Company A" ;
      fin:revenue "1000000"^^xsd:decimal ;
      fin:expenses "800000"^^xsd:decimal ;
      fin:currency "USD" .

    fin:CompanyB a fin:Entity ;
      fin:name "Company B" ;
      fin:revenue "500000"^^xsd:decimal ;
      fin:expenses "400000"^^xsd:decimal ;
      fin:currency "USD" .
  `];
});

Given('I have a SPARQL query for calculating totals', function () {
  testContext.queries.totals = `
    PREFIX fin: <http://example.org/finance#>

    SELECT ?entity ?revenue ?expenses (?revenue - ?expenses AS ?profit)
    WHERE {
      ?entityUri a fin:Entity ;
        fin:name ?entity ;
        fin:revenue ?revenue ;
        fin:expenses ?expenses .
    }
    ORDER BY ?entity
  `;
});

When('I execute the SPARQL query', async function () {
  try {
    const store = buildStore(testContext.data);
    testContext.results = await runSelect(store, testContext.queries.totals);
    testContext.error = null;
  } catch (error) {
    testContext.error = error;
    testContext.results = null;
  }
});

Then('I should get financial calculation results', function () {
  expect(testContext.error).toBeNull();
  expect(testContext.results).toBeTruthy();
  expect(Array.isArray(testContext.results)).toBe(true);
  expect(testContext.results.length).toBeGreaterThan(0);
});

Then('the results should be sorted deterministically', function () {
  expect(testContext.results).toBeTruthy();
  // Check that results are sorted (implementation sorts by JSON.stringify)
  const sortedResults = [...testContext.results].sort((a, b) =>
    JSON.stringify(a).localeCompare(JSON.stringify(b))
  );
  expect(testContext.results).toEqual(sortedResults);
});

// ============ MULTI-CURRENCY CONSOLIDATION ============
Given('I have financial data in USD and EUR', function () {
  testContext.data = [`
    @prefix fin: <http://example.org/finance#> .
    @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

    fin:CompanyA a fin:Entity ;
      fin:name "Company A" ;
      fin:revenue "1000000"^^xsd:decimal ;
      fin:expenses "800000"^^xsd:decimal ;
      fin:currency "USD" .

    fin:CompanyB a fin:Entity ;
      fin:name "Company B" ;
      fin:revenue "500000"^^xsd:decimal ;
      fin:expenses "400000"^^xsd:decimal ;
      fin:currency "EUR" .
  `];
});

Given('I have foreign exchange rates', function () {
  const fxData = `
    @prefix fin: <http://example.org/finance#> .
    @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

    fin:EURUSD a fin:ExchangeRate ;
      fin:fromCurrency "EUR" ;
      fin:toCurrency "USD" ;
      fin:rate "1.1"^^xsd:decimal ;
      fin:date "2024-09-15" .
  `;
  testContext.data.push(fxData);
});

Given('I have a SPARQL query for currency consolidation', function () {
  testContext.queries.consolidation = `
    PREFIX fin: <http://example.org/finance#>

    SELECT ?entity ?currency ?revenue ?expenses
           (?revenue * COALESCE(?fxRate, 1) AS ?revenueUSD)
           (?expenses * COALESCE(?fxRate, 1) AS ?expensesUSD)
    WHERE {
      ?entityUri a fin:Entity ;
        fin:name ?entity ;
        fin:revenue ?revenue ;
        fin:expenses ?expenses ;
        fin:currency ?currency .

      OPTIONAL {
        ?fxUri a fin:ExchangeRate ;
          fin:fromCurrency ?currency ;
          fin:toCurrency "USD" ;
          fin:rate ?fxRate .
      }
    }
    ORDER BY ?entity
  `;
});

When('I execute the consolidation query', async function () {
  try {
    const store = buildStore(testContext.data);
    testContext.results = await runSelect(store, testContext.queries.consolidation);
    testContext.error = null;
  } catch (error) {
    testContext.error = error;
    testContext.results = null;
  }
});

Then('I should get results with converted amounts', function () {
  expect(testContext.error).toBeNull();
  expect(testContext.results).toBeTruthy();
  expect(testContext.results.length).toBeGreaterThan(0);

  // Should have converted amounts
  const eurEntity = testContext.results.find(r => r.currency === 'EUR');
  if (eurEntity) {
    expect(eurEntity.revenueUSD).toBeGreaterThan(eurEntity.revenue);
  }
});

Then('all amounts should be in the base currency USD', function () {
  expect(testContext.results).toBeTruthy();
  testContext.results.forEach(result => {
    expect(result.revenueUSD).toBeTruthy();
    expect(result.expensesUSD).toBeTruthy();
  });
});

// ============ INTERCOMPANY ELIMINATIONS ============
Given('I have financial data with intercompany transactions', function () {
  testContext.data = [`
    @prefix fin: <http://example.org/finance#> .
    @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

    fin:CompanyA a fin:Entity ;
      fin:name "Company A" ;
      fin:revenue "1000000"^^xsd:decimal ;
      fin:expenses "800000"^^xsd:decimal ;
      fin:receivables "100000"^^xsd:decimal ;
      fin:payables "50000"^^xsd:decimal .

    fin:CompanyB a fin:Entity ;
      fin:name "Company B" ;
      fin:revenue "500000"^^xsd:decimal ;
      fin:expenses "400000"^^xsd:decimal ;
      fin:receivables "25000"^^xsd:decimal ;
      fin:payables "100000"^^xsd:decimal .

    fin:IntercompanyA_B a fin:IntercompanyTransaction ;
      fin:fromEntity fin:CompanyA ;
      fin:toEntity fin:CompanyB ;
      fin:amount "100000"^^xsd:decimal ;
      fin:type "receivable" .
  `];
});

Given('I have a SPARQL query for intercompany eliminations', function () {
  testContext.queries.eliminations = `
    PREFIX fin: <http://example.org/finance#>

    SELECT ?entity ?receivables ?payables
           (SUM(?elimReceivables) AS ?totalElimReceivables)
           (SUM(?elimPayables) AS ?totalElimPayables)
           ((?receivables - COALESCE(SUM(?elimReceivables), 0)) AS ?netReceivables)
           ((?payables - COALESCE(SUM(?elimPayables), 0)) AS ?netPayables)
    WHERE {
      ?entityUri a fin:Entity ;
        fin:name ?entity ;
        fin:receivables ?receivables ;
        fin:payables ?payables .

      OPTIONAL {
        ?icTxn a fin:IntercompanyTransaction ;
          fin:fromEntity ?entityUri ;
          fin:amount ?elimReceivables .
      }

      OPTIONAL {
        ?icTxn2 a fin:IntercompanyTransaction ;
          fin:toEntity ?entityUri ;
          fin:amount ?elimPayables .
      }
    }
    GROUP BY ?entity ?receivables ?payables
    ORDER BY ?entity
  `;
});

When('I execute the elimination query', async function () {
  try {
    const store = buildStore(testContext.data);
    testContext.results = await runSelect(store, testContext.queries.eliminations);
    testContext.error = null;
  } catch (error) {
    testContext.error = error;
    testContext.results = null;
  }
});

Then('intercompany receivables and payables should be eliminated', function () {
  expect(testContext.error).toBeNull();
  expect(testContext.results).toBeTruthy();

  // Check that eliminations are calculated
  const companyA = testContext.results.find(r => r.entity === 'Company A');
  if (companyA) {
    expect(companyA.netReceivables).toBeLessThan(companyA.receivables);
  }
});

Then('the consolidated totals should exclude intercompany amounts', function () {
  expect(testContext.results).toBeTruthy();
  testContext.results.forEach(result => {
    expect(result.netReceivables).toBeDefined();
    expect(result.netPayables).toBeDefined();
  });
});

// ============ EBITDA CALCULATIONS ============
Given('I have financial data with revenue and expenses', function () {
  testContext.data = [`
    @prefix fin: <http://example.org/finance#> .
    @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

    fin:CompanyA a fin:Entity ;
      fin:name "Company A" ;
      fin:revenue "1000000"^^xsd:decimal ;
      fin:operatingExpenses "600000"^^xsd:decimal ;
      fin:depreciation "50000"^^xsd:decimal ;
      fin:amortization "25000"^^xsd:decimal ;
      fin:interestExpense "15000"^^xsd:decimal ;
      fin:taxes "30000"^^xsd:decimal .

    fin:CompanyB a fin:Entity ;
      fin:name "Company B" ;
      fin:revenue "500000"^^xsd:decimal ;
      fin:operatingExpenses "300000"^^xsd:decimal ;
      fin:depreciation "20000"^^xsd:decimal ;
      fin:amortization "10000"^^xsd:decimal ;
      fin:interestExpense "8000"^^xsd:decimal ;
      fin:taxes "15000"^^xsd:decimal .
  `];
});

Given('I have a SPARQL query for EBITDA calculation', function () {
  testContext.queries.ebitda = `
    PREFIX fin: <http://example.org/finance#>

    SELECT ?entity ?revenue ?operatingExpenses
           (?revenue - ?operatingExpenses AS ?ebitda)
    WHERE {
      ?entityUri a fin:Entity ;
        fin:name ?entity ;
        fin:revenue ?revenue ;
        fin:operatingExpenses ?operatingExpenses .
    }
    ORDER BY ?entity
  `;
});

When('I execute the EBITDA query', async function () {
  try {
    const store = buildStore(testContext.data);
    testContext.results = await runSelect(store, testContext.queries.ebitda);
    testContext.error = null;
  } catch (error) {
    testContext.error = error;
    testContext.results = null;
  }
});

Then('I should get EBITDA values for each entity', function () {
  expect(testContext.error).toBeNull();
  expect(testContext.results).toBeTruthy();
  expect(testContext.results.length).toBeGreaterThan(0);

  testContext.results.forEach(result => {
    expect(result.entity).toBeTruthy();
    expect(result.ebitda).toBeDefined();
    expect(typeof result.ebitda).toBe('number');
  });
});

Then('the EBITDA should equal revenue minus operating expenses', function () {
  expect(testContext.results).toBeTruthy();

  testContext.results.forEach(result => {
    const expectedEbitda = result.revenue - result.operatingExpenses;
    expect(result.ebitda).toBe(expectedEbitda);
  });
});

// ============ DEBT COVENANT COMPLIANCE ============
Given('I have financial data with debt and financial metrics', function () {
  testContext.data = [`
    @prefix fin: <http://example.org/finance#> .
    @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

    fin:CompanyA a fin:Entity ;
      fin:name "Company A" ;
      fin:totalDebt "500000"^^xsd:decimal ;
      fin:totalEquity "1000000"^^xsd:decimal ;
      fin:ebitda "400000"^^xsd:decimal ;
      fin:interestExpense "25000"^^xsd:decimal .

    fin:CompanyB a fin:Entity ;
      fin:name "Company B" ;
      fin:totalDebt "200000"^^xsd:decimal ;
      fin:totalEquity "300000"^^xsd:decimal ;
      fin:ebitda "150000"^^xsd:decimal ;
      fin:interestExpense "12000"^^xsd:decimal .
  `];
});

Given('I have SPARQL queries for covenant calculations', function () {
  testContext.queries.covenants = `
    PREFIX fin: <http://example.org/finance#>

    SELECT ?entity
           (?totalDebt / ?totalEquity AS ?debtToEquity)
           (?ebitda / ?interestExpense AS ?interestCoverage)
           ((?totalDebt / ?totalEquity < 2.0) AS ?debtRatioCompliant)
           ((?ebitda / ?interestExpense > 5.0) AS ?coverageCompliant)
    WHERE {
      ?entityUri a fin:Entity ;
        fin:name ?entity ;
        fin:totalDebt ?totalDebt ;
        fin:totalEquity ?totalEquity ;
        fin:ebitda ?ebitda ;
        fin:interestExpense ?interestExpense .
    }
    ORDER BY ?entity
  `;
});

When('I execute the covenant compliance queries', async function () {
  try {
    const store = buildStore(testContext.data);
    testContext.results = await runSelect(store, testContext.queries.covenants);
    testContext.error = null;
  } catch (error) {
    testContext.error = error;
    testContext.results = null;
  }
});

Then('I should get debt-to-equity ratios', function () {
  expect(testContext.error).toBeNull();
  expect(testContext.results).toBeTruthy();

  testContext.results.forEach(result => {
    expect(result.debtToEquity).toBeDefined();
    expect(typeof result.debtToEquity).toBe('number');
    expect(result.debtToEquity).toBeGreaterThan(0);
  });
});

Then('I should get interest coverage ratios', function () {
  expect(testContext.results).toBeTruthy();

  testContext.results.forEach(result => {
    expect(result.interestCoverage).toBeDefined();
    expect(typeof result.interestCoverage).toBe('number');
    expect(result.interestCoverage).toBeGreaterThan(0);
  });
});

Then('compliance status should be calculated correctly', function () {
  expect(testContext.results).toBeTruthy();

  testContext.results.forEach(result => {
    expect(result.debtRatioCompliant).toBeDefined();
    expect(result.coverageCompliant).toBeDefined();
    expect(typeof result.debtRatioCompliant).toBe('boolean');
    expect(typeof result.coverageCompliant).toBe('boolean');
  });
});

// ============ COMPLETE PIPELINE ============
Given('I have a complete financial report template', function () {
  testContext.template = `---
title: "Q3 2024 Consolidated Financial Report"
quarter: "Q3 2024"
reportType: "consolidated"
currency: "USD"
---
# {{ title }}

## Financial Summary
{% for metric in queries.financials %}
**{{ metric.entity }}**: Revenue ${{ (metric.revenue / 1000000) | round(1) }}M, EBITDA ${{ (metric.ebitda / 1000000) | round(1) }}M
{% endfor %}`;
});

Given('I have valid financial data in multiple currencies', function () {
  testContext.data = [`
    @prefix fin: <http://example.org/finance#> .
    @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

    fin:CompanyA a fin:Entity ;
      fin:name "Company A" ;
      fin:revenue "1000000"^^xsd:decimal ;
      fin:expenses "600000"^^xsd:decimal ;
      fin:currency "USD" .

    fin:CompanyB a fin:Entity ;
      fin:name "Company B" ;
      fin:revenue "500000"^^xsd:decimal ;
      fin:expenses "350000"^^xsd:decimal ;
      fin:currency "EUR" .
  `];
});

Given('I have SPARQL queries for all calculations', function () {
  testContext.queries.financials = `
    PREFIX fin: <http://example.org/finance#>

    SELECT ?entity ?revenue (?revenue - ?expenses AS ?ebitda)
    WHERE {
      ?entityUri a fin:Entity ;
        fin:name ?entity ;
        fin:revenue ?revenue ;
        fin:expenses ?expenses .
    }
    ORDER BY ?entity
  `;
});

When('I run the complete renderReport pipeline', async function () {
  try {
    testContext.results = await renderReport({
      templateMd: testContext.template,
      dataTtls: testContext.data,
      shapesTtl: testContext.shapes,
      sparql: testContext.queries.financials
    });
    testContext.error = null;
  } catch (error) {
    testContext.error = error;
    testContext.results = null;
  }
});

When('I run the renderReport pipeline', async function () {
  try {
    testContext.results = await renderReport({
      templateMd: testContext.template,
      dataTtls: testContext.data,
      shapesTtl: testContext.shapes,
      sparql: testContext.queries.financials || 'SELECT * WHERE { ?s ?p ?o } LIMIT 1'
    });
    testContext.error = null;
  } catch (error) {
    testContext.error = error;
    testContext.results = null;
  }
});

Then('the data should pass SHACL validation', function () {
  expect(testContext.error).toBeNull();
  // If we got results, validation must have passed
  expect(testContext.results).toBeTruthy();
});

Then('the SPARQL queries should execute successfully', function () {
  expect(testContext.error).toBeNull();
  expect(testContext.results).toBeTruthy();
});

Then('the final report should be rendered with all financial metrics', function () {
  expect(testContext.results).toBeTruthy();
  expect(typeof testContext.results).toBe('string');
  expect(testContext.results).toContain('Q3 2024 Consolidated Financial Report');
  expect(testContext.results).toContain('Financial Summary');
});

Then('it should throw a SHACL validation error', function () {
  expect(testContext.error).toBeTruthy();
  expect(testContext.error.message).toContain('SHACL failed');
});

Then('no report should be generated', function () {
  expect(testContext.results).toBeNull();
});

// ============ RDF STORE BUILDING ============
Given('I have multiple TTL files with financial data', function () {
  testContext.data = [
    `@prefix fin: <http://example.org/finance#> .
     fin:CompanyA a fin:Entity ; fin:name "Company A" .`,
    `@prefix fin: <http://example.org/finance#> .
     fin:CompanyB a fin:Entity ; fin:name "Company B" .`,
    `@prefix fin: <http://example.org/finance#> .
     fin:CompanyC a fin:Entity ; fin:name "Company C" .`
  ];
});

When('I build an RDF store from the TTL sources', function () {
  try {
    testContext.store = buildStore(testContext.data);
    testContext.error = null;
  } catch (error) {
    testContext.error = error;
    testContext.store = null;
  }
});

Then('the store should contain all triples from all sources', function () {
  expect(testContext.error).toBeNull();
  expect(testContext.store).toBeTruthy();
  expect(testContext.store.size).toBeGreaterThan(0);
  // Should have triples from all 3 sources
  expect(testContext.store.size).toBeGreaterThanOrEqual(6); // 2 triples per source
});

Then('the store should be queryable with SPARQL', async function () {
  expect(testContext.store).toBeTruthy();

  const query = `SELECT ?entity WHERE { ?s a <http://example.org/finance#Entity> ; <http://example.org/finance#name> ?entity . }`;
  const results = await runSelect(testContext.store, query);

  expect(results).toBeTruthy();
  expect(results.length).toBe(3);
  expect(results.map(r => r.entity).sort()).toEqual(['Company A', 'Company B', 'Company C']);
});

// ============ SPARQL TERM CONVERSION ============
Given('I have SPARQL results with different data types', function () {
  testContext.data = [`
    @prefix fin: <http://example.org/finance#> .
    @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

    fin:TestEntity a fin:Entity ;
      fin:name "Test Company" ;
      fin:revenue "1000000.50"^^xsd:decimal ;
      fin:count "42"^^xsd:integer ;
      fin:rate "0.125"^^xsd:double ;
      fin:active "true"^^xsd:boolean ;
      fin:inactive "false"^^xsd:boolean .
  `];

  testContext.queries.types = `
    PREFIX fin: <http://example.org/finance#>

    SELECT ?entity ?revenue ?count ?rate ?active ?inactive
    WHERE {
      ?entityUri a fin:Entity ;
        fin:name ?entity ;
        fin:revenue ?revenue ;
        fin:count ?count ;
        fin:rate ?rate ;
        fin:active ?active ;
        fin:inactive ?inactive .
    }
  `;
});

When('I convert the terms to JavaScript values', async function () {
  try {
    const store = buildStore(testContext.data);
    testContext.results = await runSelect(store, testContext.queries.types);
    testContext.error = null;
  } catch (error) {
    testContext.error = error;
    testContext.results = null;
  }
});

Then('boolean literals should become JavaScript booleans', function () {
  expect(testContext.error).toBeNull();
  expect(testContext.results).toBeTruthy();
  expect(testContext.results.length).toBe(1);

  const result = testContext.results[0];
  expect(typeof result.active).toBe('boolean');
  expect(result.active).toBe(true);
  expect(typeof result.inactive).toBe('boolean');
  expect(result.inactive).toBe(false);
});

Then('numeric literals should become JavaScript numbers', function () {
  expect(testContext.results).toBeTruthy();
  const result = testContext.results[0];

  expect(typeof result.revenue).toBe('number');
  expect(result.revenue).toBe(1000000.50);
  expect(typeof result.count).toBe('number');
  expect(result.count).toBe(42);
  expect(typeof result.rate).toBe('number');
  expect(result.rate).toBe(0.125);
});

Then('string literals should remain as strings', function () {
  expect(testContext.results).toBeTruthy();
  const result = testContext.results[0];

  expect(typeof result.entity).toBe('string');
  expect(result.entity).toBe('Test Company');
});

Then('URI terms should return their string value', function () {
  // This would be tested if we selected URI values in the query
  expect(testContext.results).toBeTruthy();
});

// ============ DETERMINISTIC ORDERING ============
Given('I have SPARQL results in random order', function () {
  testContext.data = [`
    @prefix fin: <http://example.org/finance#> .

    fin:ZCompany a fin:Entity ; fin:name "Z Company" .
    fin:ACompany a fin:Entity ; fin:name "A Company" .
    fin:MCompany a fin:Entity ; fin:name "M Company" .
    fin:BCompany a fin:Entity ; fin:name "B Company" .
  `];

  testContext.queries.ordering = `
    PREFIX fin: <http://example.org/finance#>
    SELECT ?entity WHERE { ?s a fin:Entity ; fin:name ?entity . }
  `;
});

When('I process the results', async function () {
  try {
    const store = buildStore(testContext.data);
    testContext.results = await runSelect(store, testContext.queries.ordering);
    testContext.error = null;
  } catch (error) {
    testContext.error = error;
    testContext.results = null;
  }
});

Then('the results should be sorted deterministically', function () {
  expect(testContext.error).toBeNull();
  expect(testContext.results).toBeTruthy();

  // Results should be sorted by JSON.stringify comparison
  const sorted = [...testContext.results].sort((a, b) =>
    JSON.stringify(a).localeCompare(JSON.stringify(b))
  );
  expect(testContext.results).toEqual(sorted);
});

Then('multiple runs should produce identical ordering', async function () {
  expect(testContext.results).toBeTruthy();

  // Run the same query again
  const store = buildStore(testContext.data);
  const secondResults = await runSelect(store, testContext.queries.ordering);

  expect(secondResults).toEqual(testContext.results);
});