# KGEN Filter System Reference

Complete reference for KGEN's deterministic template filter library. All filters provide consistent, reproducible output and comprehensive error handling.

## Table of Contents

- [Overview](#overview)
- [Text Filters](#text-filters)
- [Array Filters](#array-filters)
- [Data Filters](#data-filters)
- [RDF Filters](#rdf-filters)
- [Custom Filters](#custom-filters)
- [Deterministic Filters](#deterministic-filters)
- [Examples](#examples)

## Overview

KGEN filters follow the 80/20 principle - providing the 20% of filters that handle 80% of use cases. All filters are:

- **Deterministic**: Same input always produces identical output
- **Error-safe**: Handle null, undefined, and edge cases gracefully
- **Type-flexible**: Work with various input types when reasonable
- **Performance-optimized**: Efficient implementations for production use

### Using Filters

```javascript
import { createCustomFilters } from '@kgen/templates';

// Create filter collection
const filters = createCustomFilters({
  deterministicMode: true,
  staticBuildTime: '2024-01-01T00:00:00.000Z'
});

// Use in templates
const template = `{{ name | upper | trim }}`;
const result = engine.renderString(template, { name: '  hello world  ' });
// Result: "HELLO WORLD"
```

### Filter Chaining

Filters can be chained for powerful transformations:

```javascript
// Template: {{ filename | basename | upper | replace('.', '_') }}
// Input: "/path/to/my-file.txt"
// Result: "MY-FILE_TXT"
```

## Text Filters

Essential text processing operations with deterministic behavior.

### Case Conversion

#### `upper`
Convert to uppercase.
```javascript
{{ "hello" | upper }}          // "HELLO"
{{ null | upper }}             // ""
```

#### `lower`
Convert to lowercase.
```javascript
{{ "HELLO" | lower }}          // "hello"
{{ 123 | lower }}              // "123"
```

#### `title`
Convert to title case.
```javascript
{{ "hello world" | title }}    // "Hello World"
{{ "API_KEY" | title }}        // "Api_key"
```

#### `capitalize`
Capitalize first letter only.
```javascript
{{ "hello world" | capitalize }} // "Hello world"
```

### Naming Conventions

#### `camelCase`
Convert to camelCase.
```javascript
{{ "hello world" | camelCase }}     // "helloWorld"
{{ "API_KEY" | camelCase }}         // "APIKEY"
{{ "my-var-name" | camelCase }}     // "myVarName"
```

#### `pascalCase`
Convert to PascalCase.
```javascript
{{ "hello world" | pascalCase }}    // "HelloWorld"
{{ "my-component" | pascalCase }}   // "MyComponent"
```

#### `kebabCase`
Convert to kebab-case.
```javascript
{{ "HelloWorld" | kebabCase }}      // "hello-world"
{{ "myVarName" | kebabCase }}       // "my-var-name"
```

#### `snakeCase`
Convert to snake_case.
```javascript
{{ "HelloWorld" | snakeCase }}      // "hello_world"
{{ "myVarName" | snakeCase }}       // "my_var_name"
```

#### `constantCase`
Convert to CONSTANT_CASE.
```javascript
{{ "hello world" | constantCase }}  // "HELLO_WORLD"
{{ "apiKey" | constantCase }}       // "API_KEY"
```

### String Manipulation

#### `trim`
Remove whitespace from both ends.
```javascript
{{ "  hello  " | trim }}           // "hello"
{{ null | trim }}                  // ""
```

#### `replace(find, replace)`
Replace all occurrences.
```javascript
{{ "hello world" | replace("world", "KGEN") }}  // "hello KGEN"
{{ "a,b,c" | replace(",", " | ") }}             // "a | b | c"
```

#### `replaceFirst(find, replace)`
Replace first occurrence only.
```javascript
{{ "test test" | replaceFirst("test", "demo") }} // "demo test"
```

#### `truncate(length, suffix)`
Truncate to specified length.
```javascript
{{ "Long text here" | truncate(8) }}           // "Long tex..."
{{ "Short" | truncate(10) }}                   // "Short"
{{ "Text" | truncate(4, "~") }}                // "Text~"
```

#### `slug`
Create URL-friendly slug.
```javascript
{{ "Hello World!" | slug }}        // "hello-world"
{{ "My API v2.0" | slug }}         // "my-api-v20"
```

#### `escape`
Escape HTML characters.
```javascript
{{ "<script>" | escape }}          // "&lt;script&gt;"
{{ "A & B" | escape }}             // "A &amp; B"
```

#### `reverse`
Reverse string.
```javascript
{{ "hello" | reverse }}            // "olleh"
```

### String Analysis

#### `length`
Get string length.
```javascript
{{ "hello" | length }}             // 5
{{ null | length }}                // 0
```

#### `wordCount`
Count words in string.
```javascript
{{ "hello world test" | wordCount }} // 3
{{ "  multiple   spaces  " | wordCount }} // 2
```

### Padding and Formatting

#### `padStart(length, padString)`
Pad left to target length.
```javascript
{{ "5" | padStart(3, "0") }}       // "005"
{{ "hello" | padStart(8, "-") }}   // "---hello"
```

#### `padEnd(length, padString)`
Pad right to target length.
```javascript
{{ "hello" | padEnd(8, ".") }}     // "hello..."
```

#### `indent(spaces)`
Indent all lines.
```javascript
{{ "line 1\nline 2" | indent(4) }}
// "    line 1
//     line 2"
```

#### `quote(style)`
Add quotes around string.
```javascript
{{ "hello" | quote("single") }}    // "'hello'"
{{ "hello" | quote("double") }}    // '"hello"'
{{ "hello" | quote("backtick") }}  // "`hello`"
```

#### `unquote`
Remove surrounding quotes.
```javascript
{{ '"hello"' | unquote }}          // "hello"
{{ "'test'" | unquote }}           // "test"
```

#### `wrap(width, breakChar)`
Wrap text to specified width.
```javascript
{{ "This is a long line of text" | wrap(10) }}
// "This is a
// long line
// of text"
```

### File Path Utilities

#### `extname`
Extract file extension.
```javascript
{{ "/path/file.txt" | extname }}   // ".txt"
{{ "image.jpg" | extname }}        // ".jpg"
{{ "README" | extname }}           // ""
```

#### `filename`
Extract filename from path (from global filters).
```javascript
{{ "/path/to/file.txt" | filename }}  // "file.txt"
{{ "C:\\folder\\doc.pdf" | filename }} // "doc.pdf"
```

#### `basename(ext)`
Get basename without extension (from global filters).
```javascript
{{ "/path/file.txt" | basename }}     // "file"
{{ "image.jpg" | basename(".jpg") }}  // "image"
```

#### `dirname`
Get directory name (from global filters).
```javascript
{{ "/path/to/file.txt" | dirname }}   // "/path/to"
{{ "folder\\file.txt" | dirname }}    // "folder"
```

## Array Filters

Comprehensive array manipulation with deterministic operations.

### Basic Operations

#### `join(separator)`
Join array elements.
```javascript
{{ ["a", "b", "c"] | join(", ") }}     // "a, b, c"
{{ [1, 2, 3] | join("-") }}            // "1-2-3"
{{ null | join(",") }}                 // ""
```

#### `split(separator)`
Split string into array.
```javascript
{{ "a,b,c" | split(",") }}             // ["a", "b", "c"]
{{ "hello world" | split(" ") }}       // ["hello", "world"]
```

#### `length`
Get array length.
```javascript
{{ [1, 2, 3] | length }}               // 3
{{ [] | length }}                      // 0
{{ "not-array" | length }}             // 0
```

#### `isEmpty`
Check if array is empty.
```javascript
{{ [] | isEmpty }}                     // true
{{ [1] | isEmpty }}                    // false
{{ null | isEmpty }}                   // true
```

### Sorting and Ordering

#### `sort(key)`
Sort array deterministically.
```javascript
{{ [3, 1, 2] | sort }}                 // [1, 2, 3]
{{ ["c", "a", "b"] | sort }}           // ["a", "b", "c"]
{{ users | sort("name") }}             // Sort objects by name
```

#### `sortBy(key)`
Sort by property (alias for sort).
```javascript
{{ products | sortBy("price") }}       // Sort by price
```

#### `reverse`
Reverse array order.
```javascript
{{ [1, 2, 3] | reverse }}              // [3, 2, 1]
```

#### `unique`
Remove duplicates (preserves order).
```javascript
{{ [1, 2, 2, 3] | unique }}            // [1, 2, 3]
{{ ["a", "b", "a"] | unique }}         // ["a", "b"]
```

### Access and Slicing

#### `first(n)`
Get first element(s).
```javascript
{{ [1, 2, 3] | first }}                // 1
{{ [1, 2, 3] | first(2) }}             // [1, 2]
{{ [] | first }}                       // undefined
```

#### `last(n)`
Get last element(s).
```javascript
{{ [1, 2, 3] | last }}                 // 3
{{ [1, 2, 3] | last(2) }}              // [2, 3]
```

### Filtering and Mapping

#### `filterBy(key, value)`
Filter array by property value.
```javascript
{{ users | filterBy("active", true) }} // Active users only
{{ items | filterBy("type", "book") }}  // Books only
```

#### `mapBy(key)` / `map(key)`
Extract property values.
```javascript
{{ users | mapBy("name") }}            // ["John", "Jane", "Bob"]
{{ products | map("id") }}             // [1, 2, 3]
```

#### `groupBy(key)`
Group array by property.
```javascript
{{ users | groupBy("department") }}
// {
//   "sales": [user1, user2],
//   "engineering": [user3, user4]
// }
```

### Array Utilities

#### `chunk(size)`
Split into chunks.
```javascript
{{ [1, 2, 3, 4, 5] | chunk(2) }}      // [[1, 2], [3, 4], [5]]
{{ items | chunk(3) }}                 // Process in groups of 3
```

#### `flatten(depth)`
Flatten nested arrays.
```javascript
{{ [[1, 2], [3, 4]] | flatten }}      // [1, 2, 3, 4]
{{ [[[1]], [[2]]] | flatten(2) }}     // [1, 2]
```

#### `contains(value)`
Check if array contains value.
```javascript
{{ [1, 2, 3] | contains(2) }}         // true
{{ ["a", "b"] | contains("c") }}      // false
```

### Set Operations

#### `intersect(array2)`
Get intersection of arrays.
```javascript
{{ [1, 2, 3] | intersect([2, 3, 4]) }} // [2, 3]
```

#### `difference(array2)`
Get difference (items in first but not second).
```javascript
{{ [1, 2, 3] | difference([2, 4]) }}   // [1, 3]
```

#### `concat(array2)`
Concatenate arrays.
```javascript
{{ [1, 2] | concat([3, 4]) }}          // [1, 2, 3, 4]
```

### Array Math

#### `sum(key)`
Sum numeric values.
```javascript
{{ [1, 2, 3] | sum }}                  // 6
{{ products | sum("price") }}          // Sum of prices
```

#### `avg`
Calculate average.
```javascript
{{ [1, 2, 3, 4] | avg }}               // 2.5
```

#### `min` / `max`
Find minimum/maximum values.
```javascript
{{ [3, 1, 4, 1, 5] | min }}            // 1
{{ [3, 1, 4, 1, 5] | max }}            // 5
```

### Advanced Operations

#### `zip(array2)`
Zip arrays into pairs.
```javascript
{{ ["a", "b"] | zip([1, 2]) }}         // [["a", 1], ["b", 2]]
```

#### `unzip`
Unzip array of pairs.
```javascript
{{ [["a", 1], ["b", 2]] | unzip }}     // [["a", "b"], [1, 2]]
```

#### `transpose`
Transpose 2D array (matrix).
```javascript
{{ [[1, 2], [3, 4]] | transpose }}     // [[1, 3], [2, 4]]
```

#### `sample`
Get deterministic "random" element.
```javascript
{{ ["a", "b", "c"] | sample }}         // Deterministic based on content
```

## Data Filters

Essential data processing and type operations.

### Type Checking

#### `typeOf`
Get type of value.
```javascript
{{ "hello" | typeOf }}                 // "string"
{{ 123 | typeOf }}                     // "number"
{{ [] | typeOf }}                      // "array"
{{ null | typeOf }}                    // "null"
```

#### `isEmpty`
Check if value is empty.
```javascript
{{ "" | isEmpty }}                     // true
{{ [] | isEmpty }}                     // true
{{ {} | isEmpty }}                     // true
{{ 0 | isEmpty }}                      // false
```

#### `isDefined`
Check if value is defined (not null/undefined).
```javascript
{{ "hello" | isDefined }}              // true
{{ null | isDefined }}                 // false
```

#### Type Predicates
```javascript
{{ 123 | isNumber }}                   // true
{{ "test" | isString }}                // true
{{ [] | isArray }}                     // true
{{ {} | isObject }}                    // true
{{ true | isBoolean }}                 // true
{{ null | isNull }}                    // true
```

### Type Conversion

#### `toString`
Convert to string.
```javascript
{{ 123 | toString }}                   // "123"
{{ null | toString }}                  // ""
```

#### `toNumber(default)`
Convert to number.
```javascript
{{ "123" | toNumber }}                 // 123
{{ "abc" | toNumber(0) }}              // 0
```

#### `toInt(default)`
Convert to integer.
```javascript
{{ "123.45" | toInt }}                 // 123
{{ "abc" | toInt(0) }}                 // 0
```

#### `toFloat(default)`
Convert to float.
```javascript
{{ "123.45" | toFloat }}               // 123.45
{{ "abc" | toFloat(0.0) }}             // 0.0
```

#### `toBoolean`
Convert to boolean.
```javascript
{{ "true" | toBoolean }}               // true
{{ "yes" | toBoolean }}                // true
{{ "1" | toBoolean }}                  // true
{{ 0 | toBoolean }}                    // false
{{ [] | toBoolean }}                   // false
```

### JSON Operations

#### `json(indent)`
Convert to JSON string.
```javascript
{{ {name: "John"} | json }}            // '{\n  "name": "John"\n}'
{{ data | json(0) }}                   // Compact JSON
```

#### `parseJson`
Parse JSON string.
```javascript
{{ '{"name":"John"}' | parseJson }}    // {name: "John"}
{{ "invalid" | parseJson }}            // null
```

### Object Operations

#### `keys`
Get object keys.
```javascript
{{ {a: 1, b: 2} | keys }}              // ["a", "b"]
```

#### `values`
Get object values.
```javascript
{{ {a: 1, b: 2} | values }}            // [1, 2]
```

#### `entries`
Get object entries as [key, value] pairs.
```javascript
{{ {a: 1, b: 2} | entries }}           // [["a", 1], ["b", 2]]
```

#### `get(path, default)`
Get value at object path.
```javascript
{{ user | get("profile.name") }}       // user.profile.name
{{ user | get("missing", "N/A") }}     // "N/A" if missing
```

#### `has(path)`
Check if object has path.
```javascript
{{ user | has("profile.name") }}       // true/false
```

#### `set(path, value)`
Set value at path (immutable).
```javascript
{{ {} | set("user.name", "John") }}    // {user: {name: "John"}}
```

#### `merge(other)`
Shallow merge objects.
```javascript
{{ {a: 1} | merge({b: 2}) }}           // {a: 1, b: 2}
```

#### `pick(keys...)`
Pick specific properties.
```javascript
{{ user | pick("name", "email") }}     // Only name and email
```

#### `omit(keys...)`
Omit specific properties.
```javascript
{{ user | omit("password", "secret") }} // All except password/secret
```

### Math Operations

#### `round(precision)`
Round to decimal places.
```javascript
{{ 3.14159 | round(2) }}               // 3.14
{{ 123.456 | round(0) }}               // 123
```

#### `ceil` / `floor` / `abs`
Mathematical operations.
```javascript
{{ 3.2 | ceil }}                       // 4
{{ 3.8 | floor }}                      // 3
{{ -5 | abs }}                         // 5
```

### Default Values

#### `defaultValue(default)` / `default(default)`
Provide fallback value.
```javascript
{{ null | default("N/A") }}            // "N/A"
{{ "" | default("Empty") }}            // "Empty"
{{ [] | default([1, 2, 3]) }}          // [1, 2, 3]
```

## RDF Filters

Specialized filters for RDF and semantic web operations.

### SPARQL Operations

#### `sparql(query)`
Execute SPARQL query (mocked for deterministic testing).
```javascript
{{ graph | sparql("SELECT ?name WHERE { ?s foaf:name ?name }") }}
```

#### `sparqlSelect(query)`
Execute SELECT query.
```javascript
{{ graph | sparqlSelect("SELECT * WHERE { ?s ?p ?o } LIMIT 10") }}
```

#### `sparqlConstruct(query)`
Execute CONSTRUCT query.
```javascript
{{ graph | sparqlConstruct("CONSTRUCT { ?s rdfs:label ?name }") }}
```

### RDF Utilities

#### `rdfSubjects`
Get all subjects from RDF graph.
```javascript
{{ graph | rdfSubjects }}              // Array of subject URIs
```

#### `rdfPredicates`
Get all predicates.
```javascript
{{ graph | rdfPredicates }}            // Array of predicate URIs
```

#### `rdfObjects`
Get all objects.
```javascript
{{ graph | rdfObjects }}               // Array of object values
```

#### `rdfTriples`
Get all triples.
```javascript
{{ graph | rdfTriples }}               // Array of {subject, predicate, object}
```

## Deterministic Filters

Special filters that ensure deterministic behavior in all contexts.

### Deterministic Date/Time

#### `timestamp`
Get current timestamp (deterministic in deterministic mode).
```javascript
{{ "" | timestamp }}                   // "2024-01-01T00:00:00.000Z" (deterministic)
```

#### `formatDate(format)`
Format date (deterministic).
```javascript
{{ date | formatDate("YYYY-MM-DD") }}  // "2024-01-01" (deterministic)
```

#### `formatTime(format)`
Format time (deterministic).
```javascript
{{ date | formatTime("HH:mm:ss") }}    // "00:00:00" (deterministic)
```

### Content-Based Operations

#### `hash(algorithm)`
Generate content hash.
```javascript
{{ "hello" | hash }}                   // "2cf24dfa0e5..." (SHA-256)
{{ content | hash("sha1") }}           // SHA-1 hash
```

#### `shortHash(length)`
Generate short content hash.
```javascript
{{ "hello world" | shortHash(8) }}     // "a591a6d4"
```

### Code Generation Helpers

#### `comment(style)`
Add code comments.
```javascript
{{ "TODO: Fix this" | comment("//") }}     // "// TODO: Fix this"
{{ "Header" | comment("/*") }}             // "/* Header */"
{{ "Note" | comment("#") }}                // "# Note"
{{ "HTML" | comment("<!--") }}             // "<!-- HTML -->"
```

#### `required(message)`
Assert value is required (throws if missing).
```javascript
{{ apiKey | required("API key is required") }}
```

### Format Conversion

#### `csv(options)`
Convert array to CSV.
```javascript
{{ users | csv }}                      // CSV with headers
{{ data | csv({delimiter: ";", headers: false}) }}
```

#### `markdown(options)`
Convert array to Markdown table.
```javascript
{{ items | markdown }}                 // Markdown table
{{ data | markdown({align: "center"}) }}
```

### Blocked Filters (Deterministic Mode)

These filters throw errors in deterministic mode:

#### `now`
```javascript
{{ "" | now }}  // Error: not allowed in deterministic mode
```

#### `random`
```javascript
{{ "" | random }}  // Error: not allowed in deterministic mode
```

#### `uuid`
```javascript
{{ "" | uuid }}  // Error: not allowed in deterministic mode
```

## Custom Filters

Create your own filters for domain-specific operations.

### Creating Custom Filters

```javascript
import { registerFilters } from '@kgen/templates';

// Create custom filter function
const customFilters = {
  // Simple filter
  greet: (name) => `Hello, ${name}!`,

  // Filter with parameters
  multiply: (num, factor = 2) => Number(num) * factor,

  // Complex filter with error handling
  safeGet: (obj, path, defaultVal = null) => {
    try {
      return path.split('.').reduce((o, k) => o?.[k], obj) ?? defaultVal;
    } catch {
      return defaultVal;
    }
  }
};

// Register with Nunjucks environment
const env = new nunjucks.Environment();
registerFilters(env, { customFilters });

// Use in templates
const template = `{{ name | greet }} - {{ price | multiply(1.1) }}`;
```

### Filter Best Practices

1. **Handle edge cases**: Always handle null/undefined inputs
2. **Return consistent types**: Don't return mixed types
3. **Use default parameters**: Provide sensible defaults
4. **Document parameters**: Clear parameter documentation
5. **Test deterministic behavior**: Same input = same output

### Advanced Custom Filter

```javascript
const advancedFilter = {
  formatCurrency: (amount, currency = 'USD', locale = 'en-US') => {
    if (amount === null || amount === undefined) return '';

    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: currency
      }).format(Number(amount));
    } catch (error) {
      return `${currency} ${Number(amount).toFixed(2)}`;
    }
  }
};
```

## Examples

### Complete Template Examples

#### API Documentation Template
```nunjucks
# {{ apiName | title }} API

## Endpoints

{% for endpoint in endpoints | sortBy('path') %}
### {{ endpoint.method | upper }} {{ endpoint.path }}

{{ endpoint.description | default('No description available.') }}

**Parameters:**
{% for param in endpoint.parameters | sortBy('name') %}
- `{{ param.name }}` ({{ param.type }}) - {{ param.description | default('No description') }}
{% endfor %}

**Example:**
```json
{{ endpoint.example | json(2) }}
```
{% endfor %}

---
Generated on {{ timestamp | formatDate('YYYY-MM-DD') }}
```

#### Code Generation Template
```nunjucks
// {{ className | comment('//') }}
// Generated from {{ templateName }}

class {{ className | pascalCase }} {
  {% for property in properties | sortBy('name') %}
  constructor({{ property.name | camelCase }}) {
    this.{{ property.name | camelCase }} = {{ property.name | camelCase }};
  }
  {% endfor %}

  {% for method in methods | sortBy('name') %}
  {{ method.name | camelCase }}({{ method.parameters | mapBy('name') | join(', ') }}) {
    {{ method.body | indent(4) }}
  }
  {% endfor %}

  toJSON() {
    return {
      {% for property in properties %}
      {{ property.name | camelCase }}: this.{{ property.name | camelCase }}{{ "," if not loop.last }}
      {% endfor %}
    };
  }
}

module.exports = {{ className | pascalCase }};
```

#### Configuration Template
```nunjucks
# {{ projectName | upper }} Configuration
# Generated: {{ timestamp }}

[database]
host = {{ database.host | default('localhost') }}
port = {{ database.port | default(5432) }}
name = {{ database.name | required('Database name is required') }}
user = {{ database.user | default('postgres') }}

[api]
{% for endpoint in api.endpoints | sortBy('name') %}
{{ endpoint.name | snakeCase }}_url = {{ endpoint.url }}
{{ endpoint.name | snakeCase }}_timeout = {{ endpoint.timeout | default(30) }}
{% endfor %}

[features]
{% for feature, enabled in features | entries | sortBy('0') %}
{{ feature | snakeCase }} = {{ enabled | toBoolean | toString | lower }}
{% endfor %}

# Security
api_key = {{ apiKey | required('API key must be provided') }}
secret_hash = {{ secret | hash | shortHash(16) }}
```

### Advanced Filtering Patterns

#### Multi-step Data Processing
```nunjucks
{% set processedUsers = users
  | filterBy('active', true)
  | sortBy('lastLogin')
  | reverse
  | chunk(10)
  | first %}

Top Active Users:
{% for user in processedUsers %}
- {{ user.name }} ({{ user.email }})
  Last login: {{ user.lastLogin | formatDate('MMM DD, YYYY') }}
{% endfor %}
```

#### Complex Object Transformation
```nunjucks
{% set summary = {
  totalUsers: users | length,
  activeUsers: users | filterBy('active', true) | length,
  departments: users | mapBy('department') | unique | sort,
  averageAge: users | mapBy('age') | avg | round(1)
} %}

{{ summary | json(2) }}
```

### Performance Tips

1. **Cache expensive operations**: Store results in variables
2. **Use specific filters**: `sortBy('name')` vs `sort` with objects
3. **Filter early**: Apply filters before expensive operations
4. **Batch operations**: Group related filter operations

### Debugging Filters

```nunjucks
<!-- Debug: Show variable type and content -->
{{ myVar | typeOf }}: {{ myVar | json(2) }}

<!-- Debug: Show array processing steps -->
Original: {{ items | length }} items
Filtered: {{ items | filterBy('active', true) | length }} items
Sorted: {{ items | filterBy('active', true) | sortBy('name') | mapBy('name') | join(', ') }}
```

---

For more information:
- [Template Engine Documentation](./templates-api.md)
- [Core API Documentation](./core-api.md)
- [CLI Reference](./cli-api.md)
- [Migration Guide](./migration-guide.md)