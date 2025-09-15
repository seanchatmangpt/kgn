**package.json**

```json
{
  "name": "staticpack-njk-rdf",
  "type": "module",
  "scripts": {
    "start": "node src/demo.js"
  },
  "dependencies": {
    "@comunica/query-sparql": "^3.2.0",
    "@zazuko/env-node": "^3.0.0",
    "gray-matter": "^4.0.3",
    "n3": "^1.17.4",
    "nunjucks": "^3.2.4",
    "rdf-validate-shacl": "^2.6.7"
  }
}
```

**src/mini-engine.js**

```js
// Minimal deterministic runner: Front matter → SHACL validate → SPARQL → Nunjucks render.
import nunjucks from 'nunjucks';
import matter from 'gray-matter';
import { Parser, Store } from 'n3';
import { QueryEngine } from '@comunica/query-sparql';
import rdf from '@zazuko/env-node';
import SHACLValidator from 'rdf-validate-shacl';

// ---------- Front matter ----------
export function parseFrontmatter(md) {
  const fm = matter(md, { language: 'yaml' });
  if (!fm.data || typeof fm.content !== 'string') throw new Error('front matter required');
  return { frontmatter: fm.data, body: fm.content };
}

// ---------- RDF store helpers ----------
const parseTurtle = (ttl, baseIRI = 'http://example.org/') =>
  new Store(new Parser({ baseIRI }).parse(ttl));

export function buildStore(ttls, baseIRI) {
  const store = new Store();
  for (const ttl of ttls) for (const q of parseTurtle(ttl, baseIRI)) store.addQuad(q);
  return store;
}

export async function validateShacl(dataStore, shapesTurtle) {
  const shapes = parseTurtle(shapesTurtle);
  const dataDs = rdf.dataset([...dataStore]);
  const shapesDs = rdf.dataset([...shapes]);
  const validator = new SHACLValidator(shapesDs, { factory: rdf });
  const report = await validator.validate(dataDs);
  return { conforms: report.conforms, results: report.results };
}

// ---------- SPARQL ----------
const qEngine = new QueryEngine();

export async function runSelect(store, sparql) {
  const stream = await qEngine.queryBindings(sparql.trim(), { sources: [store] });
  const rows = [];
  for await (const b of stream) {
    const row = {};
    for (const v of b.keys()) {
      const term = b.get(v);
      row[v.value] = term ? termToJs(term) : null;
    }
    rows.push(row);
  }
  rows.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return rows;
}

function termToJs(t) {
  if (t.termType === 'Literal') {
    const dt = t.datatype?.value || '';
    if (dt.endsWith('#boolean')) return t.value === 'true';
    if (dt.endsWith('#decimal') || dt.endsWith('#integer') || dt.endsWith('#double')) return Number(t.value);
    return t.value;
  }
  return t.value;
}

// ---------- Render ----------
export async function renderReport({ templateMd, dataTtls = [], shapesTtl, sparql, baseIRI = 'http://example.org/' }) {
  const { frontmatter, body } = parseFrontmatter(templateMd);

  const dataStore = buildStore(dataTtls, baseIRI);
  const rep = await validateShacl(dataStore, shapesTtl);
  if (!rep.conforms) throw new Error('SHACL failed');

  const rows = await runSelect(dataStore, sparql);

  const env = new nunjucks.Environment(null, { autoescape: false, throwOnUndefined: true });
  return env.renderString(body, {
    ...frontmatter,
    queries: { financials: rows }
  });
}
```

**src/demo.js**

```js
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { renderReport } from './mini-engine.js';

const baseIRI = 'https://kgen.dev/';

async function main() {
  const templateMd = await readFile(resolve('assets/template.md'), 'utf8');
  const ontologyTtl = await readFile(resolve('assets/ontology.ttl'), 'utf8');
  const factsTtl = await readFile(resolve('assets/facts.ttl'), 'utf8');
  const shapesTtl = await readFile(resolve('assets/shapes.ttl'), 'utf8');
  const sparql = await readFile(resolve('assets/query.sparql'), 'utf8');

  const out = await renderReport({
    templateMd,
    dataTtls: [ontologyTtl, factsTtl],
    shapesTtl,
    sparql,
    baseIRI
  });

  console.log(out);
}

main().catch(e => { console.error(e); process.exit(1); });
```

**assets/template.md**

