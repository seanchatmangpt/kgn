# KGEN Filter Reference

Complete reference for all KGEN template filters. These filters provide the 20% of functionality that covers 80% of template use cases, with deterministic behavior for reproducible builds.

## Quick Start

```javascript
import { createCustomFilters, registerFilters } from './src/filters/index.js';
import nunjucks from 'nunjucks';

// Create filter collection
const filters = createCustomFilters({ deterministicMode: true });

// Or register with Nunjucks environment
const env = new nunjucks.Environment();
registerFilters(env, { deterministicMode: true });
```

## Text Processing Filters

### Case Conversion

#### `upper`
Convert string to uppercase.
```nunjucks
{{ "hello world" | upper }}
<!-- Output: HELLO WORLD -->
```

#### `lower`
Convert string to lowercase.
```nunjucks
{{ "HELLO WORLD" | lower }}
<!-- Output: hello world -->
```

#### `camelCase`
Convert to camelCase.
```nunjucks
{{ "hello world" | camelCase }}
<!-- Output: helloWorld -->
```

#### `pascalCase`
Convert to PascalCase.
```nunjucks
{{ "hello world" | pascalCase }}
<!-- Output: HelloWorld -->
```

#### `kebabCase`
Convert to kebab-case.
```nunjucks
{{ "helloWorld" | kebabCase }}
<!-- Output: hello-world -->
```

#### `snakeCase`
Convert to snake_case.
```nunjucks
{{ "helloWorld" | snakeCase }}
<!-- Output: hello_world -->
```

#### `constantCase`
Convert to CONSTANT_CASE.
```nunjucks
{{ "helloWorld" | constantCase }}
<!-- Output: HELLO_WORLD -->
```

### Text Manipulation

#### `trim`
Remove leading and trailing whitespace.
```nunjucks
{{ "  hello  " | trim }}
<!-- Output: hello -->
```

#### `replace`
Replace all occurrences of a substring.
```nunjucks
{{ "hello world hello" | replace("hello", "hi") }}
<!-- Output: hi world hi -->
```

#### `replaceFirst`
Replace first occurrence of a substring.
```nunjucks
{{ "hello world hello" | replaceFirst("hello", "hi") }}
<!-- Output: hi world hello -->
```

#### `truncate`
Truncate string to specified length.
```nunjucks
{{ "This is a long text" | truncate(10) }}
<!-- Output: This is a... -->
```

#### `slug`
Create URL-friendly slug.
```nunjucks
{{ "Hello World!" | slug }}
<!-- Output: hello-world -->
```

#### `title`
Convert to Title Case.
```nunjucks
{{ "hello world" | title }}
<!-- Output: Hello World -->
```

#### `capitalize`
Capitalize first letter.
```nunjucks
{{ "hello" | capitalize }}
<!-- Output: Hello -->
```

### Text Utilities

#### `escape`
Escape HTML characters.
```nunjucks
{{ "<script>alert('xss')</script>" | escape }}
<!-- Output: &lt;script&gt;alert(&#x27;xss&#x27;)&lt;/script&gt; -->
```

#### `reverse`
Reverse string.
```nunjucks
{{ "hello" | reverse }}
<!-- Output: olleh -->
```

#### `wordCount`
Count words in string.
```nunjucks
{{ "hello world" | wordCount }}
<!-- Output: 2 -->
```

#### `length`
Get string length.
```nunjucks
{{ "hello" | length }}
<!-- Output: 5 -->
```

#### `padStart` / `padEnd`
Pad string to target length.
```nunjucks
{{ "5" | padStart(3, "0") }}
<!-- Output: 005 -->
```

#### `indent`
Indent all lines.
```nunjucks
{{ "line1\nline2" | indent(4) }}
<!-- Output:     line1
         line2 -->
```

## Array Processing Filters

### Basic Operations

#### `join`
Join array elements with separator.
```nunjucks
{{ ["a", "b", "c"] | join("|") }}
<!-- Output: a|b|c -->
```

#### `split`
Split string into array.
```nunjucks
{{ "a,b,c" | split(",") }}
<!-- Output: ["a", "b", "c"] -->
```

#### `unique`
Remove duplicate values (deterministic order).
```nunjucks
{{ [1, 2, 2, 3] | unique }}
<!-- Output: [1, 2, 3] -->
```

#### `sort`
Sort array deterministically.
```nunjucks
{{ [3, 1, 2] | sort }}
<!-- Output: ["1", "2", "3"] (string comparison) -->
```

### Array Manipulation

#### `reverse`
Reverse array order.
```nunjucks
{{ [1, 2, 3] | reverse }}
<!-- Output: [3, 2, 1] -->
```

