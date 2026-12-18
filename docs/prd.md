# Product Requirements Document (PRD)

## Document Metadata

- **Product/Application:** ExpenseFlow – Personal Expense Manager
- **Version:** 1.0

---

## 1. Executive Summary

ExpenseFlow is a responsive, browser-based expense manager for individuals who track personal finances manually. It combines transaction entry, spending reports, and category budgets so users can see where their money goes without maintaining separate calculations.

ExpenseFlow ships as one feature covering six modules: Dashboard, Transactions, Categories, Budgets, Analytics, and Settings. Development starts with the dashboard, but all six modules ship together. The app opens directly to the dashboard without sign-in and stores records in the current browser profile.

## 2. Problem Statement

Individuals who already log their expenses may still struggle to turn those records into answers: how much they spent this month, which category accounted for the most spending, and whether they stayed within budget. The product hypothesis is that a single workspace with automatic calculations makes those answers easier to find. The hypothesis is unvalidated, and no baseline has been collected. The first release gives the small-business project team a way to test it with manual trackers.

## 3. Product Vision

A user can record an expense once and immediately see how it affects their balance, monthly savings, category spending, and budget. They can do this on a phone or desktop without creating an account.

## 4. Goals and Success Measures

### 4.1 Goals

- Make it easy to log, find, and correct personal income and expenses.
- Show where money goes through accurate, up-to-date totals and interactive charts.
- Help users monitor each expense category against its recurring monthly budget.
- Deliver a polished, responsive dashboard and keep financial records in the user's browser profile.

### 4.2 Success Measures

| ID | Measure | Baseline | Target | Measurement Method |
|---|---|---|---|---|
| KPI-001 | Share of participants who log an expense and correctly identify their top spending category without help | Not collected | At least 80% complete both tasks | In a moderated usability test with manual expense trackers, ask participants to log an expense and name the top spending category for the test data after their entry. Verify the saved entry and the answer against the resulting totals. Count a participant only if both tasks are completed without help. |

## 5. Scope

### 5.1 In Scope

- **Must:** Direct access to a zero-state dashboard, dashboard totals and recent transactions, transaction CRUD/search/filter, category management, recurring category budgets, interactive analytics, currency display settings, light/dark themes, CSV export, and browser-local persistence.
- **Must:** Responsive sidebar navigation, working controls, form validation, and feedback for successful and failed actions.
- **Should:** Animated counters and charts, page and theme transitions, card and button hover effects, and animated dialogs and notifications.
- **Could:** No optional features are committed to the initial release.

### 5.2 Out of Scope

- Sign-in, accounts, shared workspaces, cloud backup, and cross-device synchronization.
- Business bookkeeping, payroll, and accounting workflows; business users are in scope only when tracking personal finances.
- Bank feeds, automatic imports, and exchange-rate conversion.
- Workspace-wide monthly budgets and a separate ledger for money explicitly set aside.

## 6. Personas and Users

### PERSONA-001 — Manual Personal Expense Tracker

- **Description:** An individual who records personal income and expenses manually.
- **Primary Need:** To see where their money goes and whether spending stays within category budgets.
- **Key Pain Point:** Individual entries do not readily show monthly net income, the highest-spending category, or progress against limits.

## 7. Assumptions and Dependencies

### Assumptions

- ASM-001 — Calendar months follow the user's local calendar. Reports and budgets group entries by transaction date, not by the date the entry was created. (assumption)
- ASM-002 — A transaction requires a type, a positive amount, a valid date, and a category. Each category is designated as income or expense. (assumption)
- ASM-003 — Recent transactions are ordered by transaction date, newest first. Search matches transaction descriptions and category names, and filters can be combined with search. (assumption)
- ASM-004 — A category has at most one effective limit per month. Creating a limit starts it in the current month; spending exactly at the limit counts as reached, not exceeded. (assumption)

### Dependencies

- DEP-001 — React and Vite for the web application, Tailwind CSS for styling, Motion for animation, Recharts for charts, and Lucide React for icons.
- DEP-002 — The current browser profile must allow LocalStorage for records and preferences to persist across visits.

## 8. Functional Requirements

### PRD-FR-001 — Open the dashboard without sign-in

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall open directly to the dashboard without authentication and provide navigation to all six modules.

**Business Rationale**

Users can start tracking without creating an account or removing demo records.

**Acceptance Criteria**

1. A fresh browser profile opens the dashboard without a sign-in prompt, with zero monetary totals, no sample transactions, and a working action to add the first transaction.
2. On wide and narrow viewports, users can reach all six modules through the responsive sidebar and identify the active module.