```md
---
apiVersion: kgen.frontmatter/v1
kind: StaticPack
id: com.globalwidgets.consolidated-report
version: "1.0.0"
description: "Consolidated Q4 report (deterministic, no human write paths)"
owners:
  - finance@globalwidgets.example
labels:
  domain: finance
  report: consolidated-q4
time:
  now: "2025-12-31T23:59:59Z"
  asOf: "2025-12-31T23:59:59Z"
  tz: "UTC"
  period:
    start: "2025-10-01"
    end: "2025-12-31"
    label: "Q4 2025"
ontologies:
  financeCanon: "ontology://blake3-256:demo-finance-v1"
shapes:
  accountingPrinciples: "shapes://blake3-256:demo-gaap-v1"
queries:
  financials: "query://blake3-256:demo-financials-v1"
---

# Consolidated Financial Report — Global Widgets Inc.

**Period:** {{ time.period.label }}  
**As of:** {{ time.asOf }}

---

## Consolidated Income Statement (USD)

{% set row = queries.financials and queries.financials[0] or {} %}

| Metric | Amount (USD) |
| :--- | ---: |
| Gross Revenue | {{ row.grossExternalRevenue or '0' }} |
| Less: Intercompany Revenue | {{ row.intercoRevenueUSD or '0' }} |
| **Consolidated Revenue** | **{{ row.consolidatedRevenue or '0' }}** |
| | |
| Gross COGS | {{ row.totalCogs or '0' }} |
| Plus: Intercompany COGS | {{ row.intercoCogsUSD or '0' }} |
| **Consolidated COGS** | **{{ row.consolidatedCogs or '0' }}** |
| | |
| **Consolidated Gross Profit** | **{{ row.grossProfit or '0' }}** |
| Total Operating Expenses | {{ row.consolidatedOpex or '0' }} |
| **Consolidated Net Income** | **{{ row.netIncome or '0' }}** |

---

## Key Performance Indicators

| Metric | Value |
| :--- | ---: |
| Interest Expense | {{ row.interestUSD or '0' }} |
| Tax Expense | {{ row.taxUSD or '0' }} |
| Depreciation | {{ row.depEUR_USD or '0' }} |
| Amortization | {{ row.amortEUR_USD or '0' }} |
| **Consolidated EBITDA** | **{{ row.ebitda or '0' }}** |
| **Debt Covenant (EBITDA ≥ 200000)** | **{% if row.covenantCheck %}PASS{% else %}FAIL{% endif %}** |

---

*All figures are deterministically computed from attested inputs (OWL, SHACL, SPARQL) for {{ time.period.label }}; no human write paths.*
```

**assets/ontology.ttl**

```ttl
@prefix rdf:  <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix owl:  <http://www.w3.org/2002/07/owl#> .
@prefix xsd:  <http://www.w3.org/2001/XMLSchema#> .
@prefix fin:  <https://kgen.dev/ontologies/finance#> .
@prefix org:  <https://kgen.dev/ontologies/organization#> .

fin: a owl:Ontology ;
  rdfs:label "Finance Canon (Minimal)" .

fin:Transaction a rdfs:Class .
fin:Account a rdfs:Class .
org:Entity a rdfs:Class .

fin:Revenue rdfs:subClassOf fin:Account .
fin:Expense rdfs:subClassOf fin:Account .
fin:SalesRevenue rdfs:subClassOf fin:Revenue .
fin:IntercompanyRevenue rdfs:subClassOf fin:Revenue .
fin:CostOfGoodsSold rdfs:subClassOf fin:Expense .
fin:IntercompanyCOGS rdfs:subClassOf fin:Expense .
fin:OperatingExpenses rdfs:subClassOf fin:Expense .
fin:InterestExpense rdfs:subClassOf fin:Expense .
fin:TaxExpense rdfs:subClassOf fin:Expense .
fin:Depreciation rdfs:subClassOf fin:Expense .
fin:Amortization rdfs:subClassOf fin:Expense .

fin:hasAccount a rdf:Property ; rdfs:domain fin:Transaction ; rdfs:range fin:Account .
fin:hasEntity a rdf:Property ; rdfs:domain fin:Transaction ; rdfs:range org:Entity .
fin:hasDate a rdf:Property ; rdfs:domain fin:Transaction ; rdfs:range xsd:date .
fin:hasAmount a rdf:Property ; rdfs:domain fin:Transaction ; rdfs:range xsd:decimal .
fin:hasCurrency a rdf:Property ; rdfs:domain fin:Transaction ; rdfs:range xsd:string .
fin:isIntercompany a rdf:Property ; rdfs:domain fin:Transaction ; rdfs:range xsd:boolean .
```

**assets/shapes.ttl**

