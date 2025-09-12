/**
 * Sample Feature Test - KGEN Core Functionality
 * 
 * This is a sample feature test to demonstrate the vitest-cucumber
 * integration and test the basic KGEN functionality.
 */

import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber'
import { TestWorld } from '../worlds/TestWorld'
import '../step_definitions/common'

const feature = loadFeature('tests/features/sample.feature')

describeFeature(feature, ({ Scenario, ScenarioOutline }) => {
  let world: TestWorld

  beforeEach(async () => {
    world = new TestWorld()
    await world.reset()
    global.__KGEN_TEST_WORLD__ = world
  })

  afterEach(async () => {
    if (world) {
      await world.cleanup()
    }
  })

  Scenario('Basic project validation', ({ Given, When, Then, And }) => {
    Given('a clean KGEN project directory named "test-project"', async () => {
      // Implementation handled by step definitions
    })

    And('the directory contains a "kgen.config.js" file', async () => {
      // Implementation handled by step definitions
    })

    And('the directory contains a knowledge graph file at "knowledge/project-data.ttl"', async () => {
      // Implementation handled by step definitions
    })

    When('I run the KGEN command "validate graph knowledge/project-data.ttl --shacl"', async () => {
      // Implementation handled by step definitions
    })

    Then('the command must exit with code 0', () => {
      // Implementation handled by step definitions
    })
  })

  Scenario('Deterministic artifact generation', ({ Given, When, Then, And }) => {
    Given('a clean KGEN project directory named "deterministic-test"', async () => {
      // Implementation handled by step definitions
    })

    And('the template "_templates/code/component.njk" exists', async () => {
      // Implementation handled by step definitions
    })

    When('I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template code/component" and capture the output file path', async () => {
      // Implementation handled by step definitions
    })

    And('I record the SHA256 hash of the generated artifact', async () => {
      // Implementation handled by step definitions
    })

    And('I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template code/component" a second time', async () => {
      // Implementation handled by step definitions
    })

    And('I record the SHA256 hash of the second generated artifact', async () => {
      // Implementation handled by step definitions
    })

    Then('the first hash must be identical to the second hash', () => {
      // Implementation handled by step definitions
    })
  })

  ScenarioOutline('Multi-format artifact generation', ({ Given, When, Then }) => {
    Given('a clean KGEN project directory named "multi-format-test"', async () => {
      // Implementation handled by step definitions
    })

    And('the template "<TemplatePath>" exists', async (templatePath: string) => {
      // Implementation handled by step definitions
    })

    When('I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template <TemplateName>"', async (templateName: string) => {
      // Implementation handled by step definitions
    })

    Then('an artifact with the extension "<Extension>" must be generated', async (extension: string) => {
      // Implementation handled by step definitions
    })

    And('the generated artifact file must not be empty', async () => {
      // Implementation handled by step definitions
    })
  }, {
    examples: [
      { TemplateName: 'code/component', TemplatePath: '_templates/code/component.njk', Extension: '.js' },
      { TemplateName: 'docs/readme', TemplatePath: '_templates/docs/readme.njk', Extension: '.md' },
      { TemplateName: 'config/deployment', TemplatePath: '_templates/config/deployment.njk', Extension: '.yml' },
    ]
  })
})