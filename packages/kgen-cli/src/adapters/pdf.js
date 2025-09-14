/**
 * PDF Adapter for KGEN Ingestion
 *
 * Extracts tables from PDF documents (best-effort)
 * Note: PDF table extraction is inherently imperfect due to the format's nature
 */

import pdf from 'pdf-parse';
import { promises as fs } from 'fs';

/**
 * Read PDF file and extract tables (best-effort)
 * @param {string} filePath - Path to PDF file
 * @param {object} options - Reading options
 * @returns {Promise<object>} Canonical JSON representation of extracted data
 */
export async function readPdfTables(filePath, options = {}) {
  const dataBuffer = await fs.readFile(filePath);

  const data = await pdf(dataBuffer, {
    // Attempt to preserve formatting
    normalizeWhitespace: false,
    // Include page breaks
    pagerender: (pageData) => {
      return pageData.getTextContent().then((textContent) => {
        let text = '';
        let lastY = null;

        // Try to detect table-like structures
        textContent.items.forEach((item) => {
          // Check for vertical position changes (new lines)
          if (lastY !== null && Math.abs(item.transform[5] - lastY) > 5) {
            text += '\n';
          }

          text += item.str;
          lastY = item.transform[5];
        });

        return text;
      });
    }
  });

  // Extract tables from text using heuristics
  const tables = extractTablesFromText(data.text);

  return {
    type: 'pdf-tables',
    source: filePath,
    metadata: {
      pages: data.numpages,
      info: data.info,
      tableCount: tables.length,
      textLength: data.text.length,
      warning: 'PDF table extraction is best-effort and may not be accurate'
    },
    data: tables
  };
}

/**
 * Extract tables from PDF text using heuristics
 */
function extractTablesFromText(text) {
  const tables = [];
  const lines = text.split('\n');

  let currentTable = null;
  let tableLines = [];

  for (const line of lines) {
    // Detect potential table rows (contains multiple spaces or tabs)
    if (isTableLine(line)) {
      if (!currentTable) {
        currentTable = {
          lines: [],
          startIndex: tables.length
        };
      }
      tableLines.push(line);
    } else if (currentTable && tableLines.length > 2) {
      // End of table detected
      const table = parseTableLines(tableLines);
      if (table && table.data.length > 0) {
        tables.push(table);
      }
      currentTable = null;
      tableLines = [];
    } else if (currentTable) {
      // Reset if not enough lines for a table
      currentTable = null;
      tableLines = [];
    }
  }

  // Handle last table if exists
  if (tableLines.length > 2) {
    const table = parseTableLines(tableLines);
    if (table && table.data.length > 0) {
      tables.push(table);
    }
  }

  return tables;
}

/**
 * Check if a line looks like a table row
 */
function isTableLine(line) {
  // Must have content
  if (!line || line.trim().length < 3) return false;

  // Count separators (multiple spaces or tabs)
  const separators = line.match(/\s{2,}|\t+/g);

  // Likely a table if has multiple columns
  return separators && separators.length >= 1;
}

/**
 * Parse table lines into structured data
 */
function parseTableLines(lines) {
  if (lines.length === 0) return null;

  // Split lines into cells
  const rows = lines.map(line => splitTableRow(line));

  // Filter out empty rows
  const validRows = rows.filter(row => row && row.length > 0);

  if (validRows.length === 0) return null;

  // Determine if first row is header
  const headers = shouldTreatAsHeader(validRows[0]) ? validRows[0] : null;
  const dataRows = headers ? validRows.slice(1) : validRows;

  // Convert to objects if headers detected
  let data;
  if (headers) {
    data = dataRows.map(row => {
      const obj = {};
      headers.forEach((header, index) => {
        obj[header] = row[index] || null;
      });
      return obj;
    });
  } else {
    data = dataRows;
  }

  return {
    headers,
    rowCount: dataRows.length,
    columnCount: headers ? headers.length : (dataRows[0] ? dataRows[0].length : 0),
    data
  };
}

/**
 * Split a table row into cells
 */
function splitTableRow(line) {
  // Split by multiple spaces or tabs
  const cells = line.split(/\s{2,}|\t+/);

  // Clean and filter cells
  return cells
    .map(cell => cell.trim())
    .filter(cell => cell.length > 0);
}

/**
 * Heuristic to determine if row should be treated as headers
 */
function shouldTreatAsHeader(cells) {
  // Check if all cells are non-numeric strings
  return cells.every(cell => {
    if (!cell) return false;
    const trimmed = String(cell).trim();
    if (trimmed === '') return false;

    // Check if it's not a pure number
    return isNaN(Number(trimmed)) || trimmed.match(/[a-zA-Z]/);
  });
}

/**
 * Read all text from PDF
 */
export async function readPdfText(filePath, options = {}) {
  const dataBuffer = await fs.readFile(filePath);
  const data = await pdf(dataBuffer);

  return {
    type: 'pdf-text',
    source: filePath,
    metadata: {
      pages: data.numpages,
      info: data.info
    },
    data: {
      text: data.text,
      lines: data.text.split('\n'),
      wordCount: data.text.split(/\s+/).length
    }
  };
}

/**
 * Read PDF tables as simple array
 */
export async function readPdfTablesSimple(filePath) {
  const result = await readPdfTables(filePath);

  // Flatten all tables into single array
  const allRecords = [];

  for (const table of result.data) {
    if (Array.isArray(table.data)) {
      allRecords.push(...table.data);
    }
  }

  return allRecords;
}