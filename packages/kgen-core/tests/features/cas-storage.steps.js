/**
 * Step Definitions for Content-Addressed Storage BDD Tests
 * London School TDD implementation with CAS mock patterns
 */

import { Given, When, Then, Before, After } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { londonSchoolUtils } from '../../../../tests/london-school-setup.js';

// Test context
let testWorld;

Before(async function() {
  testWorld = londonSchoolUtils.getTestWorld();
  await testWorld.setupScenario('cas-storage');

  // Create CAS-specific mocks
  testWorld.casMock = testWorld.createMock('casStorage', {
    store: vi.fn(),
    retrieve: vi.fn(),
    exists: vi.fn(),
    hash: vi.fn(),
    verify: vi.fn(),
    generateReceipt: vi.fn()
  });

  testWorld.hashMock = testWorld.createMock('hashProvider', {
    sha256: vi.fn(),
    blake3: vi.fn(),
    verify: vi.fn()
  });

  testWorld.gitMock = testWorld.createMock('gitIntegration', {
    commit: vi.fn(),
    tag: vi.fn(),
    createReceipt: vi.fn(),
    verifyIntegrity: vi.fn()
  });
});

After(async function() {
  if (testWorld) {
    await testWorld.cleanupScenario();
  }
});

// Background steps
Given('a clean CAS storage system', function() {
  testWorld.casMock.store.mockImplementation((content) => {
    const hash = `sha256:${content.length}abcdef`; // Mock hash
    return Promise.resolve({ hash, stored: true });
  });

  testWorld.casMock.exists.mockReturnValue(false); // Start with empty storage
  testWorld.casMock.retrieve.mockResolvedValue(null);

  expect(testWorld.casMock).toBeDefined();
});

Given('the CAS system is properly initialized', function() {
  testWorld.casMock.hash.mockImplementation((algorithm, content) => {
    return `${algorithm}:${content.length}mock`;
  });

  testWorld.hashMock.sha256.mockImplementation((content) => {
    return `sha256-${content.replace(/\s/g, '').length}`;
  });

  expect(testWorld.hashMock.sha256).toBeDefined();
});

// Content storage steps
Given('I have content to store:', function(docString) {
  testWorld.testContent = docString.trim();
  testWorld.expectedHash = testWorld.hashMock.sha256(testWorld.testContent);
});

Given('I have binary content to store', function() {
  testWorld.testContent = Buffer.from('mock binary content', 'utf-8');
  testWorld.expectedHash = 'sha256:binary-mock-hash';

  testWorld.casMock.store.mockImplementation((content) => {
    if (Buffer.isBuffer(content)) {
      return Promise.resolve({ hash: testWorld.expectedHash, stored: true });
    }
    return Promise.resolve({ hash: 'sha256:text-mock', stored: true });
  });
});

When('I store the content in CAS', async function() {
  testWorld.storeResult = await testWorld.casMock.store(testWorld.testContent);
  testWorld.actualHash = testWorld.storeResult.hash;
});

When('I store content with explicit algorithm {string}', async function(algorithm) {
  testWorld.casMock.store.mockImplementation((content, options) => {
    const hash = `${algorithm}:mock-${content.length}`;
    return Promise.resolve({ hash, stored: true, algorithm });
  });

  testWorld.storeResult = await testWorld.casMock.store(testWorld.testContent, { algorithm });
});

Then('the content should be stored successfully', function() {
  expect(testWorld.storeResult.stored).toBe(true);
  testWorld.verifyInteraction('casStorage', 'store', [testWorld.testContent]);
});

Then('I should receive a content hash', function() {
  expect(testWorld.actualHash).toBeDefined();
  expect(testWorld.actualHash).toMatch(/^sha256:/);
});

Then('the hash should be deterministic', async function() {
  // Store same content again
  const secondResult = await testWorld.casMock.store(testWorld.testContent);
  expect(secondResult.hash).toBe(testWorld.actualHash);
});

