Feature: KPack Packaging and Archives
  As a KPack publisher
  I want to create deterministic archives
  So that packages are reproducible and verifiable

  Background:
    Given I have a KPack directory with contents

  Scenario: Create canonical TAR archive
    When I create a TAR archive
    Then files should be ordered lexicographically
    And timestamps should be normalized to epoch 0
    And ownership should be set to uid=0 gid=0
    And file permissions should be canonical:
      | type       | mode |
      | files      | 0644 |
      | directories| 0755 |
      | executables| 0755 |
    And line endings should be LF only
    And no extended attributes should be included

  Scenario: Compute BLAKE3 digest
    Given I have a canonical TAR archive
    When I compute the BLAKE3-256 hash
    Then the digest should be 64 hexadecimal characters
    And the digest should be deterministic
    And the digest should match the identity field

  Scenario: Archive size limits
    When I check archive constraints
    Then individual files should not exceed 100MB
    And total archive should not exceed 1GB
    And deeply nested paths should be rejected
    And symlinks outside root should be forbidden

  Scenario: Binary artifact handling
    Given I have binary artifacts:
      | file              | type     |
      | report.pdf       | PDF      |
      | document.docx    | Word     |
      | spreadsheet.xlsx | Excel    |
      | compiled.wasm    | WASM     |
    When I package the artifacts
    Then binary files should be preserved exactly
    And media types should be detected correctly
    And content addressing should work for binaries

  Scenario: Text file normalization
    Given I have text files with mixed line endings
    When I normalize for packaging
    Then all text files should use LF line endings
    And UTF-8 encoding should be enforced
    And trailing whitespace should be preserved
    And file should end with single newline

  Scenario: Directory structure validation
    When I validate the pack structure
    Then required directories should exist:
      | directory    | required |
      | IR          | false    |
      | SHAPES      | false    |
      | TEMPLATES   | false    |
      | ARTIFACTS   | false    |
      | LICENSES    | true     |
    And at least one content directory should have files
    And kpack.json should exist at root
    And no files should exist outside standard directories

  Scenario: Reproducible packaging
    Given identical source files
    When I package the same content multiple times
    Then all archives should have identical BLAKE3 digests
    And TAR byte streams should be identical
    And manifest should have same identity
    And attestations should confirm determinism

  Scenario: Incremental content updates
    Given an existing KPack archive
    When I add new content:
      | file                  | action |
      | IR/new-model.ttl     | add    |
      | TEMPLATES/old.njk    | remove |
      | ARTIFACTS/report.pdf | update |
    Then version should be incremented
    And identity digest should change
    And previous versions should remain immutable
    And changelog should document changes