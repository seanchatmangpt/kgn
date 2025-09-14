/**
 * CSV Adapter for KGEN Ingestion
 *
 * Reads CSV files and converts to canonical JSON structure
 * Handles various delimiters, encodings, and data types
 */

import { parse } from 'csv-parse';
import { promises as fs } from 'fs';
import { createReadStream } from 'fs';

/**
 * Read CSV file and convert to canonical JSON
 * @param {string} filePath - Path to CSV file
 * @param {object} options - Parsing options
 * @returns {Promise<object>} Canonical JSON representation
 */
export async function readCSV(filePath, options = {}) {
  const {
    delimiter = ',',
    encoding = 'utf8',
    headers = true,  // Use headers for consistency
    columns = undefined,  // Map headers to columns
    skip_empty_lines = true,
    trim = true,
    cast = true,
    cast_date = true,
    limit = undefined
  } = options;

  // Map headers option to csv-parse columns option
  const columnsOption = columns !== undefined ? columns : headers;

  return new Promise((resolve, reject) => {
    const records = [];
    let rowCount = 0;
    let columnCount = 0;
    let headerFields = [];

    const parser = parse({
      delimiter,
      columns: columnsOption,
      skip_empty_lines,
      trim,
      cast,
      cast_date,
      to: limit
    });

    const stream = createReadStream(filePath, { encoding });

    stream
      .pipe(parser)
      .on('data', (record) => {
        // Track headers on first record
        if (records.length === 0 && columnsOption === true) {
          headerFields = Object.keys(record);
          columnCount = headerFields.length;
        }
        rowCount++;
        records.push(normalizeRecord(record));
      })
      .on('end', () => {
        resolve({
          type: 'csv',
          source: filePath,
          metadata: {
            encoding,
            delimiter,
            rowCount,
            columnCount,
            headers: columnsOption === true ? true : columnsOption
          },
          data: {
            rows: records
          }
        });
      })
      .on('error', reject);
  });
}

/**
 * Normalize CSV record values
 */
function normalizeRecord(record) {
  const normalized = {};

  for (const [key, value] of Object.entries(record)) {
    // Handle various data types
    if (value === null || value === undefined || value === '') {
      normalized[key] = null;
    } else if (typeof value === 'string') {
      // Try to parse numbers
      const num = Number(value);
      if (!isNaN(num) && value.trim() === num.toString()) {
        normalized[key] = num;
      } else if (value.toLowerCase() === 'true') {
        normalized[key] = true;
      } else if (value.toLowerCase() === 'false') {
        normalized[key] = false;
      } else {
        normalized[key] = value;
      }
    } else {
      normalized[key] = value;
    }
  }

  return normalized;
}

/**
 * Read CSV file as simple array (no metadata)
 */
export async function readCSVSimple(filePath, options = {}) {
  const result = await readCSV(filePath, options);
  return result.data;
}

/**
 * Detect CSV delimiter automatically
 */
export async function detectDelimiter(filePath, sampleLines = 5) {
  const content = await fs.readFile(filePath, 'utf8');
  const lines = content.split('\n').slice(0, sampleLines);

  const delimiters = [',', ';', '\t', '|'];
  const counts = {};

  for (const delimiter of delimiters) {
    counts[delimiter] = 0;
    for (const line of lines) {
      counts[delimiter] += (line.match(new RegExp(delimiter, 'g')) || []).length;
    }
  }

  // Return delimiter with highest count
  return Object.entries(counts).reduce((a, b) => counts[a] > counts[b] ? a : b)[0];
}

/**
 * Read CSV with auto-detected settings
 */
export async function readCSVAuto(filePath) {
  const delimiter = await detectDelimiter(filePath);

  return readCSV(filePath, {
    delimiter,
    columns: true,
    skip_empty_lines: true,
    trim: true,
    cast: true
  });
}