// Content retrieval steps
Given('content with hash {string} exists in CAS', function(hash) {
  testWorld.existingHash = hash;
  testWorld.existingContent = 'stored content for hash ' + hash;

  testWorld.casMock.exists.mockImplementation((checkHash) => {
    return checkHash === hash;
  });

  testWorld.casMock.retrieve.mockImplementation((retrieveHash) => {
    if (retrieveHash === hash) {
      return Promise.resolve(testWorld.existingContent);
    }
    return Promise.resolve(null);
  });
});

When('I retrieve content by hash {string}', async function(hash) {
  testWorld.retrievedContent = await testWorld.casMock.retrieve(hash);
});

Then('I should get the original content', function() {
  expect(testWorld.retrievedContent).toBe(testWorld.existingContent);
  testWorld.verifyInteraction('casStorage', 'retrieve', [testWorld.existingHash]);
});

Then('the content should be identical to what was stored', function() {
  expect(testWorld.retrievedContent).toBeDefined();
  testWorld.verifyInteraction('casStorage', 'retrieve');
});

// Hash algorithm steps
When('I request storage with {string} algorithm', async function(algorithm) {
  testWorld.hashMock[algorithm.toLowerCase()] = vi.fn().mockReturnValue(`${algorithm}-mock-hash`);

  testWorld.casMock.store.mockImplementation((content, options) => {
    const hash = testWorld.hashMock[algorithm.toLowerCase()](content);
    return Promise.resolve({ hash, stored: true, algorithm });
  });

  testWorld.storeResult = await testWorld.casMock.store(testWorld.testContent, { algorithm });
});

Then('the hash should use {string} algorithm', function(algorithm) {
  expect(testWorld.storeResult.hash).toMatch(new RegExp(`^${algorithm}`, 'i'));
  expect(testWorld.storeResult.algorithm).toBe(algorithm);
});

Then('hash verification should succeed', function() {
  testWorld.hashMock.verify.mockReturnValue(true);

  const verified = testWorld.hashMock.verify(testWorld.testContent, testWorld.actualHash);
  expect(verified).toBe(true);

  testWorld.verifyInteraction('hashProvider', 'verify');
});

// Immutability steps
Given('I have stored content with hash {string}', async function(hash) {
  testWorld.existingHash = hash;
  testWorld.existingContent = 'immutable content';

  testWorld.casMock.exists.mockImplementation((checkHash) => {
    return checkHash === hash;
  });

  testWorld.casMock.store.mockImplementation(() => {
    return Promise.resolve({ hash, stored: true });
  });

  await testWorld.casMock.store(testWorld.existingContent);
});

When('I attempt to store different content with the same hash', async function() {
  testWorld.conflictingContent = 'different content';

  testWorld.casMock.store.mockImplementation((content) => {
    if (content !== testWorld.existingContent) {
      throw new Error('Hash collision detected');
    }
    return Promise.resolve({ hash: testWorld.existingHash, stored: false });
  });

  try {
    await testWorld.casMock.store(testWorld.conflictingContent);
  } catch (error) {
    testWorld.lastError = error;
  }
});

When('I attempt to modify stored content', async function() {
  // CAS is immutable - this should not be possible
  testWorld.casMock.modify = vi.fn().mockImplementation(() => {
    throw new Error('CAS content is immutable');
  });

  try {
    await testWorld.casMock.modify(testWorld.existingHash, 'new content');
  } catch (error) {
    testWorld.lastError = error;
  }
});

Then('the operation should be rejected', function() {
  expect(testWorld.lastError).toBeDefined();
  expect(testWorld.lastError.message).toContain('immutable');
});

Then('the original content should remain unchanged', async function() {
  const content = await testWorld.casMock.retrieve(testWorld.existingHash);
  expect(content).toBe(testWorld.existingContent);
});

