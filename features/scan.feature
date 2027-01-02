Feature: Scan this repository once

  Scenario: Scan runs once and prints ok
    When someone runs groma scan
    Then the command prints ok and a short summary
    And the command exits
    And the output does not include elements, IDs, or a machine-readable architecture

  Scenario: Scan a PHP view
    Given a .phtml template with PHP inside HTML
    When someone scans the repository with the PHP scanner
    Then the Code outline shows the PHP declarations at their template lines
    And the template alone does not start an application

  Scenario: Observed match refreshes only code
    Given an observed component with a matching code reference
    When Groma folds that candidate
    Then only the code frontmatter is refreshed
    And the body is unchanged

  Scenario: Ghost match stays planned
    Given a planned component whose kebab-case name matches a candidate
    When Groma folds that candidate
    Then the planned document gains code
    And the ghost stays planned

  Scenario: Unknown candidate becomes observed
    Given a candidate that is not in the world
    When Groma folds that candidate
    Then Groma writes a new observed file
    And the file id is the kebab-case of the recognizable name

  Scenario: Inspect C# in Razor and Blazor templates
    Given a web project with a Razor view and a Blazor component
    When someone scans the project and opens the Code outline
    Then the project includes both templates
    And the outline shows the methods the developer wrote at their template lines
    And calls to local code refer to the template without adding a launch point
