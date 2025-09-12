/**
 * Custom Nunjucks Filters for Deterministic Template Rendering
 * Migrated from ~/unjucks with enhanced deterministic operations
 */

import crypto from 'crypto';

/**
 * Create custom filters with deterministic operations
 */
export function createCustomFilters(options = {}) {
  const { deterministicMode = false } = options;
  
  return {
    // String transformation filters
    camelCase: (str) => {
      if (!str) return '';
      return str.replace(/[-_\s]+(.)?/g, (_, char) => char ? char.toUpperCase() : '');
    },

    kebabCase: (str) => {
      if (!str) return '';
      return str
        .replace(/([a-z])([A-Z])/g, '$1-$2')
        .replace(/[\s_]+/g, '-')
        .toLowerCase();
    },

    snakeCase: (str) => {
      if (!str) return '';
      return str
        .replace(/([a-z])([A-Z])/g, '$1_$2')
        .replace(/[-\s]+/g, '_')
        .toLowerCase();
    },

    pascalCase: (str) => {
      if (!str) return '';
      return str
        .replace(/[-_\s]+(.)?/g, (_, char) => char ? char.toUpperCase() : '')
        .replace(/^(.)/, (_, char) => char.toUpperCase());
    },

    // Deterministic date/time formatting
    formatDate: (date, format = 'YYYY-MM-DD') => {
      if (deterministicMode) {
        // Use static build time for deterministic rendering
        return '2024-01-01';
      }
      
      const d = new Date(date);
      if (isNaN(d.getTime())) return '';

      switch (format) {
        case 'YYYY-MM-DD':
          return d.toISOString().split('T')[0];
        case 'MM/DD/YYYY':
          return `${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getDate().toString().padStart(2, '0')}/${d.getFullYear()}`;
        case 'DD/MM/YYYY':
          return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
        default:
          return d.toISOString().split('T')[0];
      }
    },

    formatTime: (date, format = 'HH:mm:ss') => {
      if (deterministicMode) {
        return '00:00:00';
      }

      const d = new Date(date);
      if (isNaN(d.getTime())) return '';

      const hours = d.getHours().toString().padStart(2, '0');
      const minutes = d.getMinutes().toString().padStart(2, '0');
      const seconds = d.getSeconds().toString().padStart(2, '0');

      switch (format) {
        case 'HH:mm:ss':
          return `${hours}:${minutes}:${seconds}`;
        case 'HH:mm':
          return `${hours}:${minutes}`;
        default:
          return `${hours}:${minutes}:${seconds}`;
      }
    },

    // Deterministic timestamp
    timestamp: () => {
      if (deterministicMode) {
        return '2024-01-01T00:00:00.000Z';
      }
      return new Date().toISOString();
    },

    // Content hashing for deterministic IDs
    hash: (content, algorithm = 'sha256') => {
      return crypto.createHash(algorithm).update(String(content)).digest('hex');
    },

    shortHash: (content, length = 8) => {
      return crypto.createHash('sha256').update(String(content)).digest('hex').substring(0, length);
    },

    // Safe JSON operations
    toJson: (obj, indent = null) => {
      try {
        return JSON.stringify(obj, null, indent);
      } catch (error) {
        return '{}';
      }
    },

    fromJson: (str) => {
      try {
        return JSON.parse(str);
      } catch (error) {
        return {};
      }
    },

    // Array and object utilities
    unique: (arr) => {
      if (!Array.isArray(arr)) return arr;
      return [...new Set(arr)];
    },

    sortBy: (arr, key) => {
      if (!Array.isArray(arr)) return arr;
      return [...arr].sort((a, b) => {
        const aVal = typeof a === 'object' ? a[key] : a;
        const bVal = typeof b === 'object' ? b[key] : b;
        return aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
      });
    },

    groupBy: (arr, key) => {
      if (!Array.isArray(arr)) return {};
      return arr.reduce((groups, item) => {
        const groupKey = typeof item === 'object' ? item[key] : item;
        groups[groupKey] = groups[groupKey] || [];
        groups[groupKey].push(item);
        return groups;
      }, {});
    },

    // File and path utilities  
    filename: (filePath) => {
      if (!filePath) return '';
      return filePath.split('/').pop().split('\\').pop();
    },

    basename: (filePath, ext) => {
      const name = filePath.split('/').pop().split('\\').pop();
      if (ext && name.endsWith(ext)) {
        return name.slice(0, -ext.length);
      }
      const dotIndex = name.lastIndexOf('.');
      return dotIndex > 0 ? name.slice(0, dotIndex) : name;
    },

    dirname: (filePath) => {
      if (!filePath) return '';
      const parts = filePath.split('/');
      if (parts.length === 1) {
        // Try Windows separators
        const winParts = filePath.split('\\');
        return winParts.length > 1 ? winParts.slice(0, -1).join('\\') : '';
      }
      return parts.slice(0, -1).join('/');
    },

    // Text processing
    wordCount: (text) => {
      if (!text) return 0;
      return text.trim().split(/\s+/).length;
    },

    truncate: (text, length = 100, suffix = '...') => {
      if (!text || text.length <= length) return text;
      return text.substring(0, length) + suffix;
    },

    slug: (text) => {
      if (!text) return '';
      return text
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/[-\s]+/g, '-')
        .replace(/^-+|-+$/g, '');
    },

    // Code generation helpers
    indent: (text, spaces = 2) => {
      if (!text) return '';
      const indentation = ' '.repeat(spaces);
      return text.split('\n').map(line => indentation + line).join('\n');
    },

    comment: (text, style = '//') => {
      if (!text) return '';
      switch (style) {
        case '//':
          return text.split('\n').map(line => `// ${line}`).join('\n');
        case '#':
          return text.split('\n').map(line => `# ${line}`).join('\n');
        case '/*':
          return `/* ${text} */`;
        case '<!--':
          return `<!-- ${text} -->`;
        default:
          return text.split('\n').map(line => `${style} ${line}`).join('\n');
      }
    },

    // Validation and safety filters
    required: (value, message = 'Value is required') => {
      if (value === null || value === undefined || value === '') {
        throw new Error(message);
      }
      return value;
    },

    default: (value, defaultValue = '') => {
      return (value === null || value === undefined || value === '') ? defaultValue : value;
    },

    // Determinism blockers - these will throw in deterministic mode
    now: () => {
      if (deterministicMode) {
        throw new Error('Filter "now" is not allowed in deterministic mode. Use "timestamp" instead.');
      }
      return new Date().toISOString();
    },

    random: () => {
      if (deterministicMode) {
        throw new Error('Filter "random" is not allowed in deterministic mode. Use "hash" for consistent randomness.');
      }
      return Math.random();
    },

    uuid: () => {
      if (deterministicMode) {
        throw new Error('Filter "uuid" is not allowed in deterministic mode. Use "hash" for consistent IDs.');
      }
      return crypto.randomUUID();
    }
  };
}

export default createCustomFilters;