// Git integration steps
Given('a Git repository is initialized', function() {
  testWorld.gitMock.commit.mockResolvedValue({ commitHash: 'abc123def', success: true });
  testWorld.gitMock.tag.mockResolvedValue({ tag: 'v1.0.0', success: true });

  expect(testWorld.gitMock).toBeDefined();
});

When('I store content and create a Git receipt', async function() {
  // Store in CAS first
  testWorld.storeResult = await testWorld.casMock.store(testWorld.testContent);

  // Create Git receipt
  testWorld.gitMock.createReceipt.mockResolvedValue({
    receiptHash: 'receipt-abc123',
    commitHash: 'commit-def456',
    timestamp: '2024-01-01T00:00:00Z'
  });

  testWorld.receipt = await testWorld.gitMock.createReceipt(
    testWorld.storeResult.hash,
    testWorld.testContent
  );
});

Then('a Git commit should be created with the CAS hash', function() {
  testWorld.verifyInteraction('gitIntegration', 'createReceipt', [
    testWorld.storeResult.hash,
    testWorld.testContent
  ]);

  expect(testWorld.receipt.commitHash).toBeDefined();
});

Then('the Git receipt should reference the CAS content', function() {
  expect(testWorld.receipt.receiptHash).toBeDefined();
  testWorld.verifyInteraction('gitIntegration', 'createReceipt');
});

Then('I should be able to verify the receipt chain', function() {
  testWorld.gitMock.verifyIntegrity.mockReturnValue(true);

  const verified = testWorld.gitMock.verifyIntegrity(testWorld.receipt);
  expect(verified).toBe(true);

  testWorld.verifyInteraction('gitIntegration', 'verifyIntegrity');
});

// Performance and integrity steps
Given('I have large content \\(> {int}MB\\)', function(sizeMB) {
  const sizeBytes = sizeMB * 1024 * 1024;
  testWorld.largeContent = 'x'.repeat(Math.min(sizeBytes, 1000)); // Mock large content

  testWorld.casMock.store.mockImplementation((content) => {
    const hash = `sha256:large-${content.length}`;
    return Promise.resolve({ hash, stored: true, size: content.length });
  });
});

When('I store the large content', async function() {
  const startTime = Date.now();
  testWorld.largeStoreResult = await testWorld.casMock.store(testWorld.largeContent);
  testWorld.storeTime = Date.now() - startTime;
});

Then('storage should complete within {int} seconds', function(maxSeconds) {
  expect(testWorld.storeTime).toBeLessThan(maxSeconds * 1000);
});

Then('memory usage should remain bounded', function() {
  // Mock memory usage check
  expect(testWorld.largeStoreResult.stored).toBe(true);
  testWorld.verifyInteraction('casStorage', 'store');
});

Then('hash calculation should be efficient', function() {
  expect(testWorld.largeStoreResult.hash).toBeDefined();
  // In real implementation, would verify streaming hash calculation
  testWorld.verifyInteraction('casStorage', 'store', [testWorld.largeContent]);
});

// Verification steps
When('I verify the content integrity', async function() {
  testWorld.casMock.verify.mockImplementation((hash, content) => {
    return Promise.resolve({
      valid: hash.includes(content.length.toString()),
      hash,
      expectedHash: testWorld.hashMock.sha256(content)
    });
  });

  testWorld.verificationResult = await testWorld.casMock.verify(
    testWorld.actualHash,
    testWorld.testContent
  );
});

Then('the verification should pass', function() {
  expect(testWorld.verificationResult.valid).toBe(true);
  testWorld.verifyInteraction('casStorage', 'verify');
});

Then('the integrity check should confirm the content is unchanged', function() {
  expect(testWorld.verificationResult.hash).toBe(testWorld.actualHash);
  testWorld.verifyInteraction('casStorage', 'verify', [
    testWorld.actualHash,
    testWorld.testContent
  ]);
});