```ttl
@prefix sh:   <http://www.w3.org/ns/shacl#> .
@prefix xsd:  <http://www.w3.org/2001/XMLSchema#> .
@prefix fin:  <https://kgen.dev/ontologies/finance#> .

fin:TransactionShape a sh:NodeShape ;
  sh:targetClass fin:Transaction ;
  sh:property [
    sh:path fin:hasAmount ;
    sh:datatype xsd:decimal ;
    sh:minCount 1
  ] ;
  sh:property [
    sh:path fin:hasCurrency ;
    sh:in ("USD" "EUR") ;
    sh:minCount 1
  ] ;
  sh:property [
    sh:path fin:hasAccount ;
    sh:minCount 1
  ] ;
  sh:property [
    sh:path fin:isIntercompany ;
    sh:datatype xsd:boolean ;
    sh:minCount 1
  ] .

fin:TransactionDateShape a sh:NodeShape ;
  sh:targetClass fin:Transaction ;
  sh:property [
    sh:path fin:hasDate ;
    sh:datatype xsd:date ;
    sh:minCount 1
  ] .
```

**assets/query.sparql**

```sparql
PREFIX fin: <https://kgen.dev/ontologies/finance#>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>

SELECT
  (?grossExternalRevenue - ?intercoRevenueUSD AS ?consolidatedRevenue)
  (?cogsUSD + ?cogsEUR_USD - ?intercoCogsUSD AS ?consolidatedCogs)
  ((?grossExternalRevenue - ?intercoRevenueUSD) - (?cogsUSD + ?cogsEUR_USD - ?intercoCogsUSD) AS ?grossProfit)
  (?opexUSD + ?opexEUR_USD AS ?consolidatedOpex)
  (((?grossExternalRevenue - ?intercoRevenueUSD) - (?cogsUSD + ?cogsEUR_USD - ?intercoCogsUSD)) - (?opexUSD + ?opexEUR_USD) AS ?netIncome)
  (?netIncome + ?interestUSD + ?taxUSD + ?depEUR_USD + ?amortEUR_USD AS ?ebitda)
  ((?ebitda >= 200000) AS ?covenantCheck)
  ?grossExternalRevenue ?intercoRevenueUSD ?totalCogs ?intercoCogsUSD ?interestUSD ?taxUSD ?depEUR_USD ?amortEUR_USD
WHERE {
  BIND(1.10 AS ?fxRate)

  {
    SELECT
      (SUM(?revUSDext) + SUM(?revEURext) * ?fxRate) AS ?grossExternalRevenue
      (SUM(?revUSDinterco)) AS ?intercoRevenueUSD

      (SUM(?cogsUSDext)) AS ?cogsUSD
      (SUM(?cogsEURext) * ?fxRate) AS ?cogsEUR_USD
      (SUM(?cogsUSDinterco)) AS ?intercoCogsUSD
      ((SUM(?cogsUSDext) + SUM(?cogsEURext) * ?fxRate)) AS ?totalCogs

      (SUM(?opexUSDv)) AS ?opexUSD
      (SUM(?opexEURv) * ?fxRate) AS ?opexEUR_USD

      (SUM(?interestV)) AS ?interestUSD
      (SUM(?taxV)) AS ?taxUSD
      (SUM(?depEUR) * ?fxRate) AS ?depEUR_USD
      (SUM(?amortEUR) * ?fxRate) AS ?amortEUR_USD
    WHERE {
      ?tx a fin:Transaction ;
          fin:hasAmount ?amt ;
          fin:hasCurrency ?ccy ;
          fin:hasAccount ?acct ;
          fin:isIntercompany ?ic .

      # Revenue buckets
      BIND(IF(?acct = fin:SalesRevenue && !?ic && ?ccy = "USD", ?amt, 0) AS ?revUSDext)
      BIND(IF(?acct = fin:SalesRevenue &&  ?ic && ?ccy = "USD", ?amt, 0) AS ?revUSDinterco)
      BIND(IF(?acct = fin:SalesRevenue && !?ic && ?ccy = "EUR", ?amt, 0) AS ?revEURext)

      # COGS buckets
      BIND(IF(?acct = fin:CostOfGoodsSold && !?ic && ?ccy = "USD", ?amt, 0) AS ?cogsUSDext)
      BIND(IF(?acct = fin:CostOfGoodsSold && !?ic && ?ccy = "EUR", ?amt, 0) AS ?cogsEURext)
      BIND(IF(?acct = fin:IntercompanyCOGS &&  ?ic && ?ccy = "USD", ?amt, 0) AS ?cogsUSDinterco)

      # OPEX buckets
      BIND(IF(?acct = fin:OperatingExpenses && ?ccy = "USD", ?amt, 0) AS ?opexUSDv)
      BIND(IF(?acct = fin:OperatingExpenses && ?ccy = "EUR", ?amt, 0) AS ?opexEURv)

      # Other P&L components
      BIND(IF(?acct = fin:InterestExpense, ?amt, 0) AS ?interestV)
      BIND(IF(?acct = fin:TaxExpense, ?amt, 0) AS ?taxV)
      BIND(IF(?acct = fin:Depreciation && ?ccy = "EUR", ?amt, 0) AS ?depEUR)
      BIND(IF(?acct = fin:Amortization && ?ccy = "EUR", ?amt, 0) AS ?amortEUR)
    }
    GROUP BY ?fxRate
  }
}
```

