import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { buildStore, runSelect } from './src/mini-engine.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function test() {
  const ontologyTtl = await readFile(resolve(__dirname, 'assets/ontology.ttl'), 'utf8');
  const factsTtl = await readFile(resolve(__dirname, 'assets/facts.ttl'), 'utf8');

  const dataStore = buildStore([ontologyTtl, factsTtl], 'https://kgen.dev/');

  // Debug: Check what's in the store
  console.log('Testing basic query first...');
  const basicQuery = `
PREFIX fin: <https://kgen.dev/ontologies/finance#>

SELECT ?amt ?ccy ?ic
WHERE {
  ?tx a fin:Transaction ;
      fin:hasAccount <https://kgen.dev/ontologies/finance#SalesRevenue> ;
      fin:hasAmount ?amt ;
      fin:hasCurrency ?ccy ;
      fin:isIntercompany ?ic .
}
`;

  const basicResults = await runSelect(dataStore, basicQuery);
  console.log('Sales Revenue transactions:', JSON.stringify(basicResults, null, 2));

  // Test aggregation
  console.log('\nTesting aggregation...');
  const aggQuery = `
PREFIX fin: <https://kgen.dev/ontologies/finance#>

SELECT
  (SUM(?revUSD) AS ?totalUSDRevenue)
  (SUM(?revEUR) AS ?totalEURRevenue)
WHERE {
  ?tx a fin:Transaction ;
      fin:hasAccount <https://kgen.dev/ontologies/finance#SalesRevenue> ;
      fin:hasAmount ?amt ;
      fin:hasCurrency ?ccy ;
      fin:isIntercompany ?ic .

  BIND(IF(?ccy = "USD" && ?ic = false, ?amt, 0) AS ?revUSD)
  BIND(IF(?ccy = "EUR" && ?ic = false, ?amt, 0) AS ?revEUR)
}
`;

  const aggResults = await runSelect(dataStore, aggQuery);
  console.log('Aggregation results:', JSON.stringify(aggResults, null, 2));

  // Test the full complex query with fixed grouping
  console.log('\nTesting complex aggregation with GROUP BY...');
  const complexQuery = `
PREFIX fin: <https://kgen.dev/ontologies/finance#>

SELECT
  ?grossExternalRevenue
  ?intercoRevenueUSD
  ?cogsUSD
  ?cogsEUR_USD
WHERE {
  {
    SELECT
      (COALESCE(SUM(?revUSDext), 0) + COALESCE(SUM(?revEURext), 0) * 1.10 AS ?grossExternalRevenue)
      (COALESCE(SUM(?revUSDinterco), 0) AS ?intercoRevenueUSD)
      (COALESCE(SUM(?cogsUSDext), 0) AS ?cogsUSD)
      (COALESCE(SUM(?cogsEURext), 0) * 1.10 AS ?cogsEUR_USD)
    WHERE {
      ?tx a fin:Transaction ;
          fin:hasAmount ?amt ;
          fin:hasCurrency ?ccy ;
          fin:hasAccount ?acct ;
          fin:isIntercompany ?ic .

      # Revenue buckets
      OPTIONAL {
        FILTER(?acct = <https://kgen.dev/ontologies/finance#SalesRevenue> && ?ic = false && ?ccy = "USD")
        BIND(?amt AS ?revUSDext)
      }
      OPTIONAL {
        FILTER(?acct = <https://kgen.dev/ontologies/finance#SalesRevenue> && ?ic = true && ?ccy = "USD")
        BIND(?amt AS ?revUSDinterco)
      }
      OPTIONAL {
        FILTER(?acct = <https://kgen.dev/ontologies/finance#SalesRevenue> && ?ic = false && ?ccy = "EUR")
        BIND(?amt AS ?revEURext)
      }

      # COGS buckets
      OPTIONAL {
        FILTER(?acct = <https://kgen.dev/ontologies/finance#CostOfGoodsSold> && ?ic = false && ?ccy = "USD")
        BIND(?amt AS ?cogsUSDext)
      }
      OPTIONAL {
        FILTER(?acct = <https://kgen.dev/ontologies/finance#CostOfGoodsSold> && ?ic = false && ?ccy = "EUR")
        BIND(?amt AS ?cogsEURext)
      }
    }
  }
}
`;

  const complexResults = await runSelect(dataStore, complexQuery);
  console.log('Complex query results:', JSON.stringify(complexResults, null, 2));
}

test().catch(console.error);