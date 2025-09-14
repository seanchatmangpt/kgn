Feature: KPack Marketplace Operations
  As a marketplace participant
  I want to publish, discover, and install KPacks
  So that I can share and monetize knowledge artifacts

  Background:
    Given I have access to a KPack registry

  Scenario: Publish to marketplace
    Given I have a signed KPack ready to publish
    When I publish to the marketplace
    Then the pack should be uploaded to registry
    And the registry should verify the digest
    And the registry should validate signatures
    And the registry should index facets
    And I should receive a pack ID:
      """
      kp:@org/pack-name@1.0.0#blake3-256:abc123...
      """

  Scenario: Search by query
    When I search for "finance compliance"
    Then results should match query terms
    And results should be ranked by relevance
    And each result should show:
      | field         | description              |
      | name          | Pack name and version   |
      | description   | Brief description       |
      | publisher     | Publisher DID           |
      | downloads     | Download count          |
      | rating        | User rating             |
      | price         | Value vector            |

  Scenario: Faceted search
    When I search with facet filters:
      | facet        | value        |
      | domain       | Healthcare   |
      | compliance   | HIPAA        |
      | artifact     | PDF          |
      | region       | US           |
      | language     | en           |
    Then results should match ALL facet criteria
    And facet counts should be shown
    And filters should be combinable
    And empty results should suggest alternatives

  Scenario: Browse by category
    When I browse marketplace categories
    Then I should see category hierarchy:
      | category      | subcategories                    |
      | Finance       | Banking, Insurance, Trading      |
      | Healthcare    | Clinical, Research, Admin        |
      | Legal         | Contracts, Compliance, Litigation |
      | Technology    | API, Database, Infrastructure    |
    And each category should show pack count
    And featured packs should be highlighted
    And trending packs should be shown

  Scenario: View pack details
    When I view a specific pack
    Then I should see complete information:
      | section          | content                        |
      | Overview         | Description, version, publisher|
      | Contents         | File listing with sizes        |
      | Dependencies     | Required packs                 |
      | Pricing          | Value vector options           |
      | Attestations     | Build info, SLSA level        |
      | Reviews          | User ratings and comments      |
      | Changelog        | Version history                |

  Scenario: Install from marketplace
    When I install "@kgen/sox-compliance@1.2.0"
    Then the system should:
      | step                    | action                          |
      | Resolve reference       | Find pack in registry          |
      | Download archive        | Fetch TAR with resume support  |
      | Verify integrity        | Check BLAKE3 digest            |
      | Check trust policy      | Evaluate against local policy  |
      | Settle payment          | Process value vector           |
      | Extract to CAS          | Unpack to .kgen/packs/         |
      | Update catalog          | Register in local database     |
      | Create receipt          | Record transaction             |

  Scenario: Update installed pack
    Given I have "@kgen/core@1.0.0" installed
    When version "1.1.0" becomes available
    Then I should be notified of update
    And I should see changelog
    And I should be able to update
    And old version should be retained
    And dependencies should be updated

  Scenario: List installed packs
    When I list my installed packs
    Then I should see:
      | column        | description                |
      | Name          | Pack identifier           |
      | Version       | Installed version         |
      | Installed     | Installation date         |
      | Size          | Disk usage                |
      | Used By       | Dependent projects        |
      | Updates       | Available updates         |

  Scenario: Registry federation
    Given multiple registries:
      | registry              | type    | region |
      | registry.kgen.dev    | primary | global |
      | eu.registry.kgen.dev | mirror  | EU     |
      | ipfs://...           | p2p     | global |
      | npm.pkg.github.com   | npm     | global |
    When I search across registries
    Then results should be aggregated
    And duplicates should be deduplicated
    And fastest registry should be preferred
    And fallback should work if primary fails

  Scenario: Pack recommendations
    Given my installation history:
      | pack                  | domain      |
      | @kgen/finance-sox    | Finance     |
      | @kgen/finance-gaap   | Finance     |
      | @kgen/audit-tools    | Compliance  |
    When I view recommendations
    Then system should suggest:
      | reason                  | packs                    |
      | Similar domain          | finance-basel, finance-ifrs |
      | Frequently co-installed | reporting-tools          |
      | Same publisher          | Publisher's other packs  |
      | Trending in category    | Popular finance packs    |