**assets/facts.ttl**

```ttl
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
@prefix fin: <https://kgen.dev/ontologies/finance#> .

# External revenue
[] a fin:Transaction ; fin:hasAccount fin:SalesRevenue ; fin:hasAmount "500000"^^xsd:decimal ; fin:hasCurrency "USD" ; fin:isIntercompany "false"^^xsd:boolean ; fin:hasDate "2025-11-15"^^xsd:date .
[] a fin:Transaction ; fin:hasAccount fin:SalesRevenue ; fin:hasAmount "200000"^^xsd:decimal ; fin:hasCurrency "EUR" ; fin:isIntercompany "false"^^xsd:boolean ; fin:hasDate "2025-12-01"^^xsd:date .

# Intercompany revenue
[] a fin:Transaction ; fin:hasAccount fin:SalesRevenue ; fin:hasAmount "50000"^^xsd:decimal ; fin:hasCurrency "USD" ; fin:isIntercompany "true"^^xsd:boolean ; fin:hasDate "2025-10-20"^^xsd:date .

# COGS external
[] a fin:Transaction ; fin:hasAccount fin:CostOfGoodsSold ; fin:hasAmount "200000"^^xsd:decimal ; fin:hasCurrency "USD" ; fin:isIntercompany "false"^^xsd:boolean ; fin:hasDate "2025-12-10"^^xsd:date .
[] a fin:Transaction ; fin:hasAccount fin:CostOfGoodsSold ; fin:hasAmount "100000"^^xsd:decimal ; fin:hasCurrency "EUR" ; fin:isIntercompany "false"^^xsd:boolean ; fin:hasDate "2025-12-10"^^xsd:date .

# COGS intercompany
[] a fin:Transaction ; fin:hasAccount fin:IntercompanyCOGS ; fin:hasAmount "30000"^^xsd:decimal ; fin:hasCurrency "USD" ; fin:isIntercompany "true"^^xsd:boolean ; fin:hasDate "2025-11-30"^^xsd:date .

# OPEX
[] a fin:Transaction ; fin:hasAccount fin:OperatingExpenses ; fin:hasAmount "120000"^^xsd:decimal ; fin:hasCurrency "USD" ; fin:isIntercompany "false"^^xsd:boolean ; fin:hasDate "2025-12-20"^^xsd:date .
[] a fin:Transaction ; fin:hasAccount fin:OperatingExpenses ; fin:hasAmount "20000"^^xsd:decimal ; fin:hasCurrency "EUR" ; fin:isIntercompany "false"^^xsd:boolean ; fin:hasDate "2025-12-21"^^xsd:date .

# Other P&L
[] a fin:Transaction ; fin:hasAccount fin:InterestExpense ; fin:hasAmount "10000"^^xsd:decimal ; fin:hasCurrency "USD" ; fin:isIntercompany "false"^^xsd:boolean ; fin:hasDate "2025-12-05"^^xsd:date .
[] a fin:Transaction ; fin:hasAccount fin:TaxExpense ; fin:hasAmount "38000"^^xsd:decimal ; fin:hasCurrency "USD" ; fin:isIntercompany "false"^^xsd:boolean ; fin:hasDate "2025-12-28"^^xsd:date .
[] a fin:Transaction ; fin:hasAccount fin:Depreciation ; fin:hasAmount "5000"^^xsd:decimal ; fin:hasCurrency "EUR" ; fin:isIntercompany "false"^^xsd:boolean ; fin:hasDate "2025-12-29"^^xsd:date .
[] a fin:Transaction ; fin:hasAccount fin:Amortization ; fin:hasAmount "3000"^^xsd:decimal ; fin:hasCurrency "EUR" ; fin:isIntercompany "false"^^xsd:boolean ; fin:hasDate "2025-12-29"^^xsd:date .
```
