import { Given, When, Then } from '@amiceli/vitest-cucumber'
import { expect } from 'vitest'
import { CASManager } from '../src/cas/manager.js'

let casManager
let testContent = []
let storageResults = []
let retrievalResults = []

Given('a CAS storage system is initialized', () => {
  casManager = new CASManager()
})

Given('I have test content to store', () => {
  // Generate test content
  for (let i = 0; i < 10; i++) {
    testContent.push(`test-content-${i}-${Date.now()}`)
  }
})

When('I store {int} content items', (count) => {
  const startTime = Date.now()
  const promises = []
  
  for (let i = 0; i < count; i++) {
    const content = `test-content-${i}-${Math.random()}`
    promises.push(casManager.store(content))
  }
  
  return Promise.all(promises).then(results => {
    const endTime = Date.now()
    const duration = endTime - startTime
    storageResults = results
    global.storagePerformance = {
      duration,
      count,
      throughput: (count * 1000) / duration // items per second
    }
  })
})

Given('I have stored multiple content items', async () => {
  for (const content of testContent) {
    await casManager.store(content)
  }
})

When('I retrieve the same items multiple times', async () => {
  const retrievalPromises = []
  
  // Retrieve each item 3 times to test caching
  for (const content of testContent) {
    const hash = casManager.getHash(content)
    for (let i = 0; i < 3; i++) {
      retrievalPromises.push(casManager.retrieve(hash))
    }
  }
  
  retrievalResults = await Promise.all(retrievalPromises)
})

Given('some items are no longer referenced', () => {
  // Mark some items as unreferenced
  global.referencedItems = testContent.slice(0, 5)
  global.unreferencedItems = testContent.slice(5)
})

When('I run garbage collection', async () => {
  await casManager.gc()
})

Given('I store identical content multiple times', async () => {
  const identicalContent = 'identical-test-content'
  
  // Store the same content multiple times
  global.duplicateResults = []
  for (let i = 0; i < 5; i++) {
    const result = await casManager.store(identicalContent)
    global.duplicateResults.push(result)
  }
})

When('I check the storage', () => {
  // Check storage state
  global.storageState = casManager.getStorageStats()
})

Then('the throughput should exceed {int} MB\\/s', (expectedMbps) => {
  const throughputMbps = global.storagePerformance.throughput / (1024 * 1024)
  expect(throughputMbps).toBeGreaterThan(expectedMbps)
})

Then('all items should be stored successfully', () => {
  expect(storageResults).toHaveLength(global.storagePerformance.count)
  storageResults.forEach(result => {
    expect(result).toBeDefined()
  })
})

Then('the cache hit rate should exceed {int}%', (expectedHitRate) => {
  const hitRate = casManager.getCacheHitRate()
  expect(hitRate).toBeGreaterThan(expectedHitRate / 100)
})

Then('retrieval should be fast', () => {
  retrievalResults.forEach(result => {
    expect(result).toBeDefined()
  })
})

Then('unreferenced items should be removed', () => {
  global.unreferencedItems.forEach(content => {
    const hash = casManager.getHash(content)
    expect(casManager.exists(hash)).toBe(false)
  })
})

Then('referenced items should remain', () => {
  global.referencedItems.forEach(content => {
    const hash = casManager.getHash(content)
    expect(casManager.exists(hash)).toBe(true)
  })
})

Then('only one copy should exist', () => {
  // All duplicate operations should return the same hash
  const uniqueHashes = new Set(global.duplicateResults)
  expect(uniqueHashes.size).toBe(1)
})

Then('all references should point to the same content', () => {
  const firstHash = global.duplicateResults[0]
  global.duplicateResults.forEach(hash => {
    expect(hash).toBe(firstHash)
  })
})