---

### PRD-FR-002 — Calculate dashboard totals and show recent transactions

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall calculate Balance as all-time income minus all-time expenses, show current-calendar-month Income and Expenses, and calculate Savings as current-month income minus current-month expenses. It shall display recent transactions and label the reporting periods clearly.

**Business Rationale**

Users can distinguish their cumulative position from how much they gained or spent this month.

**Acceptance Criteria**

1. Given transactions in the current and prior month, both months contribute to Balance, but only current-month transactions contribute to the other three cards.
2. When current-month expenses exceed income, Savings displays the negative difference rather than zero.
3. Adding, editing, or deleting a record updates affected cards and the recent list without a reload. Changing a transaction's date to another month changes the relevant monthly totals without changing Balance when amount and type stay the same.

---

### PRD-FR-003 — Add, edit, and delete transactions

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall allow users to create, edit, and delete income and expense transactions, validate inputs before saving, and report the result of each action.

**Business Rationale**

Accurate records are the source for every total, chart, and budget.

**Acceptance Criteria**

1. Saving a valid income or expense creates a visible record; editing saves changes to that record without creating a duplicate.
2. Submitting a missing required value, invalid date, zero or negative amount, or category incompatible with the transaction type does not save changes and explains what to correct.
3. Deleting a transaction removes it from transaction lists and from the dashboard, chart, and budget calculations that included it.

---

### PRD-FR-004 — Search and filter transactions

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall support transaction search and filtering by type, category, and date range. The initial filter set is an assumption; see OQ-001.

**Business Rationale**

Users can locate entries to review or correct without scanning their entire history.

**Acceptance Criteria**

1. Searching for a description or category shows matching entries. With filters active, results satisfy both the search and the active filters.
2. A search with no matches displays a no-results message. Clearing search and filters restores the unfiltered list without altering stored records.

---

### PRD-FR-005 — Manage categories without breaking record links

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall provide starting categories including Food, Shopping, Travel, Bills, and Salary, allow users to add and rename categories, and block deletion while any transaction or budget references the category.

**Business Rationale**

Categories should reflect how users think about spending without losing the links that support reports and budgets.

**Acceptance Criteria**

1. A fresh workspace provides Food, Shopping, Travel, and Bills for expenses, and Salary for income. A newly created category is selectable for its transaction type; only expense categories are selectable for budgets.
2. Renaming a category updates its visible label on linked records and reports without changing amounts or splitting the category's totals.
3. Deleting a referenced category leaves the category and all linked records intact and explains that references must be reassigned or removed first. An unreferenced category can be deleted.

---

### PRD-FR-006 — Set and track recurring category budgets

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall let users set and edit a recurring monthly limit for an expense category, remove a budget reference as permitted by the removal rules in OQ-002, and show spending against the effective limit using a progress bar and readable amounts. Limits carry forward automatically. An edit takes effect in the current month and applies to subsequent months without changing earlier limits.

**Business Rationale**

Users can track spending against limits without re-entering budgets each month or rewriting historical limits when priorities change.

**Acceptance Criteria**

1. A positive limit saves for an expense category. A missing, nonnumeric, zero, or negative limit is rejected with an actionable message.
2. A budget counts only expenses in its category dated within the relevant month. Adding, editing, reassigning, or deleting such an expense updates the displayed spend and progress without a reload.
3. When a new month starts, including after the app has been closed, the existing limit applies and the spend reflects only the new month's transactions. In a month with no matching expenses, spend is zero.
4. Editing the current month's limit changes that month and subsequent months. Querying an earlier month still returns its original effective limit.
5. The budget shows actual spend and the limit. Users can distinguish a budget below, exactly at, and above its limit without relying on color alone.
6. When the last eligible budget reference is removed and no transactions reference the category, the category becomes deletable. A retained historical budget continues to block category deletion.

---

### PRD-FR-007 — Explore income and spending analytics

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall display interactive charts for monthly income, monthly expenses, and spending by expense category.

**Business Rationale**

Users can compare income and expenses over time and identify what accounts for the most spending.

**Acceptance Criteria**

1. Given transactions across months and categories, monthly income and expense values match the corresponding source records. Category spending includes expenses only, and the highest-spending category for the displayed period can be identified by name and value.
2. Users can inspect exact values for chart data points on desktop and touch devices. The reporting period is visible.
3. Adding, editing, or deleting a transaction updates affected chart values without a reload. An empty reporting period shows an explanatory empty state, not sample values.

