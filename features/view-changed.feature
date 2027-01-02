Feature: Review architecture changes

  Scenario: Check which components a change affects before committing
    Given a Git commit with an architecture map
    And a developer has changed a source file, edited another component's description and added an unowned file
    When the developer runs groma view --changed
    Then the two modified components appear once each with their changed source files
    And the unowned file follows with the reason it has no owner
    And the command leaves the working tree untouched without scanning

  Scenario: Compare two commits independently of local edits
    Given two commits with different component records and source files
    And the working tree contains other changes
    When a developer runs groma view --changed with the two commit IDs
    Then the summary describes the changes from the first commit to the second
    And reversing the IDs reverses additions and removals
    And no local changes appear in the summary
