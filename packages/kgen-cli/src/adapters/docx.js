/**
 * DOCX Adapter for KGEN Ingestion
 *
 * Extracts tables from Word documents (.docx) and converts to canonical JSON
 */

import mammoth from 'mammoth';
import { promises as fs } from 'fs';
import { JSDOM } from 'jsdom';

/**
 * Read DOCX file and extract tables
 * @param {string} filePath - Path to DOCX file
 * @param {object} options - Reading options
 * @returns {Promise<object>} Canonical JSON representation of tables
 */
export async function readDocxTables(filePath, options = {}) {
  const buffer = await fs.readFile(filePath);

  // Convert DOCX to HTML
  const result = await mammoth.convertToHtml({
    buffer,
    convertImage: mammoth.images.imgElement(() => {
      // Skip images for table extraction
      return { src: '' };
    })
  });

  if (result.messages.length > 0) {
    console.warn('DOCX conversion warnings:', result.messages);
  }

  // Parse HTML to extract tables
  const dom = new JSDOM(result.value);
  const document = dom.window.document;
  const tables = extractTablesFromHTML(document);

  return {
    type: 'docx-tables',
    source: filePath,
    metadata: {
      tableCount: tables.length,
      messages: result.messages
    },
    data: tables
  };
}

/**
 * Extract tables from HTML document
 */
function extractTablesFromHTML(document) {
  const tables = [];
  const tableElements = document.querySelectorAll('table');

  tableElements.forEach((tableElement, tableIndex) => {
    const rows = [];
    const headers = [];
    let hasHeaders = false;

    // Process rows
    const rowElements = tableElement.querySelectorAll('tr');

    rowElements.forEach((rowElement, rowIndex) => {
      const cells = [];
      const cellElements = rowElement.querySelectorAll('td, th');

      cellElements.forEach((cellElement) => {
        const text = cellElement.textContent.trim();
        cells.push(text);

        // Check if this is a header row
        if (cellElement.tagName === 'TH') {
          hasHeaders = true;
        }
      });

      if (rowIndex === 0 && (hasHeaders || shouldTreatAsHeader(cells))) {
        headers.push(...cells);
      } else {
        rows.push(cells);
      }
    });

    // Convert to objects if headers are detected
    let data;
    if (headers.length > 0) {
      data = rows.map(row => {
        const obj = {};
        headers.forEach((header, index) => {
          obj[header] = row[index] || null;
        });
        return obj;
      });
    } else {
      data = rows;
    }

    tables.push({
      index: tableIndex,
      headers: headers.length > 0 ? headers : null,
      rowCount: rows.length,
      columnCount: headers.length || (rows[0] ? rows[0].length : 0),
      data
    });
  });

  return tables;
}

/**
 * Heuristic to determine if first row should be treated as headers
 */
function shouldTreatAsHeader(cells) {
  // Check if all cells are non-numeric strings
  return cells.every(cell => {
    if (!cell) return false;
    const trimmed = cell.trim();
    if (trimmed === '') return false;

    // Check if it's not a number
    return isNaN(Number(trimmed));
  });
}

/**
 * Read all content from DOCX (not just tables)
 */
export async function readDocxContent(filePath, options = {}) {
  const buffer = await fs.readFile(filePath);

  const result = await mammoth.extractRawText({ buffer });

  return {
    type: 'docx-content',
    source: filePath,
    metadata: {
      messages: result.messages
    },
    data: {
      text: result.value,
      lines: result.value.split('\n'),
      wordCount: result.value.split(/\s+/).length
    }
  };
}

/**
 * Read DOCX tables as simple array
 */
export async function readDocxTablesSimple(filePath) {
  const result = await readDocxTables(filePath);

  // Flatten all tables into single array
  const allRecords = [];

  for (const table of result.data) {
    if (Array.isArray(table.data)) {
      allRecords.push(...table.data);
    }
  }

  return allRecords;
}