---

### PRD-FR-008 — Change the workspace currency and theme

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall let users select one display currency for the workspace and switch between light and dark themes. Selecting a different currency shall change currency labels and formatting, not convert or mutate numeric amounts.

**Business Rationale**

Users can tailor the app to their preferences without changing what they entered.

**Acceptance Criteria**

1. Changing currency updates the displayed denomination in transaction views, totals, charts, and budgets. Stored transaction amounts, limits, and computed numeric values remain unchanged.
2. Settings makes clear that changing currency does not convert amounts.
3. Switching themes updates every module, and the selected theme and currency are restored after reload in the same browser profile.

---

### PRD-FR-009 — Export transactions as CSV

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall let users download transaction data as a CSV from Settings.

**Business Rationale**

Users can retain a portable copy of their records or analyze them outside ExpenseFlow.

**Acceptance Criteria**

1. Exporting from a workspace with transactions downloads a parseable CSV with column headers. Exported dates, types, categories, and amounts match the included records, and export does not alter stored data.
2. A value containing a comma, quote, or newline round-trips as one field rather than introducing extra rows or columns.
3. If a workspace has no transactions, the interface explains that there is nothing to export. (assumption)

---

### PRD-FR-010 — Provide polished, functional interactions

- **Priority:** Should
- **Feature:** FEAT-001
- **Persona:** PERSONA-001

**Requirement**

The system shall present a clean SaaS dashboard with animated counters, charts, and budget progress; smooth page and theme transitions; card and button hover feedback; and animated dialogs and notifications.

**Business Rationale**

Motion can show what changed and give feedback without obscuring financial information or delaying a task.

**Acceptance Criteria**

1. With ordinary motion preferences, navigation, theme changes, dialog and notification presentation, and changes to numeric summaries, charts, or budget progress visibly transition. Final values agree with the underlying data.
2. Cards and buttons show hover feedback on pointer devices. Every visible control performs its labeled action or explains why it is unavailable; primary actions do not depend on hover.
3. Users can still complete the same actions and see the same final values with reduced motion enabled.

## 9. Non-Functional Requirements

### PRD-NFR-001 — Browser-local persistence and privacy

- **Category:** Privacy
- **Priority:** Must

**Requirement**

The system shall persist transactions, categories, budgets, and preferences in LocalStorage without transmitting those records to a backend. It shall not report a change as saved when a storage write fails. (assumption for failure handling)

**Acceptance Criteria**

1. After exercising create, edit, and delete actions and changing preferences, reloading or reopening the same app origin in the same browser profile restores the saved state and its derived totals.
2. Opening the app in a different browser profile does not show the first profile's records. Inspecting network traffic during record entry and export shows no upload of financial records.
3. With LocalStorage writes blocked, a save attempt reports that the change could not be persisted rather than showing a success notification.

### PRD-NFR-002 — Responsive and accessible core flows

- **Category:** Accessibility
- **Priority:** Must

**Requirement**

The system shall keep core flows usable on mobile and desktop in both themes, support keyboard operation and visible focus, and make validation messages and spending statuses understandable without depending on color. It shall respect reduced-motion preferences. (assumption for accessibility details)

**Acceptance Criteria**

1. On mobile and desktop viewport tests, users can navigate, add and edit a transaction, and read budget status without page-wide horizontal scrolling. A transaction table may scroll within its own container.
2. Using only a keyboard, a user can reach module navigation, open and close a transaction dialog, correct validation errors, and save a valid transaction with visible focus in both themes.
3. With reduced motion enabled, nonessential motion is suppressed and no information or controls are lost. Exact chart values have a keyboard-accessible equivalent when pointer interaction is unavailable.

## 10. User Journeys

### JOURNEY-001 — Log the first expense

1. Open ExpenseFlow and see a dashboard with zero totals and an action to add the first transaction.
2. Enter an expense using a starting category. Correct any validation errors and save.
3. See the expense in the recent list and the updated dashboard totals. Reload and verify that it remains.

**Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-003, PRD-FR-005, PRD-NFR-001, PRD-NFR-002

### JOURNEY-002 — Review spending and adjust a budget

1. Open Analytics and identify the highest-spending category in the displayed period.
2. Open Budgets and compare that category's spending with its monthly limit.
3. Change the limit and verify the current month's progress updates. The revised limit carries forward while earlier months retain their original limits.

**Related Requirements:** PRD-FR-006, PRD-FR-007, PRD-NFR-002

