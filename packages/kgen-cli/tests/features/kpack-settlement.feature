Feature: KPack Value Settlement
  As a marketplace participant
  I want to settle value vectors atomically
  So that pack installation is tied to payment

  Background:
    Given I have selected a KPack to install

  Scenario: Evaluate value vector
    Given a pack with value vector:
      """json
      {
        "vector": {
          "fiatUSD": 199,
          "crypto": {"ETH": 0.1, "BTC": 0.005},
          "computeCredits": 1000,
          "reputation": 500,
          "contributionRefs": ["PR#123", "PR#456"]
        },
        "satisfies": "fiatUSD>=199 || (reputation>=500 && contributionRefs.length>=1)"
      }
      """
    When I evaluate settlement options
    Then I should see available payment methods:
      | method           | available | amount    |
      | Credit Card      | true      | $199 USD  |
      | Ethereum         | true      | 0.1 ETH   |
      | Bitcoin          | true      | 0.005 BTC |
      | Compute Credits  | false     | 1000      |
      | Reputation       | true      | 750       |
      | Contributions    | true      | 2 PRs     |
    And satisfaction formula should be evaluated
    And valid combinations should be highlighted

  Scenario: Fiat payment settlement
    When I pay with credit card:
      | field            | value                  |
      | amount           | 199.00                |
      | currency         | USD                   |
      | provider         | Stripe                |
      | payment_method   | card_xxx              |
    Then payment should be processed atomically
    And transaction should be recorded
    And receipt should be generated
    And pack should be unlocked for install
    And refund should be possible within 24h

  Scenario: Cryptocurrency settlement
    When I pay with Ethereum:
      | field            | value                  |
      | amount           | 0.1                   |
      | currency         | ETH                   |
      | from_address     | 0xabc...              |
      | to_address       | 0xdef...              |
      | tx_hash          | 0x123...              |
    Then blockchain transaction should be verified
    And confirmations should be awaited
    And receipt should reference tx hash
    And settlement should be irreversible
    And escrow should be released to publisher

  Scenario: Reputation-based settlement
    Given my reputation score is 750
    When I use reputation for settlement
    Then system should verify:
      | check                  | requirement |
      | Minimum score          | 500         |
      | Account age            | 90 days     |
      | Contribution history   | 10+ items   |
      | No policy violations   | true        |
    And reputation should not be deducted
    And access should be granted
    And usage should be tracked

  Scenario: Contribution settlement
    Given I have made contributions:
      | type    | reference  | status   | value |
      | PR      | #123       | merged   | 100   |
      | PR      | #456       | merged   | 150   |
      | Issue   | #789       | resolved | 50    |
      | Review  | #234       | approved | 25    |
    When I settle with contributions
    Then contributions should be verified:
      | check              | method                    |
      | PR is merged       | GitHub API verification   |
      | Author is me       | DID to GitHub mapping     |
      | Not already used   | Settlement history check  |
      | Meets criteria     | Quality and size metrics  |
    And contribution refs should be marked as used
    And receipt should list contributions

  Scenario: Hybrid settlement
    When I combine multiple payment methods:
      | method         | amount    |
      | fiatUSD        | 100       |
      | reputation     | 500       |
    And the formula is "fiatUSD>=100 && reputation>=300"
    Then combined settlement should be atomic
    And all conditions should be verified
    And partial settlement should not be possible
    And rollback should occur on any failure

  Scenario: Generate settlement receipt
    After successful settlement
    Then receipt should contain:
      """json
      {
        "apiVersion": "kpack/receipt-v1",
        "pack": {
          "name": "@kgen/sox-compliance",
          "version": "1.2.0",
          "digest": "blake3-256:..."
        },
        "buyer": {"did": "did:key:buyer..."},
        "seller": {"did": "did:key:seller..."},
        "vectorApplied": {"fiatUSD": 199},
        "tx": {
          "id": "stripe_ch_xxx",
          "provider": "stripe",
          "timestamp": "2025-09-14T12:00:00Z"
        },
        "signatures": ["..."]
      }
      """
    And receipt should be signed by both parties
    And receipt should be stored in CAS
    And receipt should be anchored in git

  Scenario: Git anchoring
    After receipt generation
    When I anchor the receipt
    Then receipt should be added as git-note
    And note should reference current HEAD
    And note should be signed
    And note should be pushed to remote
    And audit trail should be established

  Scenario: Settlement failure handling
    When settlement fails due to:
      | reason                    | action              |
      | Insufficient funds        | Show alternatives   |
      | Network timeout           | Retry with backoff  |
      | Invalid reputation        | Show requirements   |
      | Contribution not verified | Provide evidence    |
    Then no partial installation should occur
    And no payment should be captured
    And clear error message should be shown
    And recovery options should be provided

  Scenario: Refund process
    Given I have a valid receipt
    When I request a refund within policy
    Then refund should be processed:
      | step                 | action                    |
      | Verify receipt       | Check signatures          |
      | Check policy         | Within 24h for fiat       |
      | Remove access        | Delete from CAS           |
      | Process refund       | Return payment            |
      | Update receipt       | Mark as refunded          |
      | Notify publisher     | Send refund notification  |