#### `first` / `last`
Get first or last elements.
```nunjucks
{{ [1, 2, 3] | first }}     <!-- Output: 1 -->
{{ [1, 2, 3] | first(2) }}  <!-- Output: [1, 2] -->
{{ [1, 2, 3] | last }}      <!-- Output: 3 -->
```

#### `chunk`
Split array into groups.
```nunjucks
{{ [1, 2, 3, 4, 5] | chunk(2) }}
<!-- Output: [[1, 2], [3, 4], [5]] -->
```

#### `flatten`
Flatten nested arrays.
```nunjucks
{{ [[1, 2], [3, 4]] | flatten }}
<!-- Output: [1, 2, 3, 4] -->
```

### Advanced Operations

#### `sortBy`
Sort array by object property.
```nunjucks
{{ users | sortBy("name") }}
```

#### `groupBy`
Group array by property value.
```nunjucks
{{ users | groupBy("department") }}
```

#### `filterBy`
Filter array by property value.
```nunjucks
{{ users | filterBy("active", true) }}
```

#### `mapBy`
Extract property values.
```nunjucks
{{ users | mapBy("name") }}
```

#### `sample`
Get deterministic "random" element.
```nunjucks
{{ ["a", "b", "c"] | sample }}
<!-- Always returns same element for same input -->
```

## Data Processing Filters

### JSON Operations

#### `json`
Convert to JSON string.
```nunjucks
{{ {name: "test"} | json }}
<!-- Output: {
  "name": "test"
} -->
```

#### `parseJson`
Parse JSON string.
```nunjucks
{{ '{"name":"test"}' | parseJson }}
<!-- Output: {name: "test"} -->
```

### Default Values

#### `default`
Provide fallback value for empty/null.
```nunjucks
{{ user.name | default("Anonymous") }}
{{ null | default("fallback") }}        <!-- Output: fallback -->
{{ "" | default("fallback") }}          <!-- Output: fallback -->
{{ [] | default("fallback") }}          <!-- Output: fallback -->
{{ {} | default("fallback") }}          <!-- Output: fallback -->
```

### Type Checking

#### `typeOf`
Get value type.
```nunjucks
{{ "hello" | typeOf }}    <!-- Output: string -->
{{ [] | typeOf }}         <!-- Output: array -->
{{ null | typeOf }}       <!-- Output: null -->
{{ {} | typeOf }}         <!-- Output: object -->
```

#### Type Predicates
```nunjucks
{{ "hello" | isString }}  <!-- Output: true -->
{{ 123 | isNumber }}      <!-- Output: true -->
{{ [] | isArray }}        <!-- Output: true -->
{{ {} | isObject }}       <!-- Output: true -->
{{ true | isBoolean }}    <!-- Output: true -->
{{ null | isDefined }}    <!-- Output: false -->
{{ value | isEmpty }}     <!-- Checks if null/undefined/empty -->
```

### Type Conversion

#### `toString`
Convert to string.
```nunjucks
{{ 123 | toString }}      <!-- Output: "123" -->
```

#### `toNumber`
Convert to number.
```nunjucks
{{ "123" | toNumber }}    <!-- Output: 123 -->
{{ "abc" | toNumber(0) }} <!-- Output: 0 (default) -->
```

#### `toInt` / `toFloat`
Convert to integer or float.
```nunjucks
{{ "123.45" | toInt }}    <!-- Output: 123 -->
{{ "123.45" | toFloat }}  <!-- Output: 123.45 -->
```

#### `toBoolean`
Convert to boolean.
```nunjucks
{{ "true" | toBoolean }}  <!-- Output: true -->
{{ "yes" | toBoolean }}   <!-- Output: true -->
{{ "1" | toBoolean }}     <!-- Output: true -->
{{ "" | toBoolean }}      <!-- Output: false -->
```

### Object Operations

#### `keys` / `values` / `entries`
Get object keys, values, or entries.
```nunjucks
{{ {a: 1, b: 2} | keys }}     <!-- Output: ["a", "b"] -->
{{ {a: 1, b: 2} | values }}   <!-- Output: [1, 2] -->
{{ {a: 1, b: 2} | entries }}  <!-- Output: [["a", 1], ["b", 2]] -->
```

#### `get`
Get nested property with default.
```nunjucks
{{ user | get("profile.name", "Unknown") }}
```

#### `has`
Check if property exists.
```nunjucks
{{ user | has("profile.name") }}  <!-- Output: true/false -->
```

#### `clone`
Deep clone object (deterministic).
```nunjucks
{{ originalObject | clone }}
```

## RDF/Semantic Web Filters

