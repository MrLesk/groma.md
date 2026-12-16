Feature: Review working tree changes on the architecture map

  Scenario: Check which components a change affects before committing
    Given a Git commit with an architecture map
    And a developer has changed a source file, edited another component's description and added an unowned file
    When the developer runs groma view --changed
    Then the two modified components appear once each with their changed source files
    And the unowned file follows with the reason it has no owner
    And the command leaves the working tree untouched without scanning
