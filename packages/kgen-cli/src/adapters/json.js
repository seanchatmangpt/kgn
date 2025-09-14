/**
 * JSON/JSONL Adapter for KGEN Ingestion
 *
 * Reads JSON and JSON Lines files and converts to canonical structure
 */

import { promises as fs } from 'fs';
import { createReadStream } from 'fs';
import { createInterface } from 'readline';

/**
 * Read JSON file and convert to canonical structure
 * @param {string} filePath - Path to JSON/JSONL file
 * @param {object} options - Reading options
 * @returns {Promise<object>} Canonical JSON representation
 */
export async function readJSON(filePath, options = {}) {
  const ext = filePath.toLowerCase().endsWith('.jsonl') ? 'jsonl' : 'json';

  if (ext === 'jsonl') {
    return readJSONL(filePath, options);
  }

  const content = await fs.readFile(filePath, 'utf8');
  const data = JSON.parse(content);

  const isArray = Array.isArray(data);

  return {
    type: 'json',
    source: filePath,
    metadata: {
      format: isArray ? 'array' : 'object',
      size: content.length,
      isArray,
      recordCount: isArray ? data.length : 1
    },
    data: normalizeJSONData(data)
  };
}

/**
 * Read JSON Lines file
 */
async function readJSONL(filePath, options = {}) {
  const { limit } = options;
  const records = [];
  let lineCount = 0;
  let errorCount = 0;

  const fileStream = createReadStream(filePath);
  const rl = createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  for await (const line of rl) {
    if (line.trim() === '') continue;

    if (limit && records.length >= limit) break;

    lineCount++;

    try {
      const record = JSON.parse(line);
      records.push(record);
    } catch (error) {
      errorCount++;
      console.warn(`Skipping invalid JSON on line ${lineCount}: ${error.message}`);
    }
  }

  return {
    type: 'jsonl',
    source: filePath,
    metadata: {
      format: 'jsonl',
      lineCount,
      recordCount: records.length,
      errorCount
    },
    data: records
  };
}

/**
 * Normalize JSON data to consistent array format
 */
function normalizeJSONData(data) {
  if (Array.isArray(data)) {
    return data;
  }

  // If object has a clear data array property, use it
  if (data.data && Array.isArray(data.data)) {
    return data.data;
  }

  if (data.records && Array.isArray(data.records)) {
    return data.records;
  }

  if (data.items && Array.isArray(data.items)) {
    return data.items;
  }

  // Otherwise wrap single object in array
  return [data];
}

/**
 * Read JSON file as simple data (no metadata wrapper)
 */
export async function readJSONSimple(filePath) {
  const result = await readJSON(filePath);
  return result.data;
}

/**
 * Stream large JSON array file
 */
export async function* streamJSON(filePath, options = {}) {
  const { batchSize = 100 } = options;

  const content = await fs.readFile(filePath, 'utf8');
  const data = JSON.parse(content);

  if (!Array.isArray(data)) {
    throw new Error('streamJSON requires a JSON array');
  }

  let batch = [];
  for (const record of data) {
    batch.push(record);

    if (batch.length >= batchSize) {
      yield batch;
      batch = [];
    }
  }

  if (batch.length > 0) {
    yield batch;
  }
}

/**
 * Stream JSONL file
 */
export async function* streamJSONL(filePath, options = {}) {
  const { batchSize = 100 } = options;

  const fileStream = createReadStream(filePath);
  const rl = createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  let batch = [];

  for await (const line of rl) {
    if (line.trim() === '') continue;

    try {
      const record = JSON.parse(line);
      batch.push(record);

      if (batch.length >= batchSize) {
        yield batch;
        batch = [];
      }
    } catch (error) {
      console.warn(`Skipping invalid JSON: ${error.message}`);
    }
  }

  if (batch.length > 0) {
    yield batch;
  }
}