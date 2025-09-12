/**
 * Mock Services Setup
 * 
 * Provides mock implementations for external services and dependencies
 * used in KGEN testing, including file system, CLI commands, and network services.
 */

import { vi } from 'vitest'
import { MockFileSystem } from './filesystem'
import { MockCLIRunner } from './cli'
import { MockNetworkServices } from './network'
import { MockTemplateEngine } from './template-engine'

export interface MockServices {
  filesystem: MockFileSystem
  cli: MockCLIRunner
  network: MockNetworkServices
  templateEngine: MockTemplateEngine
}

/**
 * Setup all mock services
 */
export async function setupMockServices(): Promise<MockServices> {
  const mockServices: MockServices = {
    filesystem: new MockFileSystem(),
    cli: new MockCLIRunner(),
    network: new MockNetworkServices(),
    templateEngine: new MockTemplateEngine(),
  }

  // Initialize all mock services
  await Promise.all([
    mockServices.filesystem.initialize(),
    mockServices.cli.initialize(),
    mockServices.network.initialize(),
    mockServices.templateEngine.initialize(),
  ])

  console.log('🎭 Mock services initialized')
  return mockServices
}

/**
 * Reset all mock services
 */
export async function resetMockServices(services: MockServices): Promise<void> {
  await Promise.all([
    services.filesystem.reset(),
    services.cli.reset(),
    services.network.reset(),
    services.templateEngine.reset(),
  ])

  // Clear all vitest mocks
  vi.clearAllMocks()
}

/**
 * Cleanup all mock services
 */
export async function cleanupMockServices(services: MockServices): Promise<void> {
  await Promise.all([
    services.filesystem.cleanup(),
    services.cli.cleanup(),
    services.network.cleanup(),
    services.templateEngine.cleanup(),
  ])
}

// Re-export individual mock services
export { MockFileSystem } from './filesystem'
export { MockCLIRunner } from './cli'
export { MockNetworkServices } from './network'
export { MockTemplateEngine } from './template-engine'