### JOURNEY-003 — Correct and export records

1. Search and filter transactions to find an incorrect record, then edit it.
2. Verify the dashboard and affected reports reflect the correction.
3. Set the preferred currency or theme and download a CSV from Settings.

**Related Requirements:** PRD-FR-002, PRD-FR-003, PRD-FR-004, PRD-FR-007, PRD-FR-008, PRD-FR-009, PRD-NFR-001

## 11. Feature Breakdown

### FEAT-001 — Personal Expense Management Workspace

- **Summary:** One feature and one specification for the complete local-first workspace. Dashboard, Transactions, Categories, Budgets, Analytics, and Settings are modules within this feature, not separate release features.
- **Priority:** Must
- **Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-003, PRD-FR-004, PRD-FR-005, PRD-FR-006, PRD-FR-007, PRD-FR-008, PRD-FR-009, PRD-FR-010, PRD-NFR-001, PRD-NFR-002

## 12. Constraints

- CON-001 — Use React, Vite, Tailwind CSS, Motion, Recharts, and Lucide React.
- CON-002 — Persist data in LocalStorage in the current browser profile; no sign-in or cloud sync. Clearing browser storage can remove records, and CSV export is not an in-app restore mechanism.
- CON-003 — Build the dashboard first, implement the remaining modules step by step, and ship all six together as one release.
- CON-004 — The project is for a small business. No fixed launch date, implementation spending cap, or specific compliance requirement has been identified.

## 13. Risks

Impact and likelihood ratings are qualitative planning estimates, not measured outcomes. (assumption)

| ID | Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| RISK-001 | Clearing or losing the browser profile removes local records | High | Medium | Explain browser-local storage and make CSV export easy to find. Do not present it as a restorable backup. |
| RISK-002 | Users mistake a currency display change for conversion | High | Medium | Warn that amounts are not converted and test that underlying numeric values stay unchanged. |
| RISK-003 | Dashboard, charts, and budgets disagree at month boundaries or after edits | High | Medium | Derive views from the same records and run cross-module tests for backdated entries, rollover, edits, and deletion. |
| RISK-004 | Users can log an expense but still cannot tell which category they spend most on | High | Medium | Run the moderated usability test and use observed errors to refine chart labels or navigation. |

## 14. Open Questions

Proposed owners are roles, not named assignments. (assumption)

| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| OQ-001 | Which transaction fields and filters should be offered beyond the assumed minimum, and should future-dated entries be allowed? | Product | Open | Before finalizing the transaction forms and filters |
| OQ-002 | When a user removes a budget, does removal stop recurrence only, or can they explicitly remove historical limits to clear category references? How should users review prior-month budgets? | Product | Open | Before finalizing budget management |
| OQ-003 | Which analytics period is shown by default, which date controls are offered, and how many recent transactions appear on the dashboard? | Product | Open | Before finalizing reporting views |
| OQ-004 | Which currencies are supported, what is the default, and what amount precision applies when the display currency changes? | Product and Engineering | Open | Before finalizing money entry and formatting |
| OQ-005 | Does CSV export include all transactions or a selected subset? What are the final columns, ordering, and currency representation? | Product and Engineering | Open | Before finalizing export |
| OQ-006 | How many manual trackers will participate in the moderated test, and what fixture and reporting period will they use? | Product | Open | Before scheduling usability sessions |

## 15. Release and Rollout Considerations

- **Target Release:** Initial ExpenseFlow release with all six modules; no launch date committed.
- **Rollout Approach:** One full release. Start with the dashboard and the data it needs, then implement Transactions, Categories, Budgets, Analytics, and Settings. Test the modules together before launch; development order does not imply phased public access.
- **Migration Considerations:** No import or migration from another tracker is in scope. A fresh workspace starts with default categories and no transaction or budget records. Updates to the app should not discard existing LocalStorage records. (assumption)
- **Training/Support Considerations:** Use the first-transaction action and inline validation to guide initial use. Explain that records remain in the current browser profile, currency changes do not convert amounts, and CSV is an export rather than a restore mechanism.

## 16. Definition of Product Success

The product is successful when:

- At least 80% of participants in the moderated test both log an expense and correctly identify their top spending category without help.
- All six modules ship together, and acceptance tests show that transaction changes reconcile across the dashboard, budgets, and analytics.
- All Must-priority requirements are accepted.
- Required quality, security, and compliance outcomes are evidenced, including browser-local persistence and privacy checks and responsive core-flow tests. No specific compliance requirement has been identified.