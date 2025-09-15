/**
 * Truly Universal CSV to RDF Converter
 *
 * Converts ANY CSV to RDF without requiring specific headers or formats.
 * - Uses CSV headers as-is for property names
 * - Auto-detects data types
 * - Creates consistent entity structure
 */

import { parse } from 'csv-parse/sync';

/**
 * Convert any CSV to RDF
 * @param {string} csvContent - Raw CSV content
 * @param {string} baseIRI - Base IRI for the RDF
 * @param {string} entityType - Type for entities (default: 'Record')
 * @returns {string} RDF in Turtle format
 */
export function csvToRDF(csvContent, baseIRI = 'http://example.org/', entityType = 'Record') {
  // Ensure baseIRI ends with / or #
  if (!baseIRI.endsWith('/') && !baseIRI.endsWith('#')) {
    baseIRI += '/';
  }

  // Parse CSV with headers
  const records = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    cast: function(value, context) {
      // Auto-detect numbers
      if (context.header) return value;

      // Try to parse as number
      const num = Number(value);
      if (!isNaN(num) && value !== '') {
        return num;
      }

      // Try to parse as boolean
      if (value.toLowerCase() === 'true') return true;
      if (value.toLowerCase() === 'false') return false;

      // Return as string
      return value;
    }
  });

  // Start building RDF
  let ttl = `@prefix : <${baseIRI}> .\n`;
  ttl += `@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .\n`;
  ttl += `@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .\n\n`;

  // Convert each record
  records.forEach((record, index) => {
    const entityId = `${entityType}${index + 1}`;
    ttl += `:${entityId} a :${entityType}`;

    // Add all properties from CSV columns
    for (const [key, value] of Object.entries(record)) {
      if (value === null || value === undefined || value === '') continue;

      // Clean property name (remove spaces, special chars)
      const propName = key
        .replace(/[^a-zA-Z0-9_]/g, '_')  // Replace non-alphanumeric with underscore
        .replace(/^[0-9]/, '_$&')         // Prefix with _ if starts with number
        .replace(/_+/g, '_')              // Collapse multiple underscores
        .replace(/^_+|_+$/g, '');         // Trim underscores

      if (!propName) continue;

      ttl += ` ;\n    :${propName} `;

      // Add value with appropriate type
      if (typeof value === 'number') {
        if (Number.isInteger(value)) {
          ttl += `${value}`;
        } else {
          ttl += `${value}`;
        }
      } else if (typeof value === 'boolean') {
        ttl += `${value}`;
      } else {
        // String value - escape quotes and newlines
        const escaped = String(value)
          .replace(/\\/g, '\\\\')
          .replace(/"/g, '\\"')
          .replace(/\n/g, '\\n')
          .replace(/\r/g, '\\r')
          .replace(/\t/g, '\\t');
        ttl += `"${escaped}"`;
      }
    }

    ttl += ' .\n\n';
  });

  return ttl;
}

/**
 * Get RDF schema from CSV headers
 * Useful for understanding the data structure
 */
export function getSchemaFromCSV(csvContent, baseIRI = 'http://example.org/', entityType = 'Record') {
  if (!baseIRI.endsWith('/') && !baseIRI.endsWith('#')) {
    baseIRI += '/';
  }

  const records = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    to: 1  // Only need first row to get schema
  });

  if (records.length === 0) return '';

  let ttl = `@prefix : <${baseIRI}> .\n`;
  ttl += `@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .\n`;
  ttl += `@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .\n\n`;

  // Define the entity class
  ttl += `:${entityType} a rdfs:Class ;\n`;
  ttl += `    rdfs:label "${entityType}" ;\n`;
  ttl += `    rdfs:comment "Entity type for CSV records" .\n\n`;

  // Define properties from headers
  const record = records[0];
  for (const key of Object.keys(record)) {
    const propName = key
      .replace(/[^a-zA-Z0-9_]/g, '_')
      .replace(/^[0-9]/, '_$&')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '');

    if (!propName) continue;

    ttl += `:${propName} a rdf:Property ;\n`;
    ttl += `    rdfs:label "${key}" ;\n`;
    ttl += `    rdfs:domain :${entityType} ;\n`;

    // Guess range based on sample value
    const value = record[key];
    if (typeof value === 'number') {
      ttl += `    rdfs:range xsd:decimal ;\n`;
    } else if (typeof value === 'boolean') {
      ttl += `    rdfs:range xsd:boolean ;\n`;
    } else {
      ttl += `    rdfs:range xsd:string ;\n`;
    }

    ttl += `    rdfs:comment "Mapped from CSV column: ${key}" .\n\n`;
  }

  return ttl;
}