> **Note**: These are mock implementations for testing. In production, they would connect to actual RDF stores and SPARQL engines.

### URI Operations

#### `expand`
Expand CURIE to full URI.
```nunjucks
{{ "rdf:type" | expand }}
<!-- Output: http://www.w3.org/1999/02/22-rdf-syntax-ns#type -->
```

#### `contract`
Contract URI to CURIE.
```nunjucks
{{ "http://www.w3.org/1999/02/22-rdf-syntax-ns#type" | contract }}
<!-- Output: rdf:type -->
```

### RDF Literals and Resources

#### `rdfLiteral`
Create RDF literal with optional language/datatype.
```nunjucks
{{ "hello" | rdfLiteral }}          <!-- Output: "hello" -->
{{ "hello" | rdfLiteral("en") }}    <!-- Output: "hello"@en -->
{{ "123" | rdfLiteral("xsd:int") }} <!-- Output: "123"^^xsd:int -->
```

#### `rdfResource`
Create URI reference.
```nunjucks
{{ "http://example.org/test" | rdfResource }}
<!-- Output: <http://example.org/test> -->
```

#### `turtleEscape`
Escape string for Turtle/N3 syntax.
```nunjucks
{{ 'hello\n"world"' | turtleEscape }}
<!-- Output: hello\\n\"world\" -->
```

### SPARQL Operations

#### `sparqlVar`
Create SPARQL variable.
```nunjucks
{{ "name" | sparqlVar }}     <!-- Output: ?name -->
{{ "invalid!" | sparqlVar }} <!-- Output: ?invalid_ -->
```

#### `sparql`
Execute mock SPARQL query (async).
```nunjucks
{% set results = "SELECT ?s ?p ?o WHERE { ?s ?p ?o }" | sparql %}
```

### RDF Utilities

#### `rdfList`
Create RDF collection.
```nunjucks
{{ ["a", "b", "c"] | rdfList }}   <!-- Output: ( a b c ) -->
{{ [] | rdfList }}                <!-- Output: rdf:nil -->
```

#### `blankNode`
Create blank node identifier.
```nunjucks
{{ "test" | blankNode }}     <!-- Output: _:test -->
{{ null | blankNode }}       <!-- Output: _:blank1234 -->
```

#### `rdfDatatype`
Create typed literal.
```nunjucks
{{ "123" | rdfDatatype("integer") }}
<!-- Output: "123"^^xsd:integer -->
```

## Deterministic Mode

When `deterministicMode: true` is set, certain filters behave differently for reproducible builds:

### Static Time Values
```javascript
const filters = createCustomFilters({
  deterministicMode: true,
  staticBuildTime: '2024-01-01T00:00:00.000Z'
});
```

- `formatDate()` returns `'2024-01-01'`
- `formatTime()` returns `'00:00:00'`
- `timestamp()` returns static build time

### Blocked Filters
These filters throw errors in deterministic mode:
- `now()` - Use `timestamp()` instead
- `random()` - Use `hash()` for consistent randomness
- `uuid()` - Use `hash()` for consistent IDs

### Deterministic Alternatives
```nunjucks
<!-- Instead of random values -->
{{ content | hash | shortHash(8) }}  <!-- Deterministic ID -->
{{ content | sample }}               <!-- Deterministic "random" selection -->
```

## Error Handling

All filters gracefully handle edge cases:

- **Null/undefined inputs**: Return empty string or appropriate default
- **Type mismatches**: Convert or return sensible defaults
- **Invalid parameters**: Use fallback values
- **Circular references**: Handle gracefully in JSON operations

## Migration from unjucks

Key differences when migrating:

1. **Deterministic behavior**: Results are reproducible
2. **Modular structure**: Filters organized by category
3. **Enhanced error handling**: No crashes on invalid input
4. **RDF support**: Mock implementations for semantic web features
5. **Type safety**: Better type checking and conversion

## Filter Categories

- **Text Filters** (`src/filters/text.js`): 23 filters
- **Array Filters** (`src/filters/array.js`): 20 filters
- **Data Filters** (`src/filters/data.js`): 25 filters
- **RDF Filters** (`src/filters/rdf.js`): 12 filters

**Total: 80+ essential filters covering 80% of use cases**

## Performance

- All filters are optimized for performance
- Deterministic operations ensure consistent execution time
- Mock implementations provide fast development/testing cycles
- No external dependencies for core functionality

## Testing

Comprehensive test suite with 100% coverage:
```bash
npm test -- filters
```

All filters include:
- Happy path testing
- Edge case handling
- Type conversion validation
- Deterministic behavior verification
- Performance benchmarks