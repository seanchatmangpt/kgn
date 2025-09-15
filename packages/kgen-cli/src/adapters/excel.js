/**
 * Excel Adapter for KGEN Ingestion
 *
 * Reads Excel files (XLSX/XLS) and converts to canonical JSON structure
 * Supports sheets, tables, and named ranges
 */

import * as XLSX from 'xlsx';
import { promises as fs } from 'fs';

/**
 * Read Excel file and convert to canonical JSON
 * @param {string} filePath - Path to Excel file
 * @param {object} options - Reading options
 * @returns {Promise<object>} Canonical JSON representation
 */
export async function readExcel(filePath, options = {}) {
  const buffer = await fs.readFile(filePath);
  const workbook = XLSX.read(buffer, {
    type: 'buffer',
    cellDates: true,
    cellNF: false,
    cellText: false,
    ...options
  });

  // Extract all named ranges
  const allNamedRanges = [];
  if (workbook.Workbook && workbook.Workbook.Names) {
    for (const name of workbook.Workbook.Names) {
      allNamedRanges.push(name);
    }
  }

  const result = {
    type: 'excel',
    source: filePath,
    metadata: {
      sheetCount: workbook.SheetNames.length,
      sheets: workbook.SheetNames,
      properties: workbook.Props || {},
      namedRanges: allNamedRanges
    },
    data: {}
  };

  // Process each sheet
  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];

    // Convert to JSON with proper types
    const jsonData = XLSX.utils.sheet_to_json(worksheet, {
      raw: false,
      dateNF: 'yyyy-mm-dd',
      defval: null,
      blankrows: false
    });

    // Get sheet range
    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');

    result.data[sheetName] = {
      rows: jsonData,
      rowCount: jsonData.length,
      columnCount: range.e.c - range.s.c + 1,
      range: worksheet['!ref'],
      tables: extractTables(worksheet),
      namedRanges: extractNamedRanges(workbook, sheetName)
    };
  }

  return result;
}

/**
 * Extract tables from worksheet
 */
function extractTables(worksheet) {
  const tables = [];

  if (worksheet['!tables']) {
    for (const table of worksheet['!tables']) {
      tables.push({
        name: table.name,
        range: table.ref,
        headers: table.headerRowCount > 0,
        totals: table.totalsRowCount > 0
      });
    }
  }

  return tables;
}

/**
 * Extract named ranges for a sheet
 */
function extractNamedRanges(workbook, sheetName) {
  const ranges = [];

  if (workbook.Workbook && workbook.Workbook.Names) {
    for (const name of workbook.Workbook.Names) {
      // Parse the reference to check if it's for this sheet
      if (name.Ref && name.Ref.includes(sheetName)) {
        ranges.push({
          name: name.Name,
          reference: name.Ref,
          comment: name.Comment
        });
      }
    }
  }

  return ranges;
}

/**
 * Read specific sheet from Excel file
 */
export async function readExcelSheet(filePath, sheetName, options = {}) {
  const fullData = await readExcel(filePath, options);

  if (!fullData.data[sheetName]) {
    throw new Error(`Sheet '${sheetName}' not found in ${filePath}`);
  }

  return {
    type: 'excel-sheet',
    source: filePath,
    sheet: sheetName,
    data: fullData.data[sheetName].rows
  };
}

/**
 * Read Excel file as simple array of records (first sheet only)
 */
export async function readExcelSimple(filePath, options = {}) {
  const buffer = await fs.readFile(filePath);
  const workbook = XLSX.read(buffer, {
    type: 'buffer',
    sheetRows: options.limit,
    ...options
  });

  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];

  return XLSX.utils.sheet_to_json(firstSheet, {
    raw: false,
    dateNF: 'yyyy-mm-dd',
    defval: null,
    blankrows: false
  });
}