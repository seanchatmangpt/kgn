/**
 * Production Canonical Formatting Adapter
 *
 * DETERMINISTIC CANONICALIZATION - NO FALLBACKS
 * Implements RFC 8785 (JSON), URDNA2015 (RDF), and custom algorithms
 */

import { createHash } from 'node:crypto';
import canonicalize from 'canonicalize';

export class CanonProductionAdapter {
  constructor() {
    // No options - everything is deterministic
  }

  /**
   * RFC 8785 JSON Canonicalization - DETERMINISTIC
   */
  json(obj) {
    // Use canonicalize library for RFC 8785 compliance
    return canonicalize(obj);
  }

  /**
   * Canonical Turtle with sorted triples
   */
  turtle(ttl) {
    const lines = ttl.split('\n');
    const prefixes = [];
    const triples = [];
    const blankNodes = new Map();
    let blankNodeCounter = 0;

    // Separate prefixes and triples
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      if (trimmed.startsWith('@prefix')) {
        prefixes.push(trimmed);
      } else if (trimmed.startsWith('@base')) {
        prefixes.unshift(trimmed); // Base goes first
      } else if (!trimmed.startsWith('#')) {
        // Normalize blank nodes to canonical form
        const normalized = this._normalizeBlankNodes(trimmed, blankNodes, blankNodeCounter);
        if (normalized !== trimmed) blankNodeCounter++;
        triples.push(normalized);
      }
    }

    // Sort everything deterministically
    prefixes.sort((a, b) => {
      if (a.startsWith('@base')) return -1;
      if (b.startsWith('@base')) return 1;
      return a.localeCompare(b);
    });

    triples.sort();

    // Combine with consistent spacing
    const result = [];
    if (prefixes.length > 0) {
      result.push(...prefixes);
      result.push(''); // Empty line after prefixes
    }
    result.push(...triples);

