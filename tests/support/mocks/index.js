/**
 * Mock Services Setup
 *
 * Provides mock implementations for external services and dependencies
 * used in KGEN testing, including file system, CLI commands, and network services.
 */

import { vi } from "vitest";
import { MockFileSystem } from "./filesystem.js";
import { MockCLIRunner } from "./cli.js";
import { MockNetworkServices } from "./network.js";
import { MockTemplateEngine } from "./template-engine.js";

/**
 * Setup all mock services
 */
export async function setupMockServices() {
  const mockServices = {
    filesystem: new MockFileSystem(),
    cli: new MockCLIRunner(),
    network: new MockNetworkServices(),
    templateEngine: new MockTemplateEngine(),
  };

  // Initialize all mock services
  await Promise.all([
    mockServices.filesystem.initialize(),
    mockServices.cli.initialize(),
    mockServices.network.initialize(),
    mockServices.templateEngine.initialize(),
  ]);

  console.log("🎭 Mock services initialized");
  return mockServices;
}

/**
 * Reset all mock services
 */
export async function resetMockServices(services) {
  await Promise.all([
    services.filesystem.reset(),
    services.cli.reset(),
    services.network.reset(),
    services.templateEngine.reset(),
  ]);

  // Clear all vitest mocks
  vi.clearAllMocks();
}

/**
 * Cleanup all mock services
 */
export async function cleanupMockServices(services) {
  await Promise.all([
    services.filesystem.cleanup(),
    services.cli.cleanup(),
    services.network.cleanup(),
    services.templateEngine.cleanup(),
  ]);
}

// Re-export individual mock services
export { MockFileSystem } from "./filesystem.js";
export { MockCLIRunner } from "./cli.js";
export { MockNetworkServices } from "./network.js";
export { MockTemplateEngine } from "./template-engine.js";











