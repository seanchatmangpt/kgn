// Debug the content URI regex pattern

const CONTENT_URI_PATTERN = /^[a-zA-Z][a-zA-Z0-9-]*:(?:\/\/)?[a-f0-9]{64}$/;

const testURIs = [
  "blake3-256:abc123def456789012345678901234567890123456789012345678901234567890",
  "blake3-256://abc123def456789012345678901234567890123456789012345678901234567890",
  "sha256:abc123def456789012345678901234567890123456789012345678901234567890",
  "sha256://abc123def456789012345678901234567890123456789012345678901234567890",
  "not-a-valid-uri",
  "blake3-256:tooshort",
  "blake3-256://tooshort"
];

console.log("🔍 REGEX PATTERN DEBUG");
console.log("====================");
console.log(`Pattern: ${CONTENT_URI_PATTERN}`);
console.log();

testURIs.forEach(uri => {
  const matches = CONTENT_URI_PATTERN.test(uri);
  console.log(`${matches ? '✅' : '❌'} "${uri}"`);
  console.log(`    Length: ${uri.length}`);

  // Extract parts manually
  const colonIndex = uri.indexOf(':');
  if (colonIndex > -1) {
    const scheme = uri.substring(0, colonIndex);
    const rest = uri.substring(colonIndex + 1);
    console.log(`    Scheme: "${scheme}"`);
    console.log(`    Rest: "${rest}"`);

    if (rest.startsWith('//')) {
      const hash = rest.substring(2);
      console.log(`    Hash (after //): "${hash}" (length: ${hash.length})`);
    } else {
      console.log(`    Hash (direct): "${rest}" (length: ${rest.length})`);
    }
  }
  console.log();
});

// Test individual parts
console.log("🧪 PATTERN COMPONENT TESTS");
console.log("=========================");

const schemePattern = /^[a-zA-Z][a-zA-Z0-9-]*$/;
console.log(`Scheme "blake3-256": ${schemePattern.test('blake3-256')}`);

const hashPattern = /^[a-f0-9]{64}$/;
const testHash = "abc123def456789012345678901234567890123456789012345678901234567890";
console.log(`Hash "${testHash}" (length: ${testHash.length}): ${hashPattern.test(testHash)}`);

// Test combined patterns
const newPattern1 = /^[a-zA-Z][a-zA-Z0-9-]*:[a-f0-9]{64}$/;
const newPattern2 = /^[a-zA-Z][a-zA-Z0-9-]*:\/\/[a-f0-9]{64}$/;
const newPattern3 = /^[a-zA-Z][a-zA-Z0-9-]*:(?:\/\/)?[a-f0-9]{64}$/;

console.log();
console.log("Pattern 1 (colon only):", newPattern1.test("blake3-256:abc123def456789012345678901234567890123456789012345678901234567890"));
console.log("Pattern 2 (double slash only):", newPattern2.test("blake3-256://abc123def456789012345678901234567890123456789012345678901234567890"));
console.log("Pattern 3 (optional double slash):", newPattern3.test("blake3-256:abc123def456789012345678901234567890123456789012345678901234567890"));
console.log("Pattern 3 (optional double slash):", newPattern3.test("blake3-256://abc123def456789012345678901234567890123456789012345678901234567890"));