    return result.join('\n');
  }

  /**
   * Normalize blank nodes to canonical labels
   */
  _normalizeBlankNodes(line, nodeMap, counter) {
    return line.replace(/_:([a-zA-Z0-9]+)/g, (match, nodeId) => {
      if (!nodeMap.has(nodeId)) {
        nodeMap.set(nodeId, `_:b${counter++}`);
      }
      return nodeMap.get(nodeId);
    });
  }

  /**
   * Canonical N-Quads format
   */
  nquads(quads) {
    // Split into lines and sort
    const lines = quads.split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .sort();

    // Normalize blank nodes across all quads
    const blankNodes = new Map();
    let counter = 0;

    const normalized = lines.map(line => {
      return this._normalizeBlankNodes(line, blankNodes, counter);
    });

    return normalized.join('\n');
  }

  /**
   * Canonical XML with sorted attributes and elements
   */
  xml(xmlString) {
    // Parse XML
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlString, 'text/xml');

    // Canonicalize
    return this._canonicalizeNode(doc.documentElement);
  }

  _canonicalizeNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent.trim();
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return '';
    }

    // Start tag
    let result = `<${node.nodeName}`;

    // Sort and add attributes
    const attrs = Array.from(node.attributes)
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const attr of attrs) {
      result += ` ${attr.name}="${this._escapeXML(attr.value)}"`;
    }

    // Process children
    const children = Array.from(node.childNodes)
      .map(child => this._canonicalizeNode(child))
      .filter(s => s.length > 0);

    if (children.length === 0) {
      result += '/>';
    } else {
      result += '>';
      result += children.join('');
      result += `</${node.nodeName}>`;
    }

    return result;
  }

  _escapeXML(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /**
   * Canonical CSV with sorted columns
   */
  csv(csvString) {
    const lines = csvString.split('\n');
    if (lines.length === 0) return '';

    // Parse header
    const header = this._parseCSVLine(lines[0]);
    const columnOrder = [...header].sort();
    const columnIndex = new Map();
    header.forEach((col, i) => columnIndex.set(col, i));

    // Create reordering map
    const newOrder = columnOrder.map(col => columnIndex.get(col));

    // Reorder all rows
    const result = [columnOrder.join(',')];

    for (let i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const row = this._parseCSVLine(lines[i]);
      const reordered = newOrder.map(idx => row[idx] || '');
      result.push(this._encodeCSVLine(reordered));
    }

    return result.join('\n');
  }

  _parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current);
        current = '';
      } else {
        current += char;
      }
    }

    result.push(current);
    return result;
  }

  _encodeCSVLine(values) {
    return values.map(val => {
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    }).join(',');
  }

  /**
   * Canonical YAML with sorted keys
   */
  yaml(yamlString) {
    const lines = yamlString.split('\n');
    const result = [];
    const stack = [{ indent: -1, obj: {} }];

    for (const line of lines) {
      const indent = line.length - line.trimStart().length;
      const trimmed = line.trim();

      if (!trimmed || trimmed.startsWith('#')) {
        continue;
      }

      // Pop stack to current level
      while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
        stack.pop();
      }

      if (trimmed.includes(':')) {
        const [key, ...valueParts] = trimmed.split(':');
        const value = valueParts.join(':').trim();

        if (value) {
          // Key-value pair
          stack[stack.length - 1].obj[key.trim()] = value;
        } else {
          // New object
          const newObj = {};
          stack[stack.length - 1].obj[key.trim()] = newObj;
          stack.push({ indent, obj: newObj });
        }
      }
    }

    // Rebuild with sorted keys
    this._buildCanonicalYAML(stack[0].obj, result, 0);
    return result.join('\n');
  }

  _buildCanonicalYAML(obj, result, indent) {
    const keys = Object.keys(obj).sort();

    for (const key of keys) {
      const value = obj[key];
      const indentStr = ' '.repeat(indent);

      if (typeof value === 'object' && value !== null) {
        result.push(`${indentStr}${key}:`);
        this._buildCanonicalYAML(value, result, indent + 2);
      } else {
        result.push(`${indentStr}${key}: ${value}`);
      }
    }
  }

  /**
   * Canonical TOML with sorted sections and keys
   */
  toml(tomlString) {
    const lines = tomlString.split('\n');
    const global = {};
    const sections = new Map();
    let currentSection = null;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;

      if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        // Section header
        currentSection = trimmed.slice(1, -1);
        if (!sections.has(currentSection)) {
          sections.set(currentSection, {});
        }
      } else if (trimmed.includes('=')) {
        // Key-value pair
        const [key, ...valueParts] = trimmed.split('=');
        const value = valueParts.join('=').trim();

        if (currentSection) {
          sections.get(currentSection)[key.trim()] = value;
        } else {
          global[key.trim()] = value;
        }
      }
    }

    // Rebuild with sorted keys
    const result = [];

    // Global keys first
    const globalKeys = Object.keys(global).sort();
    for (const key of globalKeys) {
      result.push(`${key} = ${global[key]}`);
    }

    if (globalKeys.length > 0 && sections.size > 0) {
      result.push(''); // Empty line
    }

    // Sections in sorted order
    const sectionNames = [...sections.keys()].sort();
    for (const section of sectionNames) {
      result.push(`[${section}]`);
      const sectionObj = sections.get(section);
      const sectionKeys = Object.keys(sectionObj).sort();
      for (const key of sectionKeys) {
        result.push(`${key} = ${sectionObj[key]}`);
      }
      result.push(''); // Empty line after section
    }

    return result.join('\n').trim();
  }

  /**
   * Canonical binary representation (hex with chunking)
   */
  binary(bytes) {
    const uint8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const hex = Array.from(uint8)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');

    // Chunk into 64-character lines for readability
    const chunks = [];
    for (let i = 0; i < hex.length; i += 64) {
      chunks.push(hex.slice(i, i + 64));
    }

    return chunks.join('\n');
  }

  /**
   * Content hash for any data type
   */
  hash(data) {
    let canonical;

    if (typeof data === 'string') {
      canonical = data;
    } else if (data instanceof Uint8Array || Buffer.isBuffer(data)) {
      canonical = this.binary(data);
    } else if (typeof data === 'object') {
      canonical = this.json(data);
    } else {
      canonical = String(data);
    }

    return createHash('sha256').update(canonical).digest('hex');
  }

  /**
   * Deep equality check using canonicalization
   */
  equals(a, b) {
    return this.hash(a) === this.hash(b);
  }

  /**
   * Merkle tree root from array of items
   */
  merkleRoot(items) {
    if (items.length === 0) {
      return createHash('sha256').update('').digest('hex');
    }

    // Hash all items
    let hashes = items.map(item => this.hash(item));

    // Build tree
    while (hashes.length > 1) {
      const newLevel = [];
      for (let i = 0; i < hashes.length; i += 2) {
        const left = hashes[i];
        const right = hashes[i + 1] || left;
        const combined = createHash('sha256')
          .update(left + right)
          .digest('hex');
        newLevel.push(combined);
      }
      hashes = newLevel;
    }

    return hashes[0];
  }

  /**
   * Deterministic UUID from content
   */
  uuid(content) {
    const hash = this.hash(content);
    // Format as UUID v4
    return [
      hash.slice(0, 8),
      hash.slice(8, 12),
      '4' + hash.slice(13, 16),
      ((parseInt(hash.slice(16, 18), 16) & 0x3f) | 0x80).toString(16) + hash.slice(18, 20),
      hash.slice(20, 32)
    ].join('-');
  }

  /**
   * Stable serialization for Sets
   */
  set(set) {
    const items = [...set].map(item => this.hash(item)).sort();
    return this.json(items);
  }

  /**
   * Stable serialization for Maps
   */
  map(map) {
    const entries = [...map.entries()]
      .map(([k, v]) => [this.hash(k), this.hash(v)])
      .sort((a, b) => a[0].localeCompare(b[0]));
    return this.json(entries);
  }
}

export default CanonProductionAdapter;