Feature: FEAT-001 Personal Expense Management Workspace

  @FEAT-001 @FAC-001
  Scenario: Fresh workspace starts on Dashboard with zero values and no samples
    Given a fresh browser-local expense workspace has no saved samples
    When the workspace opens
    Then Dashboard is shown without sign-in
    And balance, income, expenses and savings are all zero
    And the first transaction action starts a new transaction

  @FEAT-001 @FAC-001
  Scenario: Workspace destinations navigate and show the active module
    Given a fresh browser-local expense workspace is open
    When the user visits Dashboard, Transactions, Categories, Budgets, Analytics and Settings
    Then each destination opens inside the workspace
    And the opened destination is indicated as active

  @FEAT-001 @FAC-002
  Scenario: Current month totals differ from all-time balance after moving an entry
    Given the workspace has current month and prior month records
    When an expense from the current month is moved to the prior month
    Then balance stays the same
    And current month income, expenses and signed savings are recalculated
    And the moved expense appears in the recent order for its new month

  @FEAT-001 @FAC-003
  Scenario: Transaction changes update views without duplicating records
    Given the workspace has compatible income and expense categories
    When the user adds valid income and expense records
    And edits one saved record
    And deletes one saved record
    Then the affected totals, lists, budgets and reports update without a reload
    And no duplicate saved record is created by the edit

  @FEAT-001 @FAC-003
  Scenario: Invalid transactions show corrective errors and do not save
    Given the user is adding transactions in a writable workspace
    When required values are missing, amounts are not positive, dates are invalid or categories do not match the transaction type
    Then corrective errors explain what must change
    And the saved workspace remains unchanged

  @FEAT-001 @FAC-004
  Scenario: Search and filters narrow transactions and clear without changes
    Given the workspace has transactions across descriptions, categories, types and dates
    When the user searches by description and category
    And combines type, category and inclusive date filters
    Then only matching transactions are shown
    When the filters match nothing
    Then the empty result is explained
    When the user clears the filters
    Then the original results return without changing saved records

  @FEAT-001 @FAC-005
  Scenario: Categories keep type rules and linked views after rename or deletion
    Given the workspace has starter categories and user-created categories
    When a compatible transaction is assigned to a new category
    And that category is renamed
    Then linked transaction, budget and report views show the new name without changing totals
    When the user tries to delete a referenced category
    Then deletion is blocked
    When the user deletes an unreferenced category
    Then the category is removed from compatible choices

  @FEAT-001 @FAC-006
  Scenario: Budget limits validate amounts and show below, reached and exceeded states
    Given the workspace has expense categories with matching current month spending
    When the user sets positive monthly limits
    Then spend and progress update for each matching expense
    And below limit, exactly reached and exceeded statuses are distinguishable
    When the user enters a missing, nonnumeric, zero or negative limit
    Then the budget is not saved and a corrective error is shown

  @FEAT-001 @FAC-007
  Scenario: Budget history survives edits, rolls forward and can be removed
    Given the workspace has earlier budget limits and a selected next month
    When a current limit is revised
    Then the revised limit carries to the next month with zero spend when there are no matching expenses
    And earlier limits remain available for prior month review
    When a budget with no earlier effective limits is stopped
    Then its category can still be deleted when it has no transactions
    When retained budget history is confirmed for deletion
    Then remaining budget references are removed and an otherwise unused category can be deleted

  @FEAT-001 @FAC-008
  Scenario: Reports expose exact month points, leading category and empty periods
    Given the workspace has reporting records in the selected month window
    When the user inspects the monthly chart and category report
    Then the month values are correct
    And the leading expense category name and value are shown
    When a reported transaction is edited
    Then the chart and category values change accordingly
    When the selected period has no records
    Then the empty report state explains why no chart data is shown

  @FEAT-001 @FAC-009
  Scenario: Currency and theme preferences relabel and restore after reload
    Given the workspace has totals, transactions, charts and budgets
    When the user changes the workspace currency and theme
    Then amounts are relabeled in totals, transaction views, charts and budgets without conversion
    And Settings explains that only labels change
    When the workspace is reloaded
    Then the selected currency and theme are restored

  @FEAT-001 @FAC-010
  Scenario: CSV export handles safe, exact and empty workspace modes
    Given the workspace has committed transactions with commas, quotes, new lines and harmless formula-like text
    When the user downloads the default CSV
    Then the CSV is parseable, newest records come first and formula-like text is neutralized
    When the user chooses the warned exact CSV
    Then comma, quote and new line text is preserved exactly
    When an empty workspace is exported
    Then the workspace explains that there is nothing to export

  @FEAT-001 @FAC-011
  Scenario: Reload, independent tabs, stale edits and failed writes preserve committed data
    Given the workspace has saved records in one browser profile
    When the workspace is reopened
    Then the saved records are restored
    When independent tab changes are saved
    Then both changes persist after refresh
    When a stale edit changes the same record
    Then the stale edit is rejected
    When a write fails
    Then committed totals do not change and success is not reported

  @FEAT-001 @FAC-012
  Scenario: Read-only and recovery states protect browser-local data
    Given exclusive workspace locks are unavailable for a readable workspace
    When the user views records and downloads CSV
    Then viewing and export still work
    And creating, editing, deleting and resetting are unavailable
    Given the saved workspace text is unreadable or uses an unsupported schema
    When recovery is offered
    Then raw download is available
    And confirmed reset clears the unreadable value only when it has not been repaired meanwhile
