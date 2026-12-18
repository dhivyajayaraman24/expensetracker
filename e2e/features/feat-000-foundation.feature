Feature: FEAT-000 ExpenseFlow Application Foundation

  @FEAT-000 @FAC-001
  Scenario: Packaged entry page delivers ExpenseFlow HTML and its bundled asset
    Given the ExpenseFlow application has been packaged for preview
    When a visitor requests the application entry page over HTTP
    Then the response is successful ExpenseFlow HTML
    And a bundled asset referenced by that HTML is requested over HTTP
    And the asset response is successful with the correct content type

  @FEAT-000 @FAC-002
  Scenario: Health checks are equivalent and missing assets do not fall back to HTML
    Given the ExpenseFlow preview service is running
    When the public health paths are requested over HTTP
    Then both health responses are successful with the same minimal status JSON
    When a missing packaged asset is requested over HTTP
    Then the missing asset response is not found instead of application HTML
