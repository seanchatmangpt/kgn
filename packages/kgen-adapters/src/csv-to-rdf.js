import { parse } from 'csv-parse/sync';
import { readFile } from 'node:fs/promises';

/**
 * Convert CSV financial data to RDF Turtle format
 * @param {string} csvContent - CSV content as string
 * @param {string} baseURI - Base URI for RDF resources
 * @returns {string} Turtle formatted RDF
 */
export function csvToRDF(csvContent, baseURI = 'https://kgen.dev/') {
  const records = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true
  });

  let turtle = `@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
@prefix fin: <${baseURI}ontologies/finance#> .
@prefix org: <${baseURI}ontologies/organization#> .

# Financial transactions loaded from CSV
`;

  records.forEach((record, index) => {
    // Map account names to RDF URIs
    const accountMap = {
      'SalesRevenue': 'fin:SalesRevenue',
      'CostOfGoodsSold': 'fin:CostOfGoodsSold',
      'IntercompanyCOGS': 'fin:IntercompanyCOGS',
      'OperatingExpenses': 'fin:OperatingExpenses',
      'InterestExpense': 'fin:InterestExpense',
      'TaxExpense': 'fin:TaxExpense',
      'Depreciation': 'fin:Depreciation',
      'Amortization': 'fin:Amortization'
    };

    const account = accountMap[record.account] || `fin:${record.account}`;
    const isIntercompany = record.intercompany === 'true' ? 'true' : 'false';

    turtle += `
# Transaction ${index + 1}: ${record.description}
[] a fin:Transaction ;
   fin:hasDate "${record.date}"^^xsd:date ;
   fin:hasEntity org:${record.entity.replace(/\s+/g, '')} ;
   fin:hasAccount ${account} ;
   fin:description "${record.description}" ;
   fin:hasAmount "${record.amount}"^^xsd:decimal ;
   fin:hasCurrency "${record.currency}" ;
   fin:isIntercompany "${isIntercompany}"^^xsd:boolean .
`;
  });

  return turtle;
}

/**
 * Load CSV file and convert to RDF
 * @param {string} csvPath - Path to CSV file
 * @param {string} baseURI - Base URI for RDF resources
 * @returns {Promise<string>} Turtle formatted RDF
 */
export async function loadCSVtoRDF(csvPath, baseURI = 'https://kgen.dev/') {
  const csvContent = await readFile(csvPath, 'utf8');
  return csvToRDF(csvContent, baseURI);
}