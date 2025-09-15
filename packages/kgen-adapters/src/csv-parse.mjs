/**
 * CsvParseAdapter - CSV Parsing Adapter
 *
 * Implements CSV to RDF conversion using csv-parse.
 * NO DEFENSIVE PROGRAMMING - Deterministic failures only.
 */

import { parse } from 'csv-parse/sync';

export class CsvParseAdapter {
  constructor(options = {}) {
    this.options = {
      delimiter: options.delimiter || ',',
      columns: options.columns !== false, // Use first row as headers by default
      skip_empty_lines: true,
      trim: true,
      ...options
    };
  }

  /**
   * Parse CSV content to structured data
   * NO ERROR HANDLING - Let it crash if invalid
   */
  parse(csvContent) {
    return parse(csvContent, this.options);
  }

  /**
   * Convert CSV to RDF Turtle format
   * DETERMINISTIC - No fallbacks, no defaults
   */
  toRDF(csvContent, options) {
    const { baseURI, predicatePrefix, subjectColumn } = options;

    // Parse CSV - will throw if invalid
    const records = this.parse(csvContent);

    // Build RDF triples
    const triples = [];
    const headers = Object.keys(records[0]);

    // Add prefixes
    triples.push(`@prefix : <${baseURI}> .`);
    triples.push(`@prefix ${predicatePrefix}: <${baseURI}schema/> .`);
    triples.push('');

    // Convert each record to RDF
    records.forEach((record, index) => {
      const subjectId = record[subjectColumn] || `record_${index}`;
      const subject = `:${subjectId}`;

      headers.forEach(header => {
        if (header === subjectColumn) return;

        const predicate = `${predicatePrefix}:${header}`;
        const value = record[header];

        // Determine value type and format
        if (value === null || value === undefined || value === '') {
          return; // Skip empty values
        }

        let object;
        if (!isNaN(value) && !isNaN(parseFloat(value))) {
          // Numeric value
          object = value;
        } else if (value === 'true' || value === 'false') {
          // Boolean value
          object = value;
        } else {
          // String value - escape quotes
          object = `"${value.replace(/"/g, '\\"')}"`;
        }

        triples.push(`${subject} ${predicate} ${object} .`);
      });

      triples.push(''); // Empty line between records
    });

    return triples.join('\n');
  }

  /**
   * Convert CSV to JSON-LD format
   * DETERMINISTIC - No error handling
   */
  toJSONLD(csvContent, context) {
    const records = this.parse(csvContent);

    return {
      '@context': context,
      '@graph': records.map((record, index) => ({
        '@id': record.id || `_:record${index}`,
        ...record
      }))
    };
  }
}

export default